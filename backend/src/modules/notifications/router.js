/** The bell menu: the user's notifications, marking them read, and the email settings. */
import { Router } from 'express'
import { z } from 'zod'
import { requireUser } from '../../core/auth.js'
import { db } from '../../core/db.js'
import { validate } from '../../core/errors.js'
import { notificationToJson } from './service.js'

const SHOWN = 30

const ReadBody = z.object(
  {
    // Leave it out to mark every notification read.
    ids: z.array(z.int32('Notification not found.')).max(SHOWN, 'Too many notifications.').optional(),
  },
  'Choose notifications.',
)

// Either setting, or both.
const SettingsBody = z.object(
  { byEmail: z.boolean('Choose on or off.').optional(), jobAlerts: z.boolean('Choose on or off.').optional() },
  'Choose on or off.',
)

const SETTINGS = { notifyByEmail: true, jobAlerts: true }
const settingsToJson = (user) => ({ byEmail: Boolean(user?.notifyByEmail), jobAlerts: user?.jobAlerts ?? true })

export function notificationsRouter() {
  const router = Router()

  router.get('/notifications', requireUser, async (req, res) => {
    const userId = req.user.id
    const [items, unread, user] = await Promise.all([
      db.notification.findMany({ where: { userId }, orderBy: { id: 'desc' }, take: SHOWN }),
      db.notification.count({ where: { userId, readAt: null } }),
      db.user.findUnique({ where: { id: userId }, select: SETTINGS }),
    ])
    res.json({ items: items.map(notificationToJson), unread, ...settingsToJson(user) })
  })

  router.post('/notifications/read', requireUser, async (req, res) => {
    const { ids } = validate(ReadBody, req.body ?? {})
    await db.notification.updateMany({
      where: { userId: req.user.id, readAt: null, ...(ids && { id: { in: ids } }) },
      data: { readAt: new Date() },
    })
    const unread = await db.notification.count({ where: { userId: req.user.id, readAt: null } })
    res.json({ unread })
  })

  router.put('/notifications/settings', requireUser, async (req, res) => {
    const { byEmail, jobAlerts } = validate(SettingsBody, req.body)
    const user = await db.user.update({
      where: { id: req.user.id },
      data: { notifyByEmail: byEmail, jobAlerts },
      select: SETTINGS,
    })
    res.json(settingsToJson(user))
  })

  return router
}
