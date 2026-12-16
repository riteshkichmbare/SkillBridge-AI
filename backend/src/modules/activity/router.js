/** Login activity in Settings: the devices that are logged in, and the login history. */
import { Router } from 'express'
import { z } from 'zod'
import { requireUser } from '../../core/auth.js'
import { db } from '../../core/db.js'
import { HttpError, validate } from '../../core/errors.js'
import { deviceName, record } from './service.js'

const SHOWN = 50

const DeviceId = z.coerce.number('Device not found.').pipe(z.int32('Device not found.'))

/** Everything the card shows. Never send a session's token: it is the login itself. */
async function loadActivity({ user, sessionId }) {
  const [sessions, history] = await Promise.all([
    db.session.findMany({
      where: { userId: user.id, expiresAt: { gt: new Date() } },
      orderBy: { id: 'desc' },
      select: { id: true, userAgent: true, ipAddress: true, createdAt: true },
    }),
    db.activity.findMany({ where: { userId: user.id }, orderBy: { id: 'desc' }, take: SHOWN }),
  ])
  return {
    devices: sessions
      .map((s) => ({ id: s.id, device: deviceName(s.userAgent), ip: s.ipAddress || null, date: s.createdAt, current: s.id === sessionId }))
      .sort((a, b) => b.current - a.current),
    history: history.map(({ id, kind, device, ip, createdAt }) => ({ id, kind, device, ip, date: createdAt })),
  }
}

/** Ends the user's other sessions that match. This browser's own ends with "Log out". */
async function logOutDevices({ user, sessionId }, where = {}) {
  const { count } = await db.session.deleteMany({ where: { AND: [{ userId: user.id, id: { not: sessionId } }, where] } })
  if (count) await record(user.id, 'device_out')
  return count
}

export function activityRouter() {
  const router = Router()

  router.get('/activity', requireUser, async (req, res) => {
    res.json(await loadActivity(req))
  })

  router.delete('/activity/devices', requireUser, async (req, res) => {
    await logOutDevices(req)
    res.json(await loadActivity(req))
  })

  router.delete('/activity/devices/:id', requireUser, async (req, res) => {
    const id = validate(DeviceId, req.params.id)
    if (!(await logOutDevices(req, { id }))) throw new HttpError(404, 'That device is already logged out.')
    res.json(await loadActivity(req))
  })

  return router
}
