/**
 * Dashboard (S16-S20). Owner: Shreya.
 *
 * Has no tables: calculate everything from the other modules' data.
 */
import { Router } from 'express'
import { requireSeeker } from '../../core/auth.js'
import { db } from '../../core/db.js'
import { matchToJson } from '../matching/service.js'
import { testTitle } from '../interviews/scoring.js'

const HISTORY_LENGTH = 20

export const router = Router()

// A radar chart needs 3 corners to have a shape, and more than 8 make it hard to read.
const RADAR_MIN = 3
const RADAR_SKILLS = 8

/**
 * How many skills of a match are strong, weak and missing (S17), and the most important ones for the
 * radar chart. `level` is 1 for a proven skill, 0.5 for a weak one and 0 for a missing one.
 */
function countSkills({ title, strong, gaps, details }) {
  const count = (status) => gaps.filter((gap) => gap.status === status).length
  const radar = details
    .map(({ skill, value, importance }) => ({ skill, level: value, required: importance === 'required' }))
    .sort((a, b) => b.required - a.required)
    .slice(0, RADAR_SKILLS)
  return { title, strong: strong.length, weak: count('weak'), missing: count('missing'), radar }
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
    db.interview.findMany({
      where: { userId, status: 'completed' },
      include: { job: true },
      orderBy: { id: 'desc' },
      take: HISTORY_LENGTH,
    }),
  ])
  const matches = rows.map(matchToJson)
  res.json({
    resumes,
    history: matches.map(({ match_id, title, score, date }) => ({ id: match_id, title, score, date })),
    // The newest match that the radar chart can draw, or else the newest one.
    skills: matches.length ? countSkills(matches.find(({ details }) => details.length >= RADAR_MIN) ?? matches[0]) : null,
    progress: countProgress(roadmap),
    interviews: interviews.map(({ id, job, skill, overallScore, createdAt }) => ({
      id,
      title: testTitle({ job, skill }),
      skill,
      percent: overallScore,
      date: createdAt.toISOString().slice(0, 10),
    })),
  })
})
