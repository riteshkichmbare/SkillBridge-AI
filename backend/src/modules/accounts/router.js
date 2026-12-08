/** Accounts and profile (S1-S5). Owner: Shreya. */
import { rm } from 'node:fs/promises'
import { join } from 'node:path'
import { Router } from 'express'
import { rateLimit } from 'express-rate-limit'
import { z } from 'zod'
import {
  createToken,
  endSession,
  getUser,
  hashToken,
  requireUser,
  startSession,
  userToJson,
} from '../../core/auth.js'
import { config } from '../../core/config.js'
import { db } from '../../core/db.js'
import { checkEmailIsSetUp, sendEmail } from '../../core/email.js'
import { HttpError, validate } from '../../core/errors.js'
import { checkPassword, hashPassword } from './passwords.js'

const RESET_MINUTES = 30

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

const SignupBody = z.object({ email, password: newPassword }, 'Enter your email and password.')

const ForgotPasswordBody = z.object({ email }, 'Enter your email.')

const ResetPasswordBody = z.object(
  { token: z.string('This reset link is not valid.'), new_password: newPassword },
  'Enter a password.',
)

const LoginBody = z.object(
  { email, password: z.string('Enter your password.').min(1, 'Enter your password.').max(128, 'Wrong email or password.') },
  'Enter your email and password.',
)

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

// Checked when the email is unknown, so both kinds of failure take equally long.
const unknownUserHash = await hashPassword('no such user')

export function accountsRouter() {
  const router = Router()

  // Slows down password guessing: 10 failed tries per address every 15 minutes.
  const limitFailures = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    skipSuccessfulRequests: true,
    message: { detail: 'Too many attempts. Please try again in 15 minutes.' },
  })

  // Stops someone flooding an inbox with reset emails.
  const limitResetEmails = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 5,
    message: { detail: 'Too many requests. Please try again in 15 minutes.' },
  })

  router.post('/auth/signup', limitFailures, async (req, res) => {
    const { email, password } = validate(SignupBody, req.body)
    const passwordHash = await hashPassword(password)
    let user
    try {
      user = await db.user.create({ data: { email, passwordHash } })
    } catch (error) {
      if (error.code === 'P2002') throw new HttpError(409, 'An account with this email already exists.')
      throw error
    }
    await startSession(res, user.id)
    res.status(201).json({ user: userToJson(user) })
  })

  router.post('/auth/login', limitFailures, async (req, res) => {
    const { email, password } = validate(LoginBody, req.body)
    const user = await db.user.findUnique({ where: { email } })
    const correct = await checkPassword(password, user?.passwordHash ?? unknownUserHash)
    if (!user || !correct) throw new HttpError(401, 'Wrong email or password.')
    await startSession(res, user.id)
    res.json({ user: userToJson(user) })
  })

  router.post('/auth/forgot-password', limitResetEmails, async (req, res) => {
    const { email } = validate(ForgotPasswordBody, req.body)
    checkEmailIsSetUp()
    const user = await db.user.findUnique({ where: { email } })
    if (user) {
      const token = createToken()
      await db.user.update({
        where: { id: user.id },
        data: {
          resetTokenHash: hashToken(token),
          resetTokenExpiresAt: new Date(Date.now() + RESET_MINUTES * 60 * 1000),
        },
      })
      await sendEmail({
        to: user.email,
        subject: 'Reset your SkillBridge AI password',
        text:
          `Open this link to choose a new password:\n${config.appUrl}/reset-password?token=${token}\n\n` +
          `It works once, for ${RESET_MINUTES} minutes. If you did not ask for it, ignore this email.`,
      })
    }
    // The same reply either way, so nobody can find out who has an account.
    res.json({ detail: 'If an account exists for that email, a reset link has been sent.' })
  })

  router.post('/auth/reset-password', limitFailures, async (req, res) => {
    const { token, new_password } = validate(ResetPasswordBody, req.body)
    const passwordHash = await hashPassword(new_password)
    const resetTokenHash = hashToken(token)
    await db.$transaction(async (tx) => {
      const user = await tx.user.findFirst({ where: { resetTokenHash } })
      // Checking the token again in the update makes sure a link only works once.
      const { count } = await tx.user.updateMany({
        where: { id: user?.id ?? 0, resetTokenHash, resetTokenExpiresAt: { gt: new Date() } },
        data: { passwordHash, resetTokenHash: null, resetTokenExpiresAt: null },
      })
      if (count === 0) {
        throw new HttpError(400, 'This reset link is not valid or has expired. Please request a new one.')
      }
      // Log out every browser, in case someone else knew the old password.
      await tx.session.deleteMany({ where: { userId: user.id } })
    })
    res.json({ detail: 'Your password has been changed.' })
  })

  router.post('/auth/logout', async (req, res) => {
    await endSession(req, res)
    res.json({ user: null })
  })

  router.get('/auth/me', async (req, res) => {
    res.json({ user: await getUser(req) })
  })

  router.put('/users/me/preferences', requireUser, async (req, res) => {
    const { role, hours } = validate(PreferencesBody, req.body)
    const user = await db.user.update({
      where: { id: req.user.id },
      data: { targetRole: role || null, weeklyHours: hours },
    })
    res.json(userToJson(user).preferences)
  })

  // Removes the user's files and everything in the database that belongs to them (S4).
  router.delete('/users/me', requireUser, async (req, res) => {
    const userId = req.user.id
    const resumes = await db.resume.findMany({ where: { userId }, select: { filePath: true } })
    // Files first: if one cannot be deleted, the account is still there and the user can try again.
    for (const { filePath } of resumes) await rm(join(config.uploadDir, filePath), { force: true })
    // The database deletes the user's rows in the other tables too.
    await db.user.deleteMany({ where: { id: userId } })
    await endSession(req, res)
    res.json({ user: null })
  })

  return router
}
