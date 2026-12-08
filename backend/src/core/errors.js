import { config } from './config.js'

/** Throw this to send the user a readable message. The frontend shows `detail`. */
export class HttpError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}

/** Placeholder for endpoints that are not built yet. */
export function notImplemented(requirement) {
  return () => {
    throw new HttpError(501, `Not built yet (${requirement}).`)
  }
}

/** Check `data` against a Zod schema, or tell the user the first problem. */
export function validate(schema, data) {
  const result = schema.safeParse(data)
  if (!result.success) throw new HttpError(422, result.error.issues[0].message)
  return result.data
}

const CONNECTION_ERRORS = ['P1000', 'P1001', 'P1002', 'P1017', 'ECONNREFUSED', 'ETIMEDOUT']

// The MySQL driver reports a failed connection as error 45028, which Prisma only puts in the message.
function isDatabaseDown(error) {
  return (
    CONNECTION_ERRORS.includes(error.code) ||
    (error.code === 'P2039' && error.message.includes('`45028`'))
  )
}

// Express recognises error handlers by their four arguments.
export function handleError(error, req, res, next) {
  if (res.headersSent) return next(error)
  if (error instanceof HttpError) {
    return res.status(error.status).json({ detail: error.message })
  }
  // Errors from Express itself, such as a body that is not valid JSON.
  if (error.expose && error.status < 500) {
    return res.status(error.status).json({ detail: 'The request could not be read.' })
  }
  // Log the type and code only: the full message can contain personal data.
  console.error(`${req.method} ${req.path} failed:`, error.name, error.code ?? '')
  if (!config.production) console.error(error.stack)
  if (isDatabaseDown(error)) {
    console.error('Cannot connect to MySQL. Is it running, and is DATABASE_URL in .env correct?')
    return res.status(503).json({ detail: 'The database is not available. Please try again later.' })
  }
  res.status(500).json({ detail: 'Something went wrong. Please try again.' })
}
