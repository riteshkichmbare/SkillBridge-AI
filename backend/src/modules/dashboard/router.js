/**
 * Dashboard (S16-S20). Owner: Shreya.
 *
 * Has no tables: calculate everything from the other modules' data.
 */
import { Router } from 'express'
import { requireSeeker } from '../../core/auth.js'
import { day } from '../../core/dates.js'
import { db } from '../../core/db.js'
import { matchToJson } from '../matching/service.js'
import { testTitle } from '../interviews/scoring.js'
import { bestRecentPercent, practiceMoments, readinessFrom, streakFrom } from './progress.js'

const HISTORY_LENGTH = 20

export const router = Router()

/** How many skills of a match are strong, weak and missing (S17). */
function countSkills({ title, strong, gaps }) {
  const count = (status) => gaps.filter((gap) => gap.status === status).length
  return { title, strong: strong.length, weak: count('weak'), missing: count('missing') }
}

const WEEK = 7 * 24 * 60 * 60 * 1000

/**
 * How much of the newest roadmap is done, and what comes next (S18).
 * `week` is the roadmap's week today, and `due` counts the open tasks of this week and earlier ones,
 * so the app can remind the user to keep going.
 */
function countProgress(roadmap, now = Date.now()) {
  const items = roadmap?.items ?? []
  const done = items.filter(({ completed }) => completed).length
  const weeks = Math.max(0, ...items.map(({ week }) => week))
  const week = roadmap && weeks ? Math.min(weeks, Math.floor((now - roadmap.createdAt.getTime()) / WEEK) + 1) : null
  const due = items.filter(({ completed, week: w }) => !completed && week !== null && w <= week)
  return {
    percent: items.length ? Math.round((done / items.length) * 100) : 0,
    next: items.find(({ completed }) => !completed)?.task ?? null,
    week,
    weeks,
    due: due.length,
    dueHours: due.reduce((sum, { estimatedHours }) => sum + estimatedHours, 0),
  }
}

router.get('/dashboard', requireSeeker, async (req, res) => {
  const userId = req.user.id
  const [resumes, rows, roadmap, interviews, resume, moments, best] = await Promise.all([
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
    db.interview.findMany({
      where: { userId, status: 'completed' },
      include: { job: true },
      orderBy: { id: 'desc' },
      take: HISTORY_LENGTH,
    }),
    db.resume.findFirst({ where: { userId, confirmed: true }, include: { skills: true }, orderBy: { id: 'desc' } }),
    practiceMoments(userId),
    bestRecentPercent(userId),
  ])
  const matches = rows.map(matchToJson)
  const progress = countProgress(roadmap)
  res.json({
    resumes,
    history: matches.map(({ match_id, title, score, date }) => ({ id: match_id, title, score, date })),
    skills: matches.length ? countSkills(matches[0]) : null,
    progress,
    interviews: interviews.map(({ id, job, skill, overallScore, createdAt }) => ({
      id,
      title: testTitle({ job, skill }),
      skill,
      percent: overallScore,
      date: day(createdAt),
    })),
    streak: streakFrom(moments),
    readiness: readinessFrom({
      resume,
      details: rows[0]?.skillDetails ?? null,
      best,
      roadmapPercent: roadmap?.items.length ? progress.percent : null,
    }),
  })
})
