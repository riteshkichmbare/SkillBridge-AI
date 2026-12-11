import cookieParser from 'cookie-parser'
import express from 'express'
import helmet from 'helmet'
import { toNodeHandler } from 'better-auth/node'
import { auth } from './core/auth.js'
import { handleError, HttpError } from './core/errors.js'
import { accountsRouter } from './modules/accounts/router.js'
import { router as dashboard } from './modules/dashboard/router.js'
import { router as gaps } from './modules/gaps/router.js'
import { applicationsRouter } from './modules/applications/router.js'
import { badgesRouter } from './modules/badges/router.js'
import { improverRouter } from './modules/improver/router.js'
import { interviewsRouter } from './modules/interviews/router.js'
import { matchingRouter } from './modules/matching/router.js'
import { notificationsRouter } from './modules/notifications/router.js'
import { resumesRouter } from './modules/resumes/router.js'
import { roadmapsRouter } from './modules/roadmaps/router.js'

// These login addresses are handled in the accounts module, which adds the app's own limits and messages.
// Better Auth's own versions of them are turned off, so nobody can go around those limits.
const OWN_ROUTES = new Set(['signup', 'login', 'logout', 'me', 'providers', 'forgot-password', 'reset-password'])
const BLOCKED = new Set(['sign-up/email', 'sign-in/email', 'request-password-reset', 'delete-user'])

/** Better Auth answers the rest of /api/auth: 2FA, Google and GitHub, and email links. */
function betterAuthRoutes() {
  const handle = toNodeHandler(auth)
  return (req, res, next) => {
    const prefix = '/api/auth/'
    if (!req.path.startsWith(prefix)) return next()
    const route = req.path.slice(prefix.length).replace(/\/+$/, '')
    if (OWN_ROUTES.has(route)) return next()
    if (BLOCKED.has(route)) throw new HttpError(404, 'Not found.')
    return handle(req, res)
  }
}

export function createApp() {
  const app = express()
  app.disable('x-powered-by')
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
  app.use('/api', accountsRouter(), resumesRouter(), matchingRouter(), roadmapsRouter(), interviewsRouter(), notificationsRouter(), improverRouter(), applicationsRouter(), badgesRouter())
  app.use('/api', gaps, dashboard)

  app.use(() => {
    throw new HttpError(404, 'Not found.')
  })
  app.use(handleError)
  return app
}
