import cookieParser from 'cookie-parser'
import express from 'express'
import { rateLimit } from 'express-rate-limit'
import helmet from 'helmet'
import { toNodeHandler } from 'better-auth/node'
import { auth } from './core/auth.js'
import { config } from './core/config.js'
import { browserErrors, handleError, HttpError } from './core/errors.js'
import { accountsRouter } from './modules/accounts/router.js'
import { activityRouter } from './modules/activity/router.js'
import { rememberVisitor } from './modules/activity/service.js'
import { router as dashboard } from './modules/dashboard/router.js'
import { router as gaps } from './modules/gaps/router.js'
import { builderRouter } from './modules/builder/router.js'
import { badgesRouter } from './modules/badges/router.js'
import { exportRouter } from './modules/export/router.js'
import { publicRouter } from './modules/public/router.js'
import { candidatesRouter } from './modules/hiring/candidates.js'
import { messagesRouter } from './modules/hiring/messages.js'
import { recruiterRouter } from './modules/hiring/recruiter.js'
import { voiceRouter } from './modules/voice/router.js'
import { verifyRouter } from './modules/hiring/verify.js'
import { adminRouter } from './modules/admin/router.js'
import { paymentsRouter } from './modules/payments/router.js'
import { seekerRouter } from './modules/hiring/seeker.js'
import { jobTestsRouter } from './modules/hiring/tests.js'
import { improverRouter } from './modules/improver/router.js'
import { interviewsRouter } from './modules/interviews/router.js'
import { matchingRouter } from './modules/matching/router.js'
import { notificationsRouter } from './modules/notifications/router.js'
import { resumesRouter } from './modules/resumes/router.js'
import { roadmapsRouter } from './modules/roadmaps/router.js'
import { safetyRouter } from './modules/safety/router.js'
import { supportRouter } from './modules/support/router.js'

// The only addresses of Better Auth that the app uses. Everything else it offers stays closed, such as its
// own sign-in, sign-up and profile updates: the accounts module has those, with the app's limits and checks.
const BETTER_AUTH_ROUTES = new Set([
  'POST /api/auth/sign-in/social',
  'GET /api/auth/callback/google',
  'POST /api/auth/two-factor/enable',
  'POST /api/auth/two-factor/disable',
  'POST /api/auth/two-factor/verify-totp',
  'POST /api/auth/two-factor/verify-backup-code',
])

/** Hands those addresses to Better Auth. Any other address goes on to the app's own routes, or "Not found". */
function betterAuthRoutes() {
  const handle = toNodeHandler(auth)
  const { host } = new URL(config.appUrl)
  // Slows down guessing 2FA codes, and the password that turns 2FA on or off.
  const limitFailures = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    skipSuccessfulRequests: true,
    message: { message: 'Too many attempts. Please try again in 15 minutes.' },
  })
  return (req, res, next) => {
    // Compare the address exactly as it was sent. Better Auth tidies it up first, so "x/../sign-in/email"
    // would reach its sign-in if this only looked for addresses to refuse.
    const path = req.url.split('?')[0]
    if (!BETTER_AUTH_ROUTES.has(`${req.method} ${path}`)) return next()
    // Better Auth builds the full address from these headers, so a visitor must not choose them.
    req.headers.host = host
    delete req.headers['x-forwarded-proto']
    if (!path.startsWith('/api/auth/two-factor/')) return handle(req, res)
    limitFailures(req, res, (error) => (error ? next(error) : handle(req, res)))
  }
}

export function createApp() {
  const app = express()
  app.disable('x-powered-by')
  // Requests come through the frontend's server. This finds the visitor's own address behind it, so the
  // limits count each visitor separately, and one person's wrong passwords do not lock out everyone.
  app.set('trust proxy', config.trustProxy)
  app.use(rememberVisitor)
  // Standard browser protections on every answer. The API only sends JSON and redirects,
  // so its content policy allows nothing to load or run, and no other site may frame it.
  app.use(helmet({
    contentSecurityPolicy: { useDefaults: false, directives: { defaultSrc: ["'none'"], frameAncestors: ["'none'"] } },
  }))
  // Before express.json, because Better Auth reads the request body itself.
  app.use(betterAuthRoutes())
  app.use(express.json())
  app.use(cookieParser())

  app.get('/api/health', (req, res) => res.json({ status: 'ok' }))
  app.post('/api/errors', browserErrors())
  app.use('/api', accountsRouter(), activityRouter(), exportRouter(), resumesRouter(), matchingRouter(), roadmapsRouter(), interviewsRouter(), notificationsRouter(), improverRouter(), builderRouter(), badgesRouter(), publicRouter(), supportRouter(), safetyRouter(), seekerRouter(), recruiterRouter(), verifyRouter(), paymentsRouter(), adminRouter(), candidatesRouter(), jobTestsRouter(), messagesRouter(), voiceRouter())
  app.use('/api', gaps, dashboard)

  app.use(() => {
    throw new HttpError(404, 'Not found.')
  })
  app.use(handleError)
  return app
}
