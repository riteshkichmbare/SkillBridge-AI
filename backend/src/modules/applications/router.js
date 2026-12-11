/** The Applications board: jobs the user tracks from saved to offer, with deadlines and notes. */
import { Router } from 'express'
import { z } from 'zod'
import { requireUser } from '../../core/auth.js'
import { db } from '../../core/db.js'
import { HttpError, validate } from '../../core/errors.js'
import { Id } from '../matching/service.js'

export const STATUSES = ['saved', 'applied', 'interview', 'offer', 'rejected']
// Plenty for one job search, and it keeps the board quick.
export const MAX_APPLICATIONS = 300

const blankToNull = (v) => (typeof v === 'string' && !v.trim() ? null : v)
const text = (label, max) =>
  z.preprocess(blankToNull, z.string().trim().max(max, `Use at most ${max} characters for the ${label}.`).nullable().optional())

const Link = z.preprocess(
  blankToNull,
  z
    .string()
    .trim()
    .max(500, 'This link is too long.')
    .transform((v) => (/^[a-z]+:\/\//i.test(v) ? v : `https://${v}`))
    .refine((v) => {
      try {
        const url = new URL(v)
        return ['http:', 'https:'].includes(url.protocol) && url.hostname.includes('.')
      } catch {
        return false
      }
    }, 'Enter the job link, like https://example.com/jobs/1.')
    .nullable()
    .optional(),
)

const Deadline = z.preprocess(
  blankToNull,
  z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Choose a date.')
    .refine((v) => !Number.isNaN(Date.parse(`${v}T00:00:00Z`)), 'Choose a date.')
    .nullable()
    .optional(),
)

const Fields = {
  title: z.string('Enter the job title.').trim().min(1, 'Enter the job title.').max(200, 'Use at most 200 characters for the job title.'),
  company: text('company', 200),
  location: text('location', 100),
  url: Link,
  description: text('job description', 15_000),
  status: z.enum(STATUSES, 'Choose a status.').optional(),
  deadline: Deadline,
  notes: text('notes', 2000),
  match_id: Id.nullable().optional(),
}

const NewBody = z.object(Fields, 'Enter the job details.')
const ChangeBody = z
  .object({ ...Fields, title: Fields.title.optional() }, 'Enter what to change.')
  .refine((body) => Object.keys(body).length > 0, 'Enter what to change.')

const withMatch = { match: { include: { job: { select: { title: true } } } } }

export const applicationToJson = (a) => ({
  id: a.id,
  title: a.title,
  company: a.company,
  location: a.location,
  url: a.url,
  status: a.status,
  deadline: a.deadline ? a.deadline.toISOString().slice(0, 10) : null,
  notes: a.notes,
  has_description: Boolean(a.description),
  applied_at: a.appliedAt,
  created_at: a.createdAt,
  updated_at: a.updatedAt,
  match: a.match
    ? { id: a.match.id, score: Math.round(a.match.score), title: a.match.job.title, date: a.match.createdAt.toISOString().slice(0, 10) }
    : null,
})

/** The application in the address, if it belongs to this user. */
async function findOwn(req) {
  const id = Id.safeParse(req.params.applicationId)
  const found = id.success && (await db.application.findFirst({ where: { id: id.data, userId: req.user.id } }))
  if (!found) throw new HttpError(404, 'Application not found.')
  return found
}

/** Checks that a match given in the body is the user's own. */
async function checkMatch(userId, matchId) {
  if (matchId == null) return
  const own = await db.matchResult.findFirst({ where: { id: matchId, job: { userId } }, select: { id: true } })
  if (!own) throw new HttpError(404, 'Match not found.')
}

/** The body in the table's own names. `deadline` becomes a date, and the first move to "applied" is remembered. */
function toData(body, current = null) {
  const data = {}
  for (const key of ['title', 'company', 'location', 'url', 'description', 'status', 'notes']) {
    if (body[key] !== undefined) data[key] = body[key]
  }
  if (body.deadline !== undefined) data.deadline = body.deadline ? new Date(`${body.deadline}T00:00:00Z`) : null
  if (body.match_id !== undefined) data.matchId = body.match_id
  const moved = data.status && !['saved', 'rejected'].includes(data.status)
  if (moved && !current?.appliedAt) data.appliedAt = new Date()
  return data
}

export function applicationsRouter() {
  const router = Router()

  router.get('/applications', requireUser, async (req, res) => {
    const list = await db.application.findMany({
      where: { userId: req.user.id },
      include: withMatch,
      orderBy: [{ updatedAt: 'desc' }],
    })
    res.json(list.map(applicationToJson))
  })

  // Saving the same job twice (the same link, or the same match) returns the card that is already there.
  router.post('/applications', requireUser, async (req, res) => {
    const body = validate(NewBody, req.body)
    const userId = req.user.id
    await checkMatch(userId, body.match_id)
    const same = [body.url && { url: body.url }, body.match_id && { matchId: body.match_id }].filter(Boolean)
    if (same.length) {
      const existing = await db.application.findFirst({ where: { userId, OR: same }, include: withMatch })
      if (existing) return res.json(applicationToJson(existing))
    }
    if ((await db.application.count({ where: { userId } })) >= MAX_APPLICATIONS) {
      throw new HttpError(409, `You can track up to ${MAX_APPLICATIONS} jobs. Delete some old ones first.`)
    }
    const created = await db.application.create({ data: { userId, ...toData(body) }, include: withMatch })
    res.status(201).json(applicationToJson(created))
  })

  router.put('/applications/:applicationId', requireUser, async (req, res) => {
    const current = await findOwn(req)
    const body = validate(ChangeBody, req.body)
    await checkMatch(req.user.id, body.match_id)
    if (body.url && body.url !== current.url) {
      const taken = await db.application.findFirst({ where: { userId: req.user.id, url: body.url, id: { not: current.id } } })
      if (taken) throw new HttpError(409, `You already track this job: ${taken.title}.`)
    }
    const changed = await db.application.update({ where: { id: current.id }, data: toData(body, current), include: withMatch })
    res.json(applicationToJson(changed))
  })

  // The job ad, for matching a saved job with a resume.
  router.get('/applications/:applicationId/description', requireUser, async (req, res) => {
    const { title, company, description } = await findOwn(req)
    if (!description) throw new HttpError(404, 'This job has no description. Paste it on the Job match page.')
    res.json({ title, company, description })
  })

  router.delete('/applications/:applicationId', requireUser, async (req, res) => {
    const { id } = await findOwn(req)
    await db.application.delete({ where: { id } })
    res.status(204).end()
  })

  return router
}
