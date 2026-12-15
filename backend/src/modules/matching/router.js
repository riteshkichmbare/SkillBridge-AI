/** Job description matching (R11-R15). Owner: Ritesh. */
import { Router } from 'express'
import { rateLimit } from 'express-rate-limit'
import { z } from 'zod'
import { requireUser } from '../../core/auth.js'
import { db } from '../../core/db.js'
import { HttpError, validate } from '../../core/errors.js'
import { verifiedSkills } from '../badges/service.js'
import { rankGaps } from '../gaps/rank.js'
import { findOrCreateSkillIds } from '../skills/service.js'
import { MAX_JOB_SKILLS, parseJob } from './extract.js'
import { calculateMatch } from './score.js'
import { searchJobs } from './search.js'
import { findOwnMatch, matchToJson } from './service.js'

const JobBody = z.object(
  {
    text: z
      .string('Paste the job description.')
      .trim()
      .min(80, 'Paste the full job description (at least a few sentences).')
      // Fits in the database column and in Groq's free limit for each minute.
      .max(15_000, 'This job description is too long. Paste only the part about the job.'),
  },
  'Paste the job description.',
)

const SearchQuery = z.object({
  q: z
    .string('Enter a role or skill.')
    .trim()
    .min(1, 'Enter a role or skill.')
    .max(100, 'Use at most 100 characters.'),
  beginner: z.literal('true').optional(),
})

const MatchBody = z.object(
  {
    resume_id: z.int32('Choose a resume.').positive('Choose a resume.'),
    job_id: z.int32('Choose a job.').positive('Choose a job.'),
    // The user can correct the title the AI found.
    title: z
      .string('Enter a job title.')
      .trim()
      .min(1, 'Enter a job title.')
      .max(200, 'Use at most 200 characters for the job title.')
      .optional(),
    job_skills: z
      .array(
        z.object({
          name: z
            .string('Enter a name for each skill.')
            .trim()
            .min(1, 'Enter a name for each skill.')
            .max(100, 'Use at most 100 characters for a skill.'),
          importance: z.enum(['required', 'preferred']),
        }),
        'Add at least one skill.',
      )
      .min(1, 'Add at least one skill.')
      .max(MAX_JOB_SKILLS, `Add at most ${MAX_JOB_SKILLS} skills.`),
  },
  'Choose a resume and a job.',
)

/** Rows for the job_skills table. If two names mean the same skill, "required" wins. */
async function toJobSkills(skills) {
  const ids = await findOrCreateSkillIds(skills)
  const required = new Map()
  skills.forEach(({ importance }, i) => {
    required.set(ids[i], required.get(ids[i]) || importance === 'required')
  })
  return [...required].map(([skillId, isRequired]) => ({ skillId, required: isRequired }))
}

const withSkills = {
  skills: {
    include: { skill: true },
    orderBy: [{ required: 'desc' }, { skill: { name: 'asc' } }],
  },
}

const listSkills = (job) =>
  job.skills.map(({ skill, required }) => ({
    name: skill.name,
    importance: required ? 'required' : 'preferred',
  }))

const jobToJson = (job) => ({ id: job.id, title: job.title, skills: listSkills(job) })

export function matchingRouter() {
  const router = Router()

  // Every new job uses AI tokens, which are limited.
  const limitJobs = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 20,
    keyGenerator: (req) => String(req.user.id),
    message: { detail: 'Too many job descriptions. Please try again in 15 minutes.' },
  })

  const limitSearches = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 40,
    keyGenerator: (req) => String(req.user.id),
    message: { detail: 'Too many searches. Please try again in 15 minutes.' },
  })

  // Every match adds rows to the database.
  const limitMatches = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 60,
    keyGenerator: (req) => String(req.user.id),
    message: { detail: 'Too many job matches. Please try again in 15 minutes.' },
  })

  router.get('/job-search', requireUser, limitSearches, async (req, res) => {
    const { q, beginner } = validate(SearchQuery, req.query)
    res.json(await searchJobs(q, beginner === 'true'))
  })

  router.post('/jobs', requireUser, limitJobs, async (req, res) => {
    const { text } = validate(JobBody, req.body)
    const userId = req.user.id

    // The same text again: show the saved skills instead of asking the AI twice.
    const existing = await db.job.findFirst({
      where: { userId, description: text, skills: { some: {} } },
      include: withSkills,
    })
    if (existing) return res.json(jobToJson(existing))

    const { title, skills } = await parseJob(text)
    const job = await db.job.create({
      data: { userId, title, description: text, skills: { create: await toJobSkills(skills) } },
      include: withSkills,
    })
    res.status(201).json(jobToJson(job))
  })

  // The user has corrected the job's skills. Save them, then compare them with the resume.
  router.post('/matches', requireUser, limitMatches, async (req, res) => {
    const body = validate(MatchBody, req.body)
    const userId = req.user.id
    const resume = await db.resume.findFirst({
      where: { id: body.resume_id, userId },
      include: { skills: { include: { skill: true } } },
    })
    if (!resume) throw new HttpError(404, 'Resume not found.')
    if (!resume.confirmed) throw new HttpError(409, 'Check and confirm this resume first.')
    const ownJob = await db.job.findFirst({ where: { id: body.job_id, userId } })
    if (!ownJob) throw new HttpError(404, 'Job not found.')

    const job = await db.job.update({
      where: { id: ownJob.id },
      data: {
        ...(body.title && { title: body.title }),
        skills: { deleteMany: {}, create: await toJobSkills(body.job_skills) },
      },
      include: withSkills,
    })
    const { score, details } = calculateMatch(
      listSkills(job),
      resume.skills.map(({ skill, evidence }) => ({ name: skill.name, evidence })),
      await verifiedSkills(userId),
    )
    const match = await db.matchResult.create({
      data: {
        resumeId: resume.id,
        jobId: job.id,
        score,
        skillDetails: details,
        gaps: rankGaps(details),
      },
      include: { job: true },
    })
    res.status(201).json(matchToJson(match))
  })

  // Scores the same resume and job again, with the skills verified since. The old score stays in the
  // history, so the progress chart shows the change.
  router.post('/matches/:matchId/recheck', requireUser, limitMatches, async (req, res) => {
    const userId = req.user.id
    const old = await findOwnMatch(userId, req.params.matchId)
    const [job, resume] = await Promise.all([
      db.job.findUniqueOrThrow({ where: { id: old.jobId }, include: withSkills }),
      db.resume.findUniqueOrThrow({ where: { id: old.resumeId }, include: { skills: { include: { skill: true } } } }),
    ])
    const { score, details } = calculateMatch(
      listSkills(job),
      resume.skills.map(({ skill, evidence }) => ({ name: skill.name, evidence })),
      await verifiedSkills(userId),
    )
    const match = await db.matchResult.create({
      data: { resumeId: resume.id, jobId: job.id, score, skillDetails: details, gaps: rankGaps(details) },
      include: { job: true },
    })
    res.status(201).json(matchToJson(match))
  })

  return router
}
