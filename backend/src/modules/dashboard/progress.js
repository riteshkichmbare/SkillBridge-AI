/** The daily practice streak and the job readiness score of the dashboard. Plain arithmetic, no AI. */
import { indiaDay } from '../../core/dates.js'
import { db } from '../../core/db.js'

const DAY = 24 * 60 * 60 * 1000
const LOOK_BACK_DAYS = 120
const SHOWN_DAYS = 28

/** The India date `days` days before `now`, like "2026-12-17". */
const daysAgo = (now, days) => indiaDay(new Date(now.getTime() - days * DAY))

/**
 * `{ current, best, days }` from the moments the user practised. The current streak still counts if today has
 * nothing yet but yesterday has. `days` is the last 28 India dates, oldest first.
 */
export function streakFrom(moments, now = new Date()) {
  const practised = new Set(moments.filter(Boolean).map(indiaDay))
  let current = 0
  for (let i = practised.has(daysAgo(now, 0)) ? 0 : 1; practised.has(daysAgo(now, i)); i++) current++
  let best = 0
  let run = 0
  for (let i = LOOK_BACK_DAYS; i >= 0; i--) {
    run = practised.has(daysAgo(now, i)) ? run + 1 : 0
    best = Math.max(best, run)
  }
  const days = Array.from({ length: SHOWN_DAYS }, (_, i) => {
    const date = daysAgo(now, SHOWN_DAYS - 1 - i)
    return { date, practised: practised.has(date) }
  })
  return { current, best, days }
}

/** Every moment in the last 120 days when the user practised something. */
export async function practiceMoments(userId, now = new Date()) {
  const since = new Date(now.getTime() - (LOOK_BACK_DAYS + 1) * DAY)
  const [interviews, badges, items, tests, voice, matches] = await Promise.all([
    db.interview.findMany({ where: { userId, status: 'completed', createdAt: { gte: since } }, select: { createdAt: true } }),
    db.skillBadge.findMany({ where: { userId, earnedAt: { gte: since } }, select: { earnedAt: true } }),
    db.roadmapItem.findMany({ where: { roadmap: { userId }, completedAt: { gte: since } }, select: { completedAt: true } }),
    db.jobTest.findMany({ where: { userId, finishedAt: { gte: since } }, select: { finishedAt: true } }),
    db.voiceInterview.findMany({ where: { userId, createdAt: { gte: since } }, select: { createdAt: true } }),
    db.matchResult.findMany({ where: { job: { userId }, createdAt: { gte: since } }, select: { createdAt: true } }),
  ])
  return [
    ...interviews.map(({ createdAt }) => createdAt),
    ...badges.map(({ earnedAt }) => earnedAt),
    ...items.map(({ completedAt }) => completedAt),
    ...tests.map(({ finishedAt }) => finishedAt),
    ...voice.map(({ createdAt }) => createdAt),
    ...matches.map(({ createdAt }) => createdAt),
  ]
}

const share = (part, whole) => (whole ? part / whole : 0)

/**
 * How ready the user is for jobs, 0 to 100, from four parts of 25 each. `resume` is the newest confirmed resume with
 * its skills, `match` the newest match's skill details, `best` the best test percent of the last 30 days, and
 * `roadmapPercent` how much of the newest roadmap is done.
 */
export function readinessFrom({ resume, details, best, roadmapPercent }) {
  const skills = resume?.skills ?? []
  const resumeGot = resume ? 10 + 8 * Math.min(1, skills.length / 8) + 7 * share(skills.filter(({ evidence }) => evidence).length, skills.length) : 0
  const required = (details ?? []).filter(({ importance }) => importance === 'required')
  const asked = required.length ? required : (details ?? [])
  const parts = [
    {
      key: 'resume',
      label: 'Resume',
      got: resumeGot,
      tip: resume ? 'Add proof, like a project or a number, to the skills that are only listed.' : 'Upload your resume and confirm its skills.',
    },
    {
      key: 'skills',
      label: 'Skills proven',
      got: 25 * share(asked.filter(({ value }) => value === 1).length, asked.length),
      tip: details ? 'Prove the missing must-have skills of your last match, or pass their skill tests.' : 'Run a job match to see which skills a job needs.',
    },
    {
      key: 'practice',
      label: 'Practice',
      got: 25 * Math.min(1, (best ?? 0) / 100),
      tip: best === null ? 'Take a mock interview or a skill test this month.' : 'Score higher in a mock interview, skill test or voice interview.',
    },
    {
      key: 'roadmap',
      label: 'Roadmap',
      got: 25 * Math.min(1, (roadmapPercent ?? 0) / 100),
      tip: roadmapPercent === null ? 'Make a learning roadmap from a job match.' : 'Tick off the next tasks on your roadmap.',
    },
  ].map((part) => ({ ...part, got: Math.round(part.got), max: 25 }))
  return { score: parts.reduce((sum, { got }) => sum + got, 0), parts }
}

/** The best test percent of the last 30 days: mock interviews, skill tests and voice interviews. null if none. */
export async function bestRecentPercent(userId, now = new Date()) {
  const since = new Date(now.getTime() - 30 * DAY)
  const [interview, voice] = await Promise.all([
    db.interview.aggregate({ where: { userId, status: 'completed', createdAt: { gte: since } }, _max: { overallScore: true } }),
    db.voiceInterview.aggregate({ where: { userId, status: 'completed', createdAt: { gte: since } }, _max: { score: true } }),
  ])
  const scores = [interview._max.overallScore, voice._max.score].filter((score) => score !== null && score !== undefined)
  return scores.length ? Math.max(...scores) : null
}
