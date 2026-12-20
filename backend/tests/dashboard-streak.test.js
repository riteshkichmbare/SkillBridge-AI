import request from 'supertest'
import { afterAll, beforeAll, beforeEach, expect, test } from 'vitest'
import { startTestDatabase } from './database.js'
import { signUp } from './users.js'

let createApp, database, db, streakFrom, readinessFrom, app, seeker, userId

beforeAll(async () => {
  database = await startTestDatabase()
  process.env.DATABASE_URL = database.url
  ;({ createApp } = await import('../src/app.js'))
  ;({ db } = await import('../src/core/db.js'))
  ;({ streakFrom, readinessFrom } = await import('../src/modules/dashboard/progress.js'))
}, 300_000)

afterAll(async () => {
  await db?.$disconnect()
  await database?.stop()
})

beforeEach(async () => {
  await db.user.deleteMany()
  app = createApp()
  seeker = request.agent(app)
  userId = (await signUp(seeker, 'asha@example.com')).body.user.id
})

const india = (text) => new Date(`${text}+05:30`)

test('the streak goes by India dates, and today may still be empty', () => {
  // 00:30 in India on the 20th is still the 19th in UTC.
  const now = india('2026-12-20T00:30:00')
  const moments = [india('2026-12-19T23:50:00'), india('2026-12-18T10:00:00'), india('2026-12-15T09:00:00'), india('2026-12-14T09:00:00'), india('2026-12-13T09:00:00')]
  const { current, best, days } = streakFrom(moments, now)
  expect(current).toBe(2)
  expect(best).toBe(3)
  expect(days).toHaveLength(28)
  expect(days.at(-1)).toEqual({ date: '2026-12-20', practised: false })
  expect(days.at(-2)).toEqual({ date: '2026-12-19', practised: true })

  // A moment 15 minutes after midnight in India is today, not yesterday.
  expect(streakFrom([...moments, india('2026-12-20T00:15:00')], now).current).toBe(3)
  // Two days without practice end the streak.
  expect(streakFrom([india('2026-12-18T10:00:00')], now).current).toBe(0)
  expect(streakFrom([], now)).toMatchObject({ current: 0, best: 0 })
})

test('readiness has four parts of 25, each with a tip', () => {
  const empty = readinessFrom({ resume: null, details: null, best: null, roadmapPercent: null })
  expect(empty.score).toBe(0)
  expect(empty.parts.map(({ key, max }) => [key, max])).toEqual([['resume', 25], ['skills', 25], ['practice', 25], ['roadmap', 25]])
  expect(empty.parts.every(({ tip }) => tip.length > 10)).toBe(true)

  const skills = Array.from({ length: 8 }, (_, i) => ({ evidence: i < 4 ? 'Built it' : null }))
  const details = [
    { importance: 'required', value: 1 },
    { importance: 'required', value: 0.5 },
    { importance: 'preferred', value: 1 },
  ]
  const full = readinessFrom({ resume: { skills }, details, best: 80, roadmapPercent: 50 })
  // Resume 10 + 8 + 3.5, skills 1 of 2 required, practice 80%, roadmap half.
  expect(full.parts.map(({ got }) => got)).toEqual([22, 13, 20, 13])
  expect(full.score).toBe(68)
})

test('the dashboard returns the streak and readiness from saved practice', async () => {
  const empty = (await seeker.get('/api/dashboard')).body
  expect(empty.streak).toMatchObject({ current: 0, best: 0 })
  expect(empty.readiness.score).toBe(0)

  const job = await db.job.create({ data: { userId, title: 'Web developer', description: 'A job' } })
  await db.interview.create({ data: { userId, jobId: job.id, status: 'completed', overallScore: 70 } })
  await db.interview.create({ data: { userId, jobId: job.id, status: 'in_progress', createdAt: new Date(Date.now() - 2 * 86400000) } })
  const resume = await db.resume.create({ data: { userId, fileName: 'cv.pdf', filePath: 'cv.pdf', fileHash: 'x', confirmed: true } })
  await db.matchResult.create({
    data: { resumeId: resume.id, jobId: job.id, score: 50, gaps: [], skillDetails: [{ skill: 'React', importance: 'required', weight: 2, value: 1 }, { skill: 'SQL', importance: 'required', weight: 2, value: 0 }] },
  })
  const { body } = await seeker.get('/api/dashboard')
  // The interview and the match are both today: one day. The unfinished interview does not count.
  expect(body.streak).toMatchObject({ current: 1, best: 1 })
  expect(body.streak.days.filter(({ practised }) => practised)).toHaveLength(1)
  expect(body.readiness.parts.map(({ key, got }) => [key, got])).toEqual([['resume', 10], ['skills', 13], ['practice', 18], ['roadmap', 0]])
})
