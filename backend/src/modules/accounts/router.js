/** Accounts and profile (S1-S5). Owner: Shreya. */
import { Router } from 'express'
import { rateLimit } from 'express-rate-limit'
import { z } from 'zod'
import { endSession, getUser, startSession } from '../../core/auth.js'
import { db } from '../../core/db.js'
import { HttpError, validate } from '../../core/errors.js'
import { checkPassword, hashPassword } from './passwords.js'

const email = z
  .string('Enter your email.')
  .trim()
  .toLowerCase()
  .max(320, 'That email is too long.')
  .pipe(z.email('Enter a valid email.'))

const SignupBody = z.object(
  {
    email,
    password: z
      .string('Enter a password.')
      .min(8, 'Use at least 8 characters for the password.')
      .max(128, 'Use at most 128 characters for the password.'),
  },
  'Enter your email and password.',
)

const LoginBody = z.object(
  { email, password: z.string('Enter your password.').min(1, 'Enter your password.').max(128, 'Wrong email or password.') },
  'Enter your email and password.',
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

  router.post('/auth/signup', limitFailures, async (req, res) => {
    const { email, password } = validate(SignupBody, req.body)
    const passwordHash = await hashPassword(password)
    let user
    try {
      user = await db.user.create({
        data: { email, passwordHash },
        select: { id: true, email: true },
      })
    } catch (error) {
      if (error.code === 'P2002') throw new HttpError(409, 'An account with this email already exists.')
      throw error
    }
    await startSession(res, user.id)
    res.status(201).json({ user })
  })

  router.post('/auth/login', limitFailures, async (req, res) => {
    const { email, password } = validate(LoginBody, req.body)
    const user = await db.user.findUnique({ where: { email } })
    const correct = await checkPassword(password, user?.passwordHash ?? unknownUserHash)
    if (!user || !correct) throw new HttpError(401, 'Wrong email or password.')
    await startSession(res, user.id)
    res.json({ user: { id: user.id, email: user.email } })
  })

  router.post('/auth/logout', async (req, res) => {
    await endSession(req, res)
    res.json({ user: null })
  })

  router.get('/auth/me', async (req, res) => {
    res.json({ user: await getUser(req) })
  })

  return router
}
