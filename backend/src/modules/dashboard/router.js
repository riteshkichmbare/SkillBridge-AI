/**
 * Dashboard (S16-S20). Owner: Shreya.
 *
 * Has no tables: calculate everything from the other modules' data.
 */
import { Router } from 'express'
import { requireUser } from '../../core/auth.js'
import { db } from '../../core/db.js'
import { matchToJson } from '../matching/service.js'

const HISTORY_LENGTH = 20

export const router = Router()

/** How many skills of a match are strong, weak and missing (S17). */
function countSkills({ title, strong, gaps }) {
  const count = (status) => gaps.filter((gap) => gap.status === status).length
  return { title, strong: strong.length, weak: count('weak'), missing: count('missing') }
}

/** How much of the newest roadmap is done, and what comes next (S18). */
function countProgress(items) {
  const done = items.filter(({ completed }) => completed).length
  return {
    percent: items.length ? Math.round((done / items.length) * 100) : 0,
    next: items.find(({ completed }) => !completed)?.task ?? null,
  }
}

router.get('/dashboard', requireUser, async (req, res) => {
  const userId = req.user.id
  const [resumes, rows, roadmap, interviews] = await Promise.all([
    db.resume.count({ where: { userId } }),
    db.matchResult.findMany({
      where: { job: { userId } },
      include: { job: true },
      orderBy: { id: 'desc' },
      take: HISTORY_LENGTH,
    }),
    db.roadmap.findFirst({
      where: { userId },
      include: { items: { orderBy: [{ week: 'asc' }, { id: 'asc' }] } },
      orderBy: { id: 'desc' },
    }),
    // An interview without any answers has no score.
    db.interview.findMany({
      where: { userId, status: 'completed', overallScore: { not: null } },
      include: { job: true },
      orderBy: { id: 'desc' },
      take: HISTORY_LENGTH,
    }),
  ])
  const matches = rows.map(matchToJson)
  res.json({
    resumes,
    history: matches.map(({ match_id, title, score, date }) => ({ id: match_id, title, score, date })),
    skills: matches.length ? countSkills(matches[0]) : null,
    progress: countProgress(roadmap?.items ?? []),
    interviews: interviews.map(({ id, job, overallScore }) => ({ id, title: job.title, average: overallScore })),
  })
})
