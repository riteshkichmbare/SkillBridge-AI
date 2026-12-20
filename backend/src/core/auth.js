/**
 * Who is making this request? Logins are run by Better Auth (https://better-auth.com).
 * Other modules only need `requireSeeker`, `requireRecruiter` or `requireUser` (for both), and `req.user.id`.
 */
import { betterAuth } from 'better-auth'
import { prismaAdapter } from 'better-auth/adapters/prisma'
import { fromNodeHeaders } from 'better-auth/node'
import { APIError, createAuthMiddleware } from 'better-auth/api'
import { emailOTP, twoFactor } from 'better-auth/plugins'
import { currentVisitor, record } from '../modules/activity/service.js'
import { checkPassword, hashPassword } from '../modules/accounts/passwords.js'
import { config } from './config.js'
import { db } from './db.js'
import { sendEmailLater } from './email.js'
import { HttpError } from './errors.js'

const SESSION_DAYS = 7
export const BLOCKED = 'This account is blocked. Write to SkillSetu support if you think it is a mistake.'
// Longer than sendEmailLater keeps trying, so a late email still has a working code.
const CODE_MINUTES = 15
const appUrl = new URL(config.appUrl)

/** The Google button only appears once its keys are in .env. */
const socialProviders = {}
if (config.googleClientId && config.googleClientSecret) {
  socialProviders.google = { clientId: config.googleClientId, clientSecret: config.googleClientSecret }
}

/**
 * Pages may call the login API only from the app's own address. During development the app is also
 * opened as 127.0.0.1 or from a phone on the same Wi-Fi, so any address with the frontend's port works.
 */
function trustedOrigins(request) {
  const origins = [appUrl.origin]
  const origin = request?.headers.get('origin')
  if (!config.production && origin && URL.canParse(origin) && new URL(origin).port === appUrl.port) {
    origins.push(origin)
  }
  return origins
}

/**
 * What to write in the login history after Better Auth answered one of its own addresses with a new session.
 * A password login is not here: the accounts module records it, because it may still need a code.
 */
const ACTIVITY = {
  '/callback/:id': 'login_google',
  '/email-otp/verify-email': 'login_link',
  '/two-factor/verify-backup-code': 'login_backup',
  '/two-factor/disable': '2fa_off',
}

const recordActivity = createAuthMiddleware(async ({ path, context: { session, newSession } }) => {
  if (!newSession) return
  // The same address finishes a login and, for someone already logged in, turns 2FA on.
  const kind = path === '/two-factor/verify-totp' ? (session ? '2fa_on' : 'login_code') : ACTIVITY[path]
  if (kind) await record(newSession.user.id, kind)
})

export const auth = betterAuth({
  appName: 'SkillSetu',
  // Links in emails and Google redirects go to the frontend, which forwards /api here.
  baseURL: config.appUrl,
  basePath: '/api/auth',
  // app.js only lets a few addresses through. This closes the riskiest ones a second time, from the inside.
  disabledPaths: ['/sign-in/email', '/sign-up/email', '/request-password-reset', '/send-verification-email', '/update-user', '/delete-user'],
  secret: config.authSecret || undefined,
  database: prismaAdapter(db, { provider: 'mysql' }),
  trustedOrigins,
  telemetry: { enabled: false },
  // When a Google login fails before Better Auth knows where to send the user (such as a
  // return link opened twice), go to the app's login form, which explains it, not Better Auth's own page.
  onAPIError: { errorURL: `${config.appUrl}/login` },
  advanced: {
    cookiePrefix: 'skillbridge',
    // Keep the database's own numbers as ids, like every other table.
    database: { generateId: 'serial' },
  },
  user: {
    additionalFields: {
      accountType: { type: 'string', required: false, input: false },
      targetRole: { type: 'string', required: false, input: false },
      weeklyHours: { type: 'number', required: false, input: false },
      blockedAt: { type: 'date', required: false, input: false },
      premiumUntil: { type: 'date', required: false, input: false },
    },
  },
  session: { expiresIn: SESSION_DAYS * 24 * 60 * 60 },
  // Better Auth would believe any X-Forwarded-For header. Express only believes our own servers'.
  databaseHooks: {
    session: {
      create: {
        before: async (session) => {
          // A user blocked by an admin cannot start a new session, with a password or with Google.
          const user = await db.user.findUnique({ where: { id: Number(session.userId) }, select: { blockedAt: true } })
          if (user?.blockedAt) throw new APIError('FORBIDDEN', { message: BLOCKED })
          return { data: { ...session, ipAddress: currentVisitor().ip } }
        },
      },
    },
  },
  hooks: { after: recordActivity },
  // Reset links are saved only as hashes, so a copy of the database cannot use them.
  verification: { storeIdentifier: 'hashed' },
  emailAndPassword: {
    enabled: true,
    requireEmailVerification: true,
    minPasswordLength: 8,
    maxPasswordLength: 128,
    revokeSessionsOnPasswordReset: true,
    // Signing up looks the same for every email, so a stranger cannot find out who has an account. Its owner is told.
    onExistingUserSignUp: async ({ user }) => {
      sendEmailLater({
        to: user.email,
        subject: 'You already have a SkillSetu account',
        text:
          `Someone tried to sign up with this email, but it already has an account. Log in here:\n${config.appUrl}/login\n\n` +
          'Forgot your password? Choose "Forgot password" there. If it was not you, ignore this email.',
      })
    },
    onPasswordReset: ({ user }) => record(user.id, 'password_changed'),
    resetPasswordTokenExpiresIn: 30 * 60,
    // The same scrypt format as before Better Auth, so old passwords still work.
    password: { hash: hashPassword, verify: ({ hash, password }) => checkPassword(password, hash) },
    sendResetPassword: async ({ user, token }) => {
      sendEmailLater({
        to: user.email,
        subject: 'Reset your SkillSetu password',
        text:
          `Open this link to choose a new password:\n${config.appUrl}/reset-password?token=${token}\n\n` +
          'It works once, for 30 minutes. If you did not ask for it, ignore this email.',
      })
    },
  },
  emailVerification: {
    sendOnSignUp: true,
    sendOnSignIn: true,
    autoSignInAfterVerification: true,
  },
  socialProviders,
  account: {
    // Logging in with Google joins an existing account with the same email, but only if Google says the
    // email is confirmed. Do not add trustedProviders: it skips that check, so a stranger could add
    // someone's email to a Google account and get into their account here.
    accountLinking: { enabled: true },
  },
  plugins: [
    // Confirms a new account's email with a 6-digit code (POST /api/auth/confirm-email).
    emailOTP({
      overrideDefaultEmailVerification: true,
      otpLength: 6,
      expiresIn: CODE_MINUTES * 60,
      allowedAttempts: 5,
      storeOTP: 'hashed',
      sendVerificationOTP: async ({ email, otp }) => {
        sendEmailLater({
          to: email,
          subject: 'Your SkillSetu confirmation code',
          text:
            `Your code is ${otp}\n\nEnter it on the SkillSetu page to confirm your email. It works for ${CODE_MINUTES} minutes.\n\n` +
            'Never share this code. If you did not sign up, ignore this email.',
        })
      },
    }),
    twoFactor({
      issuer: 'SkillSetu',
      // People who only log in with Google have no password to type.
      allowPasswordless: true,
    }),
  ],
})

/** Whether to show the "Continue with Google" button. */
export const loginProviders = () => ({ google: 'google' in socialProviders })

const DEFAULT_HOURS = 6

/** What the browser may know about a user. Never add passwords, tokens or the 2FA secret here. */
export const userToJson = ({ id, email, name, image, twoFactorEnabled, accountType, targetRole, weeklyHours, premiumUntil }) => ({
  id: Number(id),
  email,
  name: name ?? '',
  image: image ?? null,
  twoFactor: Boolean(twoFactorEnabled),
  // null: they have not chosen yet, after a first login with Google.
  accountType: accountType ?? null,
  preferences: { role: targetRole ?? '', hours: weeklyHours ?? DEFAULT_HOURS },
  premium: Boolean(premiumUntil && new Date(premiumUntil) > new Date()),
  // Admins are chosen in ADMIN_EMAILS, never by anything a user can change.
  admin: isAdmin(email),
})

export const isAdmin = (email) => config.adminEmails.includes(String(email).toLowerCase())

/** The headers of an Express request, as Better Auth reads them. */
export const authHeaders = (req) => fromNodeHeaders(req.headers)

// A blocked user's old sessions stop working at once, even before the admin's block removes them.
const getSession = async (req) => {
  const login = await auth.api.getSession({ headers: authHeaders(req) })
  return login?.user.blockedAt ? null : login
}

/** The logged-in user, or null. */
export async function getUser(req) {
  const session = await getSession(req)
  return session ? userToJson(session.user) : null
}

/** Put this before any handler that needs a logged-in user. */
export async function requireUser(req, res, next) {
  const login = await getSession(req)
  if (!login) throw new HttpError(401, 'Please log in.')
  req.user = userToJson(login.user)
  req.sessionId = Number(login.session.id)
  next()
}

/** How someone uses the app. Admin is planned. */
export const ACCOUNT_TYPES = ['seeker', 'recruiter']

const requireType = (type, refusal) => async (req, res, next) => {
  req.user = await getUser(req)
  if (!req.user) throw new HttpError(401, 'Please log in.')
  if (!req.user.accountType) throw new HttpError(403, 'Choose how you want to use SkillSetu first.')
  if (req.user.accountType !== type) throw new HttpError(403, refusal)
  next()
}

/** Put one of these before a handler that belongs to one portal. Hiding the page in the browser is not enough. */
export const requireSeeker = requireType('seeker', 'This is only for job seekers.')
export const requireRecruiter = requireType('recruiter', 'This is only for recruiters.')

/** Only for the emails in ADMIN_EMAILS. Others get "Not found", so the admin pages are not advertised. */
export async function requireAdmin(req, res, next) {
  const login = await getSession(req)
  if (!login) throw new HttpError(401, 'Please log in.')
  if (!isAdmin(login.user.email) || !login.user.emailVerified) throw new HttpError(404, 'Not found.')
  req.user = userToJson(login.user)
  next()
}
