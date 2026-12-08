/** Who is making this request? Other modules only need `requireUser` and `req.user.id`. */
import { createHash, randomBytes } from 'node:crypto'
import { config } from './config.js'
import { db } from './db.js'
import { HttpError } from './errors.js'

const COOKIE = 'session'
const SESSION_DAYS = 7
const cookieOptions = { httpOnly: true, sameSite: 'lax', secure: config.production, path: '/' }

/** A random secret for a cookie or link. Store only its hash. */
export const createToken = () => randomBytes(32).toString('base64url')
export const hashToken = (token) => createHash('sha256').update(token).digest('hex')

export async function startSession(res, userId) {
  const token = createToken()
  const maxAge = SESSION_DAYS * 24 * 60 * 60 * 1000
  await db.session.deleteMany({ where: { userId, expiresAt: { lt: new Date() } } })
  await db.session.create({
    data: { tokenHash: hashToken(token), userId, expiresAt: new Date(Date.now() + maxAge) },
  })
  res.cookie(COOKIE, token, { ...cookieOptions, maxAge })
}

export async function endSession(req, res) {
  const token = req.cookies[COOKIE]
  if (typeof token === 'string') {
    await db.session.deleteMany({ where: { tokenHash: hashToken(token) } })
  }
  res.clearCookie(COOKIE, cookieOptions)
}

const DEFAULT_HOURS = 6

/** What the browser may know about a user. Never add the password or reset token here. */
export const userToJson = ({ id, email, targetRole, weeklyHours }) => ({
  id,
  email,
  preferences: { role: targetRole ?? '', hours: weeklyHours ?? DEFAULT_HOURS },
})

/** The logged-in user, or null. */
export async function getUser(req) {
  const token = req.cookies[COOKIE]
  if (typeof token !== 'string') return null
  const session = await db.session.findUnique({
    where: { tokenHash: hashToken(token) },
    include: { user: true },
  })
  return session && session.expiresAt > new Date() ? userToJson(session.user) : null
}

/** Put this before any handler that needs a logged-in user. */
export async function requireUser(req, res, next) {
  req.user = await getUser(req)
  if (!req.user) throw new HttpError(401, 'Please log in.')
  next()
}
