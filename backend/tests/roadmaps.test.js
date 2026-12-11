import request from 'supertest'
import { afterAll, beforeAll, beforeEach, expect, test, vi } from 'vitest'
import { startTestDatabase } from './database.js'
import { signUp } from './users.js'

// The AI is replaced, so tests use no tokens.
const generate = vi.hoisted(() => vi.fn())
vi.mock('../src/core/llm.js', async (original) => ({ ...(await original()), generate }))

const gap = (rank, skill, status = 'missing') => ({ rank, skill, status, importance: 'required', reason: 'Private reason.' })
const GAPS = [gap(2, 'Docker'), gap(1, 'SQL', 'weak')]
const task = (skill, hours, text = `Learn ${skill}`) => ({ skill, task: text, hours })
const inDays = (days) => new Date(Date.now() + days * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)

let createApp, weeksUntil, database, db, app, browser, match

async function cleanUp() {
  await db.user.deleteMany()
  await db.resource.deleteMany()
  await db.skill.deleteMany()
}

beforeAll(async () => {
  database = await startTestDatabase()
  // Set before loading the app, so it can only use the test database.
  process.env.DATABASE_URL = database.url
  ;({ createApp } = await import('../src/app.js'))
  ;({ db } = await import('../src/core/db.js'))
  ;({ weeksUntil } = await import('../src/modules/roadmaps/plan.js'))
}, 300_000)

afterAll(async () => {
  // Other test files can share this database, and cannot delete skills that still have links.
  if (db) await cleanUp()
  await db?.$disconnect()
  await database?.stop()
})

async function logIn(email) {
  const agent = request.agent(app)
  const { body } = await signUp(agent, email)
  return Object.assign(agent, { userId: body.user.id })
}

async function createMatch(userId, gaps = GAPS) {
  const resume = await db.resume.create({
    data: { userId, fileName: 'a.pdf', filePath: 'a.pdf', fileHash: String(Math.random()), confirmed: true },
  })
  const job = await db.job.create({ data: { userId, title: 'Web developer', description: 'Private text.' } })
  return db.matchResult.create({
    data: { resumeId: resume.id, jobId: job.id, score: 60, skillDetails: [], gaps },
  })
}

beforeEach(async () => {
  await cleanUp()
  generate.mockReset().mockResolvedValue({ tasks: [task('Docker', 3), task('sql', 2), task('SQL', 2.2)] })
  app = createApp()
  browser = await logIn('asha@example.com')
  match = await createMatch(browser.userId)
})

const create = (changes, agent = browser) =>
  agent.post('/api/roadmaps').send({ match_id: match.id, hours: 5, target_date: inDays(60), exclude: [], ...changes })

const plan = ({ items }) => items.map(({ week, topic, hours }) => [week, topic, hours])

test('plans the most important gaps first, within the weekly hours', async () => {
  await db.skill.create({
    data: {
      name: 'Structured Query Language',
      aliases: ['SQL'],
      category: 'databases',
      resources: { create: { title: 'SQLBolt', url: 'https://sqlbolt.com/' } },
    },
  })
  const response = await create()
  expect(response.status).toBe(201)
  expect(response.body).toMatchObject({ title: 'Web developer', note: null, hours: expect.any(Number) })
  expect(response.body.created).toBe(new Date().toISOString().slice(0, 10))
  expect(response.body.target).toMatch(/^\d{4}-\d{2}-\d{2}$/)
  // The dashboard reminds the user of this week's open tasks.
  expect((await browser.get('/api/dashboard')).body.progress).toEqual({
    percent: 0, next: 'Learn sql', week: 1, weeks: 2, due: 2, dueHours: 4,
  })
  expect(plan(response.body)).toEqual([[1, 'SQL', 2], [1, 'SQL', 2], [2, 'Docker', 3]])
  expect(response.body.items[0]).toMatchObject({ task: 'Learn sql', done: false, resource: 'https://sqlbolt.com/' })
  expect(response.body.items[2].resource).toBeNull()
  expect((await browser.get('/api/roadmaps')).body).toEqual([response.body])

  const [name, , data] = generate.mock.calls[0]
  expect(name).toBe('roadmap')
  expect(data).not.toContain('Private')
})

test('says what does not fit before the target date', async () => {
  const { body } = await create({ target_date: inDays(7) })
  expect(plan(body)).toEqual([[1, 'SQL', 2], [1, 'SQL', 2]])
  expect(body.note).toMatch('Not fully covered: Docker.')
  expect((await browser.get('/api/roadmaps')).body[0].note).toBe(body.note)
})

test('corrects what the AI gets wrong', async () => {
  generate.mockResolvedValue({
    tasks: [task('SQL', 100), task('Cooking', 2), task('Docker', 2, 'Read https://example.com'), task('Docker', 2, ' ')],
  })
  const { body } = await create()
  expect(plan(body)).toEqual([[1, 'SQL', 5], [2, 'Docker', 4]])
  expect(body.items[1].task).toBe('Build a small project that uses Docker.')

  generate.mockResolvedValue({ tasks: [] })
  expect((await create()).status).toBe(503)
  expect((await browser.get('/api/roadmaps')).body).toHaveLength(1)
})

test('leaves out skills the user already knows', async () => {
  expect(plan((await create({ exclude: ['sql'] })).body)).toEqual([[1, 'Docker', 3]])
  expect(generate.mock.calls[0][2]).not.toContain('SQL')
  const response = await create({ exclude: ['SQL', 'Docker'] })
  expect(response.status).toBe(422)
  expect(generate).toHaveBeenCalledTimes(1)
})

test('treats other spellings as the same skill', async () => {
  match = await createMatch(browser.userId, [gap(1, 'React'), gap(2, 'Node.js')])
  generate.mockResolvedValue({ tasks: [task('ReactJS', 2)] })
  const { body } = await create({ exclude: ['NodeJS'] })
  expect(body.items).toMatchObject([{ topic: 'React', task: 'Learn ReactJS' }])
})

test.each([
  [{ match_id: undefined }, 'Run a job match first.'],
  [{ hours: 0 }, 'Enter at least 1 hour per week.'],
  [{ hours: 61 }, 'Enter at most 60 hours per week.'],
  [{ hours: 2.5 }, 'Enter whole hours per week.'],
  [{ target_date: '' }, 'Choose a target date.'],
  [{ target_date: inDays(0) }, 'Choose a target date in the future.'],
  [{ target_date: inDays(500) }, 'Choose a target date within a year.'],
])('refuses %j', async (changes, detail) => {
  const response = await create(changes)
  expect(response.status).toBe(422)
  expect(response.body.detail).toBe(detail)
  expect(generate).not.toHaveBeenCalled()
})

test('ticks a task on and off', async () => {
  const { id, items } = (await create()).body
  const tick = (done) => browser.patch(`/api/roadmaps/${id}/items/${items[0].id}`).send({ done })
  const saved = async () => (await browser.get('/api/roadmaps')).body[0].items.map(({ done }) => done)
  expect((await tick(true)).body).toEqual({ ...items[0], done: true })
  expect((await tick(true)).status).toBe(200)
  expect(await saved()).toEqual([true, false, false])
  await tick(false)
  expect(await saved()).toEqual([false, false, false])
  expect((await tick('yes')).status).toBe(422)
})

test('adds new interview topics to the newest roadmap', async () => {
  const add = (body) => browser.post('/api/roadmaps/topics').send(body)
  expect((await add({ roadmap_id: null, topics: ['Git'] })).body.detail).toBe('Build a roadmap first.')
  const older = (await create()).body
  const newer = (await create()).body

  const { body } = await add({ roadmap_id: null, topics: ['Docker', 'Git', 'git', 'AWS'] })
  expect(body.id).toBe(newer.id)
  expect(plan(body).slice(2)).toEqual([[2, 'Docker', 3], [2, 'Docker', 2], [3, 'Git', 2], [3, 'AWS', 2]])
  // Adding the same topics again changes nothing.
  expect((await add({ topics: ['docker', 'Git'] })).body).toEqual(body)
  expect((await browser.get('/api/roadmaps')).body).toEqual([body, older])

  expect((await add({ roadmap_id: older.id, topics: ['Git'] })).body.id).toBe(older.id)
  expect((await add({ topics: [] })).status).toBe(422)
})

test('other users cannot use or change a match or roadmap', async () => {
  const { id, items } = (await create()).body
  const other = await logIn('other@example.com')
  expect((await create({}, other)).status).toBe(404)
  expect((await other.get('/api/roadmaps')).body).toEqual([])
  const path = `/api/roadmaps/${id}/items/${items[0].id}`
  expect((await other.patch(path).send({ done: true })).status).toBe(404)
  expect((await other.post('/api/roadmaps/topics').send({ roadmap_id: id, topics: ['Git'] })).status).toBe(404)
  // The task must also belong to the roadmap in the address.
  expect((await browser.patch(`/api/roadmaps/${id + 1}/items/${items[0].id}`).send({ done: true })).status).toBe(404)
  expect((await browser.patch(`/api/roadmaps/${id}/items/abc`).send({ done: true })).status).toBe(404)
})

test('limits how many roadmaps are planned', async () => {
  for (let i = 0; i < 10; i++) await create()
  expect((await create()).status).toBe(429)
})

test('counts whole weeks until the target date', () => {
  const now = new Date('2026-12-08T23:00:00Z')
  expect(weeksUntil('2026-12-09', now)).toBe(1)
  expect(weeksUntil('2026-12-21', now)).toBe(1)
  expect(weeksUntil('2026-12-22', now)).toBe(2)
})

// ---- Skill Quest, the learning game ----

const pair = (i) => ({ term: `Term ${i}`, meaning: `What thing number ${i} means.` })
const quiz = (i) => ({ question: `Question ${i}?`, options: [`Right ${i}`, `Wrong A${i}`, `Wrong B${i}`, `Wrong C${i}`], answer: 1, explanation: `Because ${i}.` })
const GAME = { pairs: [1, 2, 3, 4, 5, 6, 7].map(pair), questions: [1, 2, 3, 4, 5, 6, 7].map(quiz) }

test('makes a learning game about the topic of the user\'s own task, and reuses it', async () => {
  const { clearGames } = await import('../src/modules/roadmaps/game.js')
  clearGames()
  const { body: roadmap } = await create()
  const item = roadmap.items.find(({ topic }) => topic === 'SQL')
  generate.mockReset().mockResolvedValue(GAME)

  const { status, body } = await browser.post(`/api/roadmaps/${roadmap.id}/items/${item.id}/game`)
  expect(status).toBe(200)
  expect(body.topic).toBe('SQL')
  expect(body.pairs).toEqual([1, 2, 3, 4, 5, 6].map(pair))
  expect(body.questions).toHaveLength(6)
  for (const [i, q] of body.questions.entries()) {
    expect(q.question).toBe(`Question ${i + 1}?`)
    // The correct option is shuffled, and `answer` still points at it.
    expect(q.options[q.answer]).toBe(`Right ${i + 1}`)
    expect(q.explanation).toBe(`Because ${i + 1}.`)
  }
  expect(generate).toHaveBeenCalledWith('game', expect.any(String), JSON.stringify({ topic: 'SQL' }), expect.anything())

  // The same topic again: no new AI call.
  await browser.post(`/api/roadmaps/${roadmap.id}/items/${item.id}/game`)
  expect(generate).toHaveBeenCalledTimes(1)
})

test('refuses an AI reply with too few usable terms', async () => {
  const { clearGames } = await import('../src/modules/roadmaps/game.js')
  clearGames()
  const { body: roadmap } = await create()
  // The real generate() checks the reply with this format: give it a bad reply and see it refused.
  generate.mockReset().mockImplementation(async (task, instructions, data, schema) => {
    const bad = { ...GAME, pairs: [...GAME.pairs.slice(0, 5), { term: 'Loop', meaning: 'A loop repeats code.' }] }
    expect(schema.safeParse(bad).success).toBe(false)
    expect(schema.safeParse(GAME).success).toBe(true)
    return GAME
  })
  expect((await browser.post(`/api/roadmaps/${roadmap.id}/items/${roadmap.items[0].id}/game`)).status).toBe(200)
})

test('only plays games about the user\'s own tasks', async () => {
  const { body: roadmap } = await create()
  const other = await logIn('ravi@example.com')
  generate.mockReset().mockResolvedValue(GAME)
  expect((await other.post(`/api/roadmaps/${roadmap.id}/items/${roadmap.items[0].id}/game`)).status).toBe(404)
  expect((await browser.post(`/api/roadmaps/${roadmap.id}/items/999999/game`)).status).toBe(404)
  expect((await request(app).post(`/api/roadmaps/${roadmap.id}/items/${roadmap.items[0].id}/game`)).status).toBe(401)
  expect(generate).not.toHaveBeenCalled()
})
