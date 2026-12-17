import { z } from 'zod'
import { config } from './config.js'
import { limitPerVisitor } from './requests.js'

/** Throw this to send the user a readable message. The frontend shows `detail`. */
export class HttpError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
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

/** The lines of the stack that say where in the code it went wrong, without the message line. */
const whereIn = (error) => String(error.stack ?? '').split('\n').slice(1, 6).join('\n')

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
  // Log the type, code and where in the code. The message stays out: it can contain personal data.
  console.error(`[server error] ${req.method} ${req.path}:`, error.name, error.code ?? '')
  console.error(config.production ? whereIn(error) : error.stack)
  if (isDatabaseDown(error)) {
    console.error('Cannot connect to MySQL. Is it running, and is DATABASE_URL in .env correct?')
    return res.status(503).json({ detail: 'The database is not available. Please try again later.' })
  }
  res.status(500).json({ detail: 'Something went wrong. Please try again.' })
}

const BrowserError = z.object({
  message: z.string().max(300),
  where: z.enum(['crash', 'page', 'promise']),
  page: z.string().max(200).default(''),
  stack: z.string().max(2000).default(''),
})

/** Errors from visitors' browsers, sent by the frontend's errorReport. They go into the server's log. */
export function browserErrors() {
  const limit = limitPerVisitor(20, 'Too many error reports.')
  return [limit, (req, res) => {
    const report = BrowserError.safeParse(req.body)
    if (report.success) {
      const { message, where, page, stack } = report.data
      // One line each, so a report cannot fake other lines in the log.
      const line = (text) => text.replace(/[\r\n\u2028\u2029]+/g, ' ').trim()
      console.error(`[browser error] ${where} on ${line(page) || '/'}: ${line(message)}`)
      for (const at of stack.split('\n').slice(1, 6)) console.error(`    ${line(at)}`)
    }
    res.status(204).end()
  }]
}
