/** "Your data": a copy of everything saved about the user, which the page turns into a PDF. */
import { Router } from 'express'
import { requireUser } from '../../core/auth.js'
import { limitPerUser } from '../../core/requests.js'
import { record } from '../activity/service.js'
import { collect } from './service.js'

export function exportRouter() {
  const router = Router()

  router.get('/users/me/export', requireUser, limitPerUser(20, 'You opened your data many times. Try again in 15 minutes.'), async (req, res) => {
    const sections = await collect(req.user.id)
    // In the history, so the owner notices if someone else took a copy.
    await record(req.user.id, 'data_copy')
    res.json({ date: new Date(), sections })
  })

  return router
}
