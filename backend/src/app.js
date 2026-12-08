import cookieParser from 'cookie-parser'
import express from 'express'
import { handleError, HttpError } from './core/errors.js'
import { accountsRouter } from './modules/accounts/router.js'
import { router as dashboard } from './modules/dashboard/router.js'
import { router as gaps } from './modules/gaps/router.js'
import { interviewsRouter } from './modules/interviews/router.js'
import { matchingRouter } from './modules/matching/router.js'
import { resumesRouter } from './modules/resumes/router.js'
import { roadmapsRouter } from './modules/roadmaps/router.js'

export function createApp() {
  const app = express()
  app.disable('x-powered-by')
  app.use(express.json())
  app.use(cookieParser())

  app.get('/api/health', (req, res) => res.json({ status: 'ok' }))
  app.use('/api', accountsRouter(), resumesRouter(), matchingRouter(), roadmapsRouter(), interviewsRouter())
  app.use('/api', gaps, dashboard)

  app.use(() => {
    throw new HttpError(404, 'Not found.')
  })
  app.use(handleError)
  return app
}
