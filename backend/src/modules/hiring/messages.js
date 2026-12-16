/** The chat between a recruiter and an applicant. It is open while the applicant is shortlisted. Owner: Shreya. */
import { Router } from 'express'
import { z } from 'zod'
import { requireRecruiter, requireSeeker } from '../../core/auth.js'
import { db } from '../../core/db.js'
import { HttpError, validate } from '../../core/errors.js'
import { limitPerUser, toId } from '../../core/requests.js'
import { notify } from '../notifications/service.js'
import { contactShared, findOwnApplicant } from './service.js'

const MAX_SHOWN = 200

const MessageBody = z.object(
  { text: z.string('Write a message.').trim().min(1, 'Write a message.').max(2000, 'Use at most 2000 characters for a message.') },
  'Write a message.',
)

const messageToJson = ({ id, fromRecruiter, text, createdAt }, recruiter) => ({
  id,
  mine: fromRecruiter === recruiter,
  text,
  date: createdAt.toISOString(),
})

async function findOwnApplication(userId, applicationId) {
  const application = await db.application.findFirst({
    where: { id: toId(applicationId), userId },
    include: { post: { include: { company: true } } },
  })
  if (!application) throw new HttpError(404, 'Application not found.')
  return application
}

/** Both sides have the same two addresses. Only who they are and what they may read differs. */
function addSide(router, path, guard, find, recruiter) {
  const limit = limitPerUser(60, 'Too many messages. Please try again in 15 minutes.')

  // Opening the chat marks the other side's messages read.
  router.get(path, guard, async (req, res) => {
    const application = await find(req.user.id, req.params.id)
    const open = contactShared(application)
    res.set('Cache-Control', 'no-store')
    // After a rejection the contact details are hidden again. Messages may hold them, so they are hidden too.
    if (recruiter && !open) return res.json({ open, messages: [] })
    const messages = await db.message.findMany({
      where: { applicationId: application.id },
      orderBy: { id: 'desc' },
      take: MAX_SHOWN,
    })
    await db.message.updateMany({
      where: { applicationId: application.id, fromRecruiter: !recruiter, readAt: null, id: { lte: messages[0]?.id ?? 0 } },
      data: { readAt: new Date() },
    })
    res.json({ open, messages: messages.reverse().map((message) => messageToJson(message, recruiter)) })
  })

  router.post(path, guard, limit, async (req, res) => {
    const application = await find(req.user.id, req.params.id)
    if (!contactShared(application)) {
      throw new HttpError(409, recruiter ? 'Shortlist this applicant to write to them.' : 'You can write to the company once it shortlists you.')
    }
    const { text } = validate(MessageBody, req.body)
    // One notification until the other side reads, not one for each message.
    const waiting = await db.message.count({ where: { applicationId: application.id, fromRecruiter: recruiter, readAt: null } })
    const message = await db.message.create({ data: { applicationId: application.id, fromRecruiter: recruiter, text } })
    if (!waiting) {
      const { post } = application
      await notify(recruiter ? application.userId : post.company.userId, {
        kind: 'message',
        key: String(message.id),
        title: `New message from ${recruiter ? post.company.name : application.name}`.slice(0, 200),
        body: `About ${post.title}. Open it to read and reply.`,
        link: recruiter ? 'applications' : `applicants/${application.id}`,
      }).catch((error) => console.error(`Could not save the message notification. (${error.message})`))
    }
    res.status(201).json(messageToJson(message, recruiter))
  })
}

export function messagesRouter() {
  const router = Router()
  addSide(router, '/applicants/:id/messages', requireRecruiter, findOwnApplicant, true)
  addSide(router, '/applications/:id/messages', requireSeeker, findOwnApplication, false)
  return router
}
