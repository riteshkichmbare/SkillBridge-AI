/**
 * Who is making this request? Logins are run by Better Auth (https://better-auth.com).
 * Other modules only need `requireSeeker`, `requireRecruiter` or `requireUser` (for both), and `req.user.id`.
 */
import { betterAuth } from 'better-auth'
import { prismaAdapter } from 'better-auth/adapters/prisma'
import { fromNodeHeaders } from 'better-auth/node'
import { twoFactor } from 'better-auth/plugins'
import { checkPassword, hashPassword } from '../modules/accounts/passwords.js'
import { config } from './config.js'
import { db } from './db.js'
import { sendEmailLater } from './email.js'
import { HttpError } from './errors.js'

const SESSION_DAYS = 7
const appUrl = new URL(config.appUrl)

/** Google and GitHub buttons only appear once their keys are in .env. */
const socialProviders = {}
if (config.googleClientId && config.googleClientSecret) {
  socialProviders.google = { clientId: config.googleClientId, clientSecret: config.googleClientSecret }
}
if (config.githubClientId && config.githubClientSecret) {
  socialProviders.github = { clientId: config.githubClientId, clientSecret: config.githubClientSecret }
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

export const auth = betterAuth({
  appName: 'SkillSetu',
  // Links in emails and Google/GitHub redirects go to the frontend, which forwards /api here.
  baseURL: config.appUrl,
  basePath: '/api/auth',
  // app.js only lets a few addresses through. This closes the riskiest ones a second time, from the inside.
  disabledPaths: ['/sign-in/email', '/sign-up/email', '/request-password-reset', '/send-verification-email', '/update-user', '/delete-user'],
  secret: config.authSecret || undefined,
  database: prismaAdapter(db, { provider: 'mysql' }),
  trustedOrigins,
  telemetry: { enabled: false },
  // When a Google or GitHub login fails before Better Auth knows where to send the user (such as a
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
    },
  },
  session: { expiresIn: SESSION_DAYS * 24 * 60 * 60 },
  // Reset and confirmation links are saved only as hashes, so a copy of the database cannot use them.
  verification: { storeIdentifier: 'hashed' },
  emailAndPassword: {
    enabled: true,
    requireEmailVerification: true,
    minPasswordLength: 8,
    maxPasswordLength: 128,
    revokeSessionsOnPasswordReset: true,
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
    sendVerificationEmail: async ({ user, url }) => {
      sendEmailLater({
        to: user.email,
        subject: 'Confirm your SkillSetu email',
        text: `Open this link to confirm your email and log in:\n${url}\n\nIt works for 1 hour.`,
      })
    },
  },
  socialProviders,
  account: {
    // Logging in with Google or GitHub joins an existing account with the same email, but only if they say
    // the email is confirmed. Do not add trustedProviders: it skips that check, so a stranger could add
    // someone's email to a GitHub account and get into their account here.
    accountLinking: { enabled: true },
  },
  plugins: [
    twoFactor({
      issuer: 'SkillSetu',
      // People who only log in with Google or GitHub have no password to type.
      allowPasswordless: true,
    }),
  ],
})

/** Which "Log in with ..." buttons to show. */
export const loginProviders = () => ({ google: 'google' in socialProviders, github: 'github' in socialProviders })

const DEFAULT_HOURS = 6

/** What the browser may know about a user. Never add passwords, tokens or the 2FA secret here. */
export const userToJson = ({ id, email, name, image, twoFactorEnabled, accountType, targetRole, weeklyHours }) => ({
  id: Number(id),
  email,
  name: name ?? '',
  image: image ?? null,
  twoFactor: Boolean(twoFactorEnabled),
  // null: they have not chosen yet, after a first login with Google or GitHub.
  accountType: accountType ?? null,
  preferences: { role: targetRole ?? '', hours: weeklyHours ?? DEFAULT_HOURS },
})

/** The headers of an Express request, as Better Auth reads them. */
export const authHeaders = (req) => fromNodeHeaders(req.headers)

/** The logged-in user, or null. */
export async function getUser(req) {
  const session = await auth.api.getSession({ headers: authHeaders(req) })
  return session ? userToJson(session.user) : null
}

/** Put this before any handler that needs a logged-in user. */
export async function requireUser(req, res, next) {
  req.user = await getUser(req)
  if (!req.user) throw new HttpError(401, 'Please log in.')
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
