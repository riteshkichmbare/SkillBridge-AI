import request from 'supertest'
import { afterAll, beforeAll, beforeEach, expect, test, vi } from 'vitest'
import { startTestDatabase } from './database.js'

// The AI is replaced, so tests use no tokens.
const generate = vi.hoisted(() => vi.fn())
vi.mock('../src/core/llm.js', async (original) => ({ ...(await original()), generate }))

const gap = (skill, status, importance) => ({ rank: 1, skill, status, importance, reason: '' })
const gaps = [
  gap('SQL', 'missing', 'required'),
  gap('React', 'weak', 'required'),
  gap('Docker', 'missing', 'preferred'),
]
// No reply for Docker, so it gets the standard task.
const reply = {
  skills: [
    { skill: 'react.js', tasks: [{ task: 'Build a to-do app. See https://made-up.example/x', hours: 99 }] },
    { skill: 'SQL', tasks: [{ task: 'Learn SELECT', hours: 2 }, { task: 'Learn JOIN', hours: 3 }] },
    { skill: 'Juggling', tasks: [{ task: 'Juggle', hours: 1 }] },
  ],
}
const inDays = (days) => new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)

let createApp, database, db, app, browser, matchId

beforeAll(async () => {
  database = await startTestDatabase()
  // Set before loading the app, so it can only use the test database.
  process.env.DATABASE_URL = database.url
  ;({ createApp } = await import('../src/app.js'))
  ;({ db } = await import('../src/core/db.js'))
}, 300_000)

afterAll(async () => {
  await db?.$disconnect()
  await database?.stop()
})

async function logIn(email) {
  const agent = request.agent(app)
  await agent.post('/api/auth/signup').send({ email, password: 'correct horse' })
  return agent
}

beforeEach(async () => {
  await db.user.deleteMany()
  generate.mockReset().mockResolvedValue(reply)
  app = createApp()
  browser = await logIn('asha@example.com')
  const { id: userId } = await db.user.findFirstOrThrow()
  const resume = await db.resume.create({
    data: { userId, fileName: 'a.pdf', filePath: 'a.pdf', fileHash: 'a', confirmed: true },
  })
  const job = await db.job.create({ data: { userId, title: 'Junior Developer', description: 'x' } })
  const match = await db.matchResult.create({
    data: { resumeId: resume.id, jobId: job.id, score: 20, skillDetails: [], gaps },
  })
  matchId = match.id
})

const build = (changes, agent = browser) =>
  agent.post('/api/roadmaps').send({ match_id: matchId, hours: 6, target_date: inDays(28), ...changes })
const plan = ({ items }) => items.map(({ week, topic, task, hours }) => [week, topic, task, hours])

test('plans the gaps week by week and tracks progress', async () => {
  const { status, body } = await build()
  expect(status).toBe(201)
  expect(body).toMatchObject({ title: 'Junior Developer', note: '' })
  expect(plan(body)).toEqual([
    [1, 'SQL', 'Learn SELECT', 2],
    [1, 'SQL', 'Learn JOIN', 3],
    [2, 'React', 'Build a to-do app. See', 6],
    [3, 'Docker', 'Build a small project that uses Docker.', 4],
  ])
  expect(body.items[2].resource).toBe('https://react.dev/learn')
  expect(generate.mock.calls[0][0]).toBe('roadmap')
  expect((await browser.get('/api/roadmaps')).body).toEqual([body])
  expect((await browser.get('/api/dashboard')).body.progress).toEqual({ percent: 0, next: 'Learn SELECT' })

  const tick = (done) => browser.patch(`/api/roadmaps/${body.id}/items/${body.items[0].id}`).send({ done })
  expect((await tick(true)).status).toBe(200)
  expect((await browser.get('/api/dashboard')).body.progress).toEqual({ percent: 25, next: 'Learn JOIN' })
  await tick(false)
  expect((await browser.get('/api/roadmaps')).body).toEqual([body])
})

test('leaves out known skills and what does not fit', async () => {
  const { body } = await build({ target_date: inDays(5), exclude: ['ReactJS'] })
  expect(plan(body).map(([, topic]) => topic)).toEqual(['SQL', 'SQL'])
  expect(body.note).toMatch(/all of: Docker\.$/)
  expect(generate.mock.calls[0][2]).not.toContain('React')
})

test('refuses unusable input without asking the AI', async () => {
  const detail = async (changes) => (await build(changes)).body.detail
  expect(await detail({ target_date: inDays(0) })).toBe('Choose a target date after today.')
  expect(await detail({ target_date: inDays(400) })).toBe('Choose a target date within a year.')
  expect(await detail({ target_date: '' })).toBe('Choose a target date.')
  expect(await detail({ hours: 0 })).toBe('Enter at least 1 hour per week.')
  expect(await detail({ hours: 2.5 })).toBe('Enter your hours per week as a whole number.')
  expect(await detail({ exclude: ['SQL', 'React', 'Docker'] })).toMatch('no skill gaps left')
  expect(await detail({ match_id: matchId + 1 })).toBe('Match not found.')
  expect(generate).not.toHaveBeenCalled()
})

test('adds interview topics to the newest roadmap once', async () => {
  const add = () => browser.post('/api/roadmaps/topics').send({ roadmap_id: null, topics: ['SQL', 'SQL'] })
  expect((await add()).body.detail).toBe('Build a roadmap first.')
  await build()
  await add()
  const { body } = await add()
  expect(plan(body).slice(4)).toEqual([[3, 'SQL', 'Practise interview questions about SQL.', 2]])
})

test("other users cannot see or change someone's roadmap", async () => {
  const { id, items } = (await build()).body
  const other = await logIn('other@example.com')
  expect((await build({}, other)).status).toBe(404)
  expect((await other.get('/api/roadmaps')).body).toEqual([])
  expect((await other.patch(`/api/roadmaps/${id}/items/${items[0].id}`).send({ done: true })).status).toBe(404)
  expect((await browser.patch(`/api/roadmaps/${id}/items/abc`).send({ done: true })).status).toBe(404)
})
