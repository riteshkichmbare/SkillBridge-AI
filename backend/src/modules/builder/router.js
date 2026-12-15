/** The resume builder: write a resume in the app, download it, and use it for Job match. */
import { createHash, randomUUID } from 'node:crypto'
import { Router } from 'express'
import { rateLimit } from 'express-rate-limit'
import { z } from 'zod'
import { requireSeeker } from '../../core/auth.js'
import { db } from '../../core/db.js'
import { HttpError, validate } from '../../core/errors.js'
import { skillRows } from '../skills/service.js'
import { ACCENTS, Content, points, startContent, TEMPLATES, toParsed } from './content.js'
import { improvePoints, writeSummary } from './writer.js'

const MAX_DRAFTS = 20
// The most points the AI rewords at once.
const MAX_POINTS = 15

const StartBody = z.object(
  { from: z.enum(['profile', 'blank', 'copy'], 'Choose how to start.'), id: z.int().positive().max(2 ** 31 - 1).optional() },
  'Choose how to start.',
)

const SaveBody = z.object(
  {
    name: z.string('Name this resume.').trim().min(1, 'Name this resume.').max(100, 'Use at most 100 characters for the name.'),
    template: z.enum(TEMPLATES, 'Choose a template from the list.'),
    accent: z.enum(ACCENTS, 'Choose a color from the list.'),
    content: Content,
  },
  'Enter your resume.',
)

const PointsBody = z.object(
  {
    title: z.string().max(500).default(''),
    details: z.string('Write a point first.').max(2000, 'Use at most 2000 characters for the points.'),
  },
  'Write a point first.',
)

const toJson = ({ id, name, template, accent, content, updatedAt }) => ({
  id,
  name,
  template,
  accent,
  content,
  updated_at: updatedAt,
})

/** The draft with this id, if it belongs to this user. */
async function findOwnDraft(userId, value) {
  const id = Number(value)
  const valid = Number.isInteger(id) && id > 0 && id < 2 ** 31
  const draft = valid && (await db.resumeDraft.findFirst({ where: { id, userId } }))
  if (!draft) throw new HttpError(404, 'Resume not found.')
  return draft
}

/** A new resume filled from the profile, the newest confirmed resume and the badges. */
async function contentFromProfile(userId) {
  const user = await db.user.findUniqueOrThrow({ where: { id: userId }, include: { profile: true, badges: true } })
  const resume = await db.resume.findFirst({ where: { userId, confirmed: true }, orderBy: { id: 'desc' } })
  return startContent({ user, profile: user.profile, parsed: resume?.parsedContent, badges: user.badges })
}

export function builderRouter() {
  const router = Router()

  // Every request uses AI tokens, which are limited.
  const limitWriting = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 20,
    keyGenerator: (req) => String(req.user.id),
    message: { detail: 'Too many requests. Please try again in 15 minutes.' },
  })

  router.get('/resume-drafts', requireSeeker, async (req, res) => {
    const drafts = await db.resumeDraft.findMany({
      where: { userId: req.user.id },
      orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
    })
    res.json(drafts.map(toJson))
  })

  router.post('/resume-drafts', requireSeeker, async (req, res) => {
    const { from, id } = validate(StartBody, req.body)
    const userId = req.user.id
    if ((await db.resumeDraft.count({ where: { userId } })) >= MAX_DRAFTS) {
      throw new HttpError(409, `You can keep ${MAX_DRAFTS} resumes. Delete one you no longer need.`)
    }
    let data = { name: 'My resume' }
    if (from === 'copy') {
      const { name, template, accent, content } = await findOwnDraft(userId, id)
      data = { name: `Copy of ${name}`.slice(0, 100), template, accent, content }
    } else {
      data.content = from === 'profile' ? await contentFromProfile(userId) : Content.parse({})
    }
    res.status(201).json(toJson(await db.resumeDraft.create({ data: { userId, ...data } })))
  })

  router.get('/resume-drafts/:draftId', requireSeeker, async (req, res) => {
    res.json(toJson(await findOwnDraft(req.user.id, req.params.draftId)))
  })

  router.put('/resume-drafts/:draftId', requireSeeker, async (req, res) => {
    const { id } = await findOwnDraft(req.user.id, req.params.draftId)
    const data = validate(SaveBody, req.body)
    res.json(toJson(await db.resumeDraft.update({ where: { id }, data })))
  })

  router.delete('/resume-drafts/:draftId', requireSeeker, async (req, res) => {
    const { id } = await findOwnDraft(req.user.id, req.params.draftId)
    await db.resumeDraft.deleteMany({ where: { id } })
    res.json({ detail: 'Resume deleted.' })
  })

  // Adds the resume to the Resumes page, confirmed, so Job match can use it. Doing it again updates it.
  router.post('/resume-drafts/:draftId/use', requireSeeker, async (req, res) => {
    const userId = req.user.id
    const draft = await findOwnDraft(userId, req.params.draftId)
    const parsedContent = toParsed(Content.parse(draft.content))
    if (!parsedContent.skills.length) throw new HttpError(422, 'Add at least one skill first. Job match compares your skills.')
    const skills = await skillRows(parsedContent.skills)
    // Takes the place of an uploaded file's hash: the same draft always finds the same resume.
    const fileHash = createHash('sha256').update(`resume-draft:${draft.id}`).digest('hex')
    const data = { fileName: draft.name, parsedContent, confirmed: true }
    const resume = await db.$transaction(async (tx) => {
      const saved = await tx.resume.upsert({
        where: { userId_fileHash: { userId, fileHash } },
        update: data,
        // There is no file. The name is only there because the column needs one, and nothing is saved under it.
        create: { userId, fileHash, filePath: `${randomUUID()}.draft`, ...data },
      })
      await tx.resumeSkill.deleteMany({ where: { resumeId: saved.id } })
      await tx.resumeSkill.createMany({ data: skills.map((skill) => ({ resumeId: saved.id, ...skill })) })
      return saved
    })
    res.json({ resume_id: resume.id })
  })

  // The AI help works on what is on the screen, which may not be saved yet.
  router.post('/resume-builder/summary', requireSeeker, limitWriting, async (req, res) => {
    const content = validate(Content, req.body?.content)
    const { education, experience, projects, skills } = toParsed(content)
    if (![education, experience, projects, skills].some((part) => part.length)) {
      throw new HttpError(422, 'Add your education, a project or some skills first, so there is something to write about.')
    }
    res.json({ summary: await writeSummary(content) })
  })

  router.post('/resume-builder/points', requireSeeker, limitWriting, async (req, res) => {
    const { title, details } = validate(PointsBody, req.body)
    const lines = points(details)
    if (!lines.length) throw new HttpError(422, 'Write a point first.')
    // The rest stay as they are, so a long list never loses a point.
    res.json({ points: [...(await improvePoints(title, lines.slice(0, MAX_POINTS))), ...lines.slice(MAX_POINTS)] })
  })

  return router
}
