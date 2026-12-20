/** Accounts and profile (S1-S5). Owner: Shreya. */
import { rm } from 'node:fs/promises'
import { join } from 'node:path'
import { Router } from 'express'
import { z } from 'zod'
import { isAPIError } from 'better-auth/api'
import { ACCOUNT_TYPES, auth, authHeaders, BLOCKED, getUser, loginProviders, requireUser, userToJson } from '../../core/auth.js'
import { config } from '../../core/config.js'
import { day } from '../../core/dates.js'
import { db } from '../../core/db.js'
import { checkEmailIsSetUp } from '../../core/email.js'
import { hashPassword } from './passwords.js'
import { HttpError, validate } from '../../core/errors.js'
import { ipKeyGenerator } from 'express-rate-limit'
import { limitPerVisitor } from '../../core/requests.js'
import { record, recordByEmail } from '../activity/service.js'

const CHECK_EMAIL = 'We sent a 6-digit code to your email.'
const WRONG_CODE = 'That code is not right or has expired. Check the newest email, or ask for a new code.'

// Better Auth's errors, in the words the rest of the app uses.
const MESSAGES = {
  INVALID_EMAIL_OR_PASSWORD: [401, 'Wrong email or password.'],
  EMAIL_NOT_VERIFIED: [403, CHECK_EMAIL],
  INVALID_OTP: [400, WRONG_CODE],
  OTP_EXPIRED: [400, WRONG_CODE],
  TOO_MANY_ATTEMPTS: [400, 'Too many wrong codes. Ask for a new code.'],
  INVALID_TOKEN: [400, 'This reset link is not valid or has expired. Please request a new one.'],
  USER_ALREADY_EXISTS: [409, 'An account with this email already exists.'],
  USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: [409, 'An account with this email already exists.'],
}

/** Calls Better Auth, passes on the cookies it sets, and turns its errors into the app's `{detail}`. */
async function callAuth(req, res, call) {
  try {
    const { headers, response } = await call(authHeaders(req))
    for (const cookie of headers.getSetCookie()) res.append('Set-Cookie', cookie)
    return response
  } catch (error) {
    if (!isAPIError(error)) throw error
    const [status, detail] = MESSAGES[error.body?.code] ?? [error.statusCode, error.body?.message || 'Something went wrong.']
    throw new HttpError(status, detail)
  }
}

/** Ends this browser's session and removes its cookies. Doing it twice is fine. */
async function logOut(req, res) {
  try {
    await callAuth(req, res, (headers) => auth.api.signOut({ headers, returnHeaders: true }))
  } catch (error) {
    if (!(error instanceof HttpError)) throw error
  }
}

const email = z
  .string('Enter your email.')
  .trim()
  .toLowerCase()
  .max(320, 'That email is too long.')
  .pipe(z.email('Enter a valid email.'))

const newPassword = z
  .string('Enter a password.')
  .min(8, 'Use at least 8 characters for the password.')
  .max(128, 'Use at most 128 characters for the password.')

const accountType = z.enum(ACCOUNT_TYPES, 'Choose if you are looking for a job or hiring.')

const SignupBody = z.object(
  { email, password: newPassword, account_type: accountType.default('seeker') },
  'Enter your email and password.',
)

const AccountTypeBody = z.object({ account_type: accountType }, 'Choose if you are looking for a job or hiring.')

const ForgotPasswordBody = z.object({ email }, 'Enter your email.')

const ResetPasswordBody = z.object(
  { token: z.string('This reset link is not valid.'), new_password: newPassword },
  'Enter a password.',
)

const LoginBody = z.object(
  { email, password: z.string('Enter your password.').min(1, 'Enter your password.').max(128, 'Wrong email or password.') },
  'Enter your email and password.',
)

const ConfirmBody = LoginBody.extend({ code: z.string('Enter the 6-digit code.').regex(/^\d{6}$/, 'Enter the 6-digit code.') })

const PreferencesBody = z.object(
  {
    role: z.string('Enter your target role.').trim().max(200, 'Use at most 200 characters for the target role.'),
    hours: z
      .int('Enter whole hours per week.')
      .min(1, 'Enter at least 1 hour per week.')
      .max(60, 'Enter at most 60 hours per week.'),
  },
  'Enter your preferences.',
)

// The browser shrinks photos to 256 pixels before sending them, so 90 KB is plenty (the server takes at most 100 KB of JSON).
const PHOTO = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+=*$/

// An optional text field: blank means "not added" and is saved as null.
const optionalText = (label, max) =>
  z
    .string(`Enter your ${label}.`)
    .trim()
    .max(max, `Use at most ${max} characters for your ${label}.`)
    .transform((value) => value || null)
    .nullable()
    .optional()

// A web address. "github.com/asha" gets https:// in front. Only http and https are kept, so a link can never run script.
const optionalLink = (label) =>
  z
    .string(`Enter your ${label} address.`)
    .trim()
    .max(300, `Use at most 300 characters for your ${label} address.`)
    .transform((value) => (value && !/^[a-z][a-z0-9+.-]*:/i.test(value) ? `https://${value}` : value))
    .refine((value) => {
      if (!value) return true
      try {
        const url = new URL(value)
        return ['http:', 'https:'].includes(url.protocol) && url.hostname.includes('.')
      } catch {
        return false
      }
    }, `Enter a valid ${label} address.`)
    .transform((value) => value || null)
    .nullable()
    .optional()

const DETAILS = ['phone', 'city', 'about', 'college', 'course', 'semester', 'graduationYear', 'linkedin', 'github', 'portfolio']

const DetailsBody = z.object(
  {
    phone: optionalText('phone number', 20).refine(
      (value) => !value || /^\+?[0-9][0-9 ()-]{6,18}$/.test(value),
      'Enter a valid phone number.',
    ),
    city: optionalText('city', 100),
    about: optionalText('about me', 500),
    college: optionalText('college', 200),
    course: optionalText('course', 100),
    semester: optionalText('year or semester', 50),
    graduationYear: z
      .int('Enter the year you graduate, like 2027.')
      .min(1950, 'Enter the year you graduate, like 2027.')
      .max(2100, 'Enter the year you graduate, like 2027.')
      .nullable()
      .optional(),
    linkedin: optionalLink('LinkedIn'),
    github: optionalLink('GitHub'),
    portfolio: optionalLink('portfolio'),
  },
  'Enter your details.',
)

/** The profile details as the app reads them: every field, null when not added. */
const detailsToJson = (profile) => Object.fromEntries(DETAILS.map((key) => [key, profile?.[key] ?? null]))

const ProfileBody = z.object(
  {
    name: z.string('Enter your name.').trim().min(1, 'Enter your name.').max(100, 'Use at most 100 characters for your name.'),
    // Leave it out to keep the details as they are.
    details: DetailsBody.optional(),
    // Leave it out to keep the photo, or send null to remove it.
    image: z
      .string('Choose a PNG, JPEG or WebP photo.')
      .max(90_000, 'That photo is too big. Choose a smaller one.')
      .regex(PHOTO, 'Choose a PNG, JPEG or WebP photo.')
      .nullable()
      .optional(),
  },
  'Enter your name.',
)

export function accountsRouter() {
  const router = Router()

  // Slows down password guessing: 10 failed tries per address every 15 minutes.
  const limitFailures = limitPerVisitor(10, 'Too many attempts. Please try again in 15 minutes.', {
    skipSuccessfulRequests: true,
  })

  const byEmail = (req) => String(req.body?.email).trim().toLowerCase()
  // The same for one account from many addresses: guessing its password from many computers.
  const limitAccountFailures = limitPerVisitor(10, 'Too many attempts. Please try again in 15 minutes.', {
    skipSuccessfulRequests: true,
    keyGenerator: byEmail,
  })

  // Stops someone flooding an inbox with reset emails, from one address or from many.
  const limitResetEmails = limitPerVisitor(5, 'Too many requests. Please try again in 15 minutes.')
  const limitResetEmailsTo = limitPerVisitor(5, 'Too many requests. Please try again in 15 minutes.', { keyGenerator: byEmail })

  // Stops someone flooding an inbox with codes. Logging in counts only when it sends one. Counted for each computer
  // too, so that a stranger who keeps signing up with someone's email cannot stop its owner from signing up.
  const limitCodes = (options) =>
    limitPerVisitor(5, 'We sent several codes to this email. Please try again in 15 minutes.', {
      keyGenerator: (req) => `${byEmail(req)} ${ipKeyGenerator(req.ip)}`,
      ...options,
    })
  const limitLoginCodes = limitCodes({ skipSuccessfulRequests: true, requestWasSuccessful: (req, res) => !res.locals.codeSent })

  /** The email and password login of an account whose email is not confirmed yet. */
  const findUnconfirmed = (email) => db.account.findFirst({ where: { providerId: 'credential', user: { email, emailVerified: false } } })

  router.post('/auth/signup', limitFailures, limitCodes(), async (req, res) => {
    const { email, password, account_type } = validate(SignupBody, req.body)
    checkEmailIsSetUp()
    const unconfirmed = await findUnconfirmed(email)
    if (unconfirmed) {
      // Someone signed up before and never confirmed: send a new code. The password is set by whoever enters it
      // (confirm-email), because only the owner of the inbox can read it.
      await callAuth(req, res, (headers) =>
        auth.api.sendVerificationOTP({ body: { email, type: 'email-verification' }, headers, returnHeaders: true }),
      )
    } else {
      await callAuth(req, res, (headers) =>
        auth.api.signUpEmail({ body: { email, password, name: email.split('@')[0] }, headers, returnHeaders: true }),
      )
    }
    // Only until the email is confirmed. An account in use stays as it is.
    await db.user.updateMany({ where: { email, emailVerified: false }, data: { accountType: account_type } })
    // The same reply when the email already has an account, so nobody can find out who has one.
    res.status(201).json({ user: null, detail: CHECK_EMAIL })
  })

  // The code from the email, and the password to keep. Someone else may have signed up with this email first, so the
  // code (which only the owner of the inbox can read) decides the password: a stranger's password is replaced.
  router.post('/auth/confirm-email', limitFailures, async (req, res) => {
    const { email, password, code } = validate(ConfirmBody, req.body)
    // Hashed first either way, so the speed does not tell who has an account.
    const hash = await hashPassword(password)
    const unconfirmed = await findUnconfirmed(email)
    if (!unconfirmed) throw new HttpError(400, WRONG_CODE)
    const { user } = await callAuth(req, res, (headers) =>
      auth.api.verifyEmailOTP({ body: { email, otp: code }, headers, returnHeaders: true }),
    )
    await db.account.update({ where: { id: unconfirmed.id }, data: { password: hash } })
    res.json({ user: userToJson(user) })
  })

  router.post('/auth/login', limitFailures, limitAccountFailures, limitLoginCodes, async (req, res) => {
    const { email, password } = validate(LoginBody, req.body)
    const result = await callAuth(req, res, (headers) =>
      auth.api.signInEmail({ body: { email, password }, headers, returnHeaders: true }),
    ).catch((error) => {
      // Not waited for: a slower answer would tell a stranger that this email has an account.
      if (error.status === 401) recordByEmail(email, 'wrong_password')
      // The password was right, but the email is not confirmed yet. Better Auth just sent a new code.
      // A blocked account is also refused with 403, but with its own message.
      if (error.status !== 403 || error.message === BLOCKED) throw error
      res.locals.codeSent = true
    })
    if (!result) return res.json({ user: null, confirmEmail: true })
    // The password was right, and the authenticator app's code comes next (POST /api/auth/two-factor/verify-totp).
    if (result.twoFactorRedirect) {
      await recordByEmail(email, 'code_needed')
      return res.json({ user: null, twoFactor: true })
    }
    await record(result.user.id, 'login_password')
    res.json({ user: userToJson(result.user) })
  })

  router.post('/auth/forgot-password', limitResetEmails, limitResetEmailsTo, async (req, res) => {
    const { email } = validate(ForgotPasswordBody, req.body)
    checkEmailIsSetUp()
    await callAuth(req, res, (headers) =>
      auth.api.requestPasswordReset({ body: { email, redirectTo: `${config.appUrl}/reset-password` }, headers, returnHeaders: true }),
    )
    // The same reply either way, so nobody can find out who has an account.
    res.json({ detail: 'If an account exists for that email, a reset link has been sent.' })
  })

  // Logs out every browser, in case someone else knew the old password.
  router.post('/auth/reset-password', limitFailures, async (req, res) => {
    const { token, new_password } = validate(ResetPasswordBody, req.body)
    await callAuth(req, res, (headers) =>
      auth.api.resetPassword({ body: { token, newPassword: new_password }, headers, returnHeaders: true }),
    )
    res.json({ detail: 'Your password has been changed.' })
  })

  router.post('/auth/logout', async (req, res) => {
    const user = await getUser(req)
    await logOut(req, res)
    if (user) await record(user.id, 'logout')
    res.json({ user: null })
  })

  router.get('/auth/me', async (req, res) => {
    res.json({ user: await getUser(req) })
  })

  router.get('/auth/providers', (req, res) => {
    res.json(loginProviders())
  })

  // After a first login with Google. It can be chosen once: one email is a job seeker or a recruiter, not both.
  router.put('/users/me/account-type', requireUser, async (req, res) => {
    const { account_type } = validate(AccountTypeBody, req.body)
    const { count } = await db.user.updateMany({
      where: { id: req.user.id, accountType: null },
      data: { accountType: account_type },
    })
    if (!count) throw new HttpError(409, 'This account already has a type. Use another email for the other one.')
    res.json({ user: { ...req.user, accountType: account_type } })
  })

  router.put('/users/me/preferences', requireUser, async (req, res) => {
    const { role, hours } = validate(PreferencesBody, req.body)
    const user = await db.user.update({
      where: { id: req.user.id },
      data: { targetRole: role || null, weeklyHours: hours },
    })
    res.json(userToJson(user).preferences)
  })

  // Everything on the profile page: the user, their details and facts about the account.
  router.get('/users/me/profile', requireUser, async (req, res) => {
    const user = await db.user.findUnique({
      where: { id: req.user.id },
      include: { profile: true, accounts: { select: { providerId: true } } },
    })
    res.json({
      user: userToJson(user),
      details: detailsToJson(user.profile),
      account: {
        memberSince: day(user.createdAt),
        emailConfirmed: user.emailVerified,
        // "credential" is the email and password login.
        logins: [...new Set(user.accounts.map(({ providerId }) => (providerId === 'credential' ? 'email' : providerId)))].sort(),
      },
    })
  })

  // The name and photo shown in the app, and the profile details. The photo is stored as a data address, so no file is kept.
  router.put('/users/me/profile', requireUser, async (req, res) => {
    const { name, image, details } = validate(ProfileBody, req.body)
    const userId = req.user.id
    const [user, profile] = await db.$transaction([
      db.user.update({ where: { id: userId }, data: image === undefined ? { name } : { name, image } }),
      details
        ? db.profile.upsert({ where: { userId }, create: { userId, ...details }, update: details })
        : db.profile.findUnique({ where: { userId } }),
    ])
    res.json({ user: userToJson(user), details: detailsToJson(profile) })
  })

  // Removes the user's files and everything in the database that belongs to them (S4).
  router.delete('/users/me', requireUser, async (req, res) => {
    const userId = req.user.id
    const resumes = await db.resume.findMany({ where: { userId }, select: { filePath: true } })
    // Files first: if one cannot be deleted, the account is still there and the user can try again.
    for (const { filePath } of resumes) await rm(join(config.uploadDir, filePath), { force: true })
    // The database deletes the user's rows in the other tables too.
    await logOut(req, res)
    await db.user.deleteMany({ where: { id: userId } })
    res.json({ user: null })
  })

  return router
}
