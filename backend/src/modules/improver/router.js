/** The resume improver: better wording, a tailored resume and a cover letter for one job match. */
import { Router } from 'express'
import { rateLimit } from 'express-rate-limit'
import { requireSeeker } from '../../core/auth.js'
import { db } from '../../core/db.js'
import { HttpError } from '../../core/errors.js'
import { findOwnMatch } from '../matching/service.js'
import { suggestBetterLines, tailorResume, writeCoverLetter } from './writer.js'

/** The match's resume and job, ready for the AI. */
async function load(req) {
  const match = await findOwnMatch(req.user.id, req.params.matchId)
  const resume = await db.resume.findUnique({ where: { id: match.resumeId } })
  const job = await db.job.findUnique({ where: { id: match.jobId }, include: { skills: { include: { skill: true } } } })
  if (!resume?.parsedContent) throw new HttpError(409, 'This resume has no details yet. Check and confirm it first.')
  return {
    parsed: resume.parsedContent,
    job: {
      title: job.title,
      description: job.description,
      skills: job.skills.map(({ skill, required }) => ({ name: skill.name, required })),
    },
  }
}

export function improverRouter() {
  const router = Router()

  // Every request uses AI tokens, which are limited.
  const limitWriting = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 20,
    keyGenerator: (req) => String(req.user.id),
    message: { detail: 'Too many requests. Please try again in 15 minutes.' },
  })

  router.post('/matches/:matchId/rewrite', requireSeeker, limitWriting, async (req, res) => {
    const { parsed, job } = await load(req)
    const hasLines = ['experience', 'projects'].some((s) => (parsed[s] || []).some((t) => String(t).trim()))
    if (!hasLines) throw new HttpError(422, 'Add some experience or project lines to your resume first.')
    res.json({ suggestions: await suggestBetterLines(parsed, job) })
  })

  router.post('/matches/:matchId/tailor', requireSeeker, limitWriting, async (req, res) => {
    const { parsed, job } = await load(req)
    res.json(await tailorResume(parsed, job))
  })

  router.post('/matches/:matchId/cover-letter', requireSeeker, limitWriting, async (req, res) => {
    const { parsed, job } = await load(req)
    res.json({ letter: await writeCoverLetter(parsed, job) })
  })

  return router
}
