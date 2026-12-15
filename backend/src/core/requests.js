/** Small helpers for reading and limiting requests. */
import { rateLimit } from 'express-rate-limit'

/** At most `limit` requests in 15 minutes from one visitor. `options` are express-rate-limit's own. */
export const limitPerVisitor = (limit, detail, options) =>
  rateLimit({ windowMs: 15 * 60 * 1000, limit, message: { detail }, ...options })

/** The same for one logged-in user. Use it after `requireUser`. */
export const limitPerUser = (limit, detail) =>
  limitPerVisitor(limit, detail, { keyGenerator: (req) => String(req.user.id) })

/** An id from an address. Anything that is not a valid id becomes 0, which no row has. */
export function toId(text) {
  const id = Number(text)
  return Number.isInteger(id) && id > 0 && id < 2 ** 31 ? id : 0
}
