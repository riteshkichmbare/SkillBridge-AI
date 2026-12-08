import request from 'supertest'
import { afterAll, beforeAll, beforeEach, expect, test, vi } from 'vitest'
import { z } from 'zod'
import { startTestDatabase } from './database.js'

// The AI is replaced, so tests use no tokens.
const generate = vi.hoisted(() => vi.fn())
vi.mock('../src/core/llm.js', async (original) => ({ ...(await original()), generate }))

const gap = (rank, skill, status = 'missing') => ({ rank, skill, status, importance: 'required', reason: '' })
const GAPS = [gap(2, 'Docker'), gap(1, 'SQL', 'weak')]
const DETAILS = [{ skill: 'React', value: 1 }, { skill: 'SQL', value: 0.5 }, { skill: 'Docker', value: 0 }]
const questions = [1, 2, 3, 4, 5].map((number) => ({ number, question: `Question ${number}?`, sample_answer: `Sample ${number}` }))
const scores = (correctness, depth, clarity) => ({ correctness, depth, clarity, feedback: 'Add an example.' })

let createApp, pickSkills, database, db, app, browser, match

beforeAll(async () => {
  database = await startTestDatabase()
  // Set before loading the app, so it can only use the test database.
  process.env.DATABASE_URL = database.url
  ;({ createApp } = await import('../src/app.js'))
  ;({ db } = await import('../src/core/db.js'))
  ;({ pickSkills } = await import('../src/modules/interviews/questions.js'))
}, 300_000)

afterAll(async () => {
  await db?.$disconnect()
  await database?.stop()
})

async function logIn(email) {
  const agent = request.agent(app)
  const { body } = await agent.post('/api/auth/signup').send({ email, password: 'correct horse' })
  return Object.assign(agent, { userId: body.user.id })
}

async function createMatch(userId, gaps = GAPS, skillDetails = DETAILS) {
  const resume = await db.resume.create({
    data: { userId, fileName: 'a.pdf', filePath: 'a.pdf', fileHash: String(Math.random()), confirmed: true },
  })
  const job = await db.job.create({ data: { userId, title: 'Web developer', description: 'Private text.' } })
  return db.matchResult.create({ data: { resumeId: resume.id, jobId: job.id, score: 60, skillDetails, gaps } })
}

beforeEach(async () => {
  await db.user.deleteMany()
  generate.mockReset().mockResolvedValue({ questions })
  app = createApp()
  browser = await logIn('asha@example.com')
  match = await createMatch(browser.userId)
})

const start = (agent = browser, match_id = match.id) => agent.post('/api/interviews').send({ match_id })
const answer = (id, question_id, text, agent = browser) =>
  agent.post(`/api/interviews/${id}/answers`).send({ question_id, text })

test('asks mostly about the gaps, and can be continued after a refresh', async () => {
  const response = await start()
  expect(response.status).toBe(201)
  const { body } = response
  expect(body).toMatchObject({ title: 'Web developer', status: 'in_progress' })
  expect(body.questions.map(({ skill, text }) => [skill, text])).toEqual([
    ['SQL', 'Question 1?'],
    ['Docker', 'Question 2?'],
    ['React', 'Question 3?'],
    ['SQL', 'Question 4?'],
    ['Docker', 'Question 5?'],
  ])
  // The sample answers must not be visible before the report.
  expect(JSON.stringify(body)).not.toContain('Sample')
  expect((await browser.get(`/api/interviews/${body.id}`)).body).toEqual(body)

  const [task, , data] = generate.mock.calls[0]
  expect(task).toBe('interview')
  expect(data).not.toContain('Private')
})

test('picks the biggest gaps and one strong skill', () => {
  const names = (gaps, strong) => pickSkills(gaps, strong).map(({ skill }) => skill)
  const many = [6, 5, 4, 3, 2, 1].map((rank) => gap(rank, `Gap ${rank}`))
  expect(names(many, ['A', 'B'])).toEqual(['Gap 1', 'Gap 2', 'Gap 3', 'Gap 4', 'A'])
  expect(names(many, [])).toEqual(['Gap 1', 'Gap 2', 'Gap 3', 'Gap 4', 'Gap 5'])
  expect(names([], ['A', 'B'])).toEqual(['A', 'B', 'A', 'B', 'A'])
  expect(names([], [])).toEqual([])
})

test('only accepts complete questions and scores from 1 to 5', async () => {
  const { body } = await start()
  const Questions = generate.mock.calls[0][3]
  expect(Questions.safeParse({ questions }).success).toBe(true)
  expect(Questions.safeParse({ questions: questions.slice(1) }).success).toBe(false)
  expect(Questions.safeParse({ questions: [{ ...questions[0], question: ' ' }, ...questions.slice(1)] }).success).toBe(false)

  generate.mockResolvedValue(scores(3, 3, 3))
  await answer(body.id, body.questions[0].id, 'An answer')
  const Scores = generate.mock.calls[1][3]
  expect(Scores.safeParse(scores(1, 5, 3)).success).toBe(true)
  for (const wrong of [0, 6, 2.5]) expect(Scores.safeParse(scores(wrong, 3, 3)).success).toBe(false)
  // Some models refuse number and list limits in the format.
  for (const schema of [Questions, Scores]) {
    expect(JSON.stringify(z.toJSONSchema(schema))).not.toMatch(/minimum|maximum|minItems|maxItems/)
  }
})

test('scores an answer once, without contact details', async () => {
  const { id, questions: asked } = (await start()).body
  generate.mockResolvedValue(scores(4, 3, 5))
  const first = await answer(id, asked[0].id, 'I join tables. Mail asha@example.com or +91 98765 43210')
  expect(first.body).toEqual({ correctness: 4, depth: 3, clarity: 5, reason: 'Add an example.' })
  const data = generate.mock.calls[1][2]
  expect(data).toContain('I join tables.')
  for (const detail of ['asha@', '98765']) expect(data).not.toContain(detail)

  generate.mockResolvedValue(scores(5, 5, 5))
  expect((await answer(id, asked[0].id, 'Another try')).body).toEqual(first.body)
  expect(generate).toHaveBeenCalledTimes(2)
})

test('an empty answer is not scored, and can still be answered', async () => {
  const { id, questions: asked } = (await start()).body
  expect((await answer(id, asked[0].id, '  ')).body).toEqual({ notAnswered: true })
  expect(generate).toHaveBeenCalledTimes(1)
  generate.mockResolvedValue(scores(2, 2, 2))
  expect((await answer(id, asked[0].id, 'Now I know')).body.correctness).toBe(2)
})

test('reports strengths, weak topics and better answers', async () => {
  const { id, questions: asked } = (await start()).body
  // SQL: 5 and 4. Docker: 5 and not answered. React: 2.
  const given = [scores(5, 5, 5), scores(5, 5, 5), scores(2, 2, 2), scores(4, 4, 4)]
  for (const [i, reply] of given.entries()) {
    generate.mockResolvedValue(reply)
    await answer(id, asked[i].id, `Answer ${i + 1}`)
  }
  const { body } = await browser.get(`/api/interviews/${id}/report`)
  expect(body).toMatchObject({ average: 4, strengths: ['SQL'], weak: ['Docker', 'React'] })
  expect(body.items[0]).toEqual({
    skill: 'SQL', question: 'Question 1?', answer: 'Answer 1', avg: 5, notAnswered: false,
    reason: 'Add an example.', sample: 'Sample 1',
  })
  expect(body.items[4]).toMatchObject({ avg: 0, notAnswered: true, reason: 'No answer was given.', sample: 'Sample 5' })

  expect(await db.interview.findUnique({ where: { id } })).toMatchObject({ status: 'completed', overallScore: 4 })
  expect((await browser.get('/api/dashboard')).body.interviews).toEqual([{ id, title: 'Web developer', average: 4 }])
  expect((await answer(id, asked[4].id, 'Too late')).status).toBe(409)
  expect((await browser.get(`/api/interviews/${id}/report`)).body).toEqual(body)
})

test('a report without any answers has no score', async () => {
  const { id } = (await start()).body
  const { body } = await browser.get(`/api/interviews/${id}/report`)
  expect(body).toMatchObject({ average: 0, strengths: [], weak: ['SQL', 'Docker', 'React'] })
  expect((await db.interview.findUnique({ where: { id } })).overallScore).toBeNull()
  expect((await browser.get('/api/dashboard')).body.interviews).toEqual([])
})

test('saves nothing when the AI is not available', async () => {
  const { LLMError } = await import('../src/core/llm.js')
  const { id, questions: asked } = (await start()).body
  generate.mockRejectedValue(new LLMError('The AI is busy.'))
  expect((await start()).status).toBe(503)
  expect(await db.interview.count()).toBe(1)
  expect((await answer(id, asked[0].id, 'An answer')).body.detail).toBe('The AI is busy.')
  generate.mockResolvedValue(scores(3, 3, 3))
  expect((await answer(id, asked[0].id, 'An answer')).body.correctness).toBe(3)
})

test('refuses bad requests without asking the AI', async () => {
  const { id, questions: asked } = (await start()).body
  const empty = await createMatch(browser.userId, [], [])
  expect((await start(browser, empty.id)).status).toBe(422)
  expect((await browser.post('/api/interviews')).body.detail).toBe('Run a job match first.')
  expect((await answer(id, asked[0].id, 'x'.repeat(5001))).status).toBe(422)
  expect((await answer(id, asked[0].id, undefined)).status).toBe(422)
  expect((await answer(id, 999_999, 'An answer')).status).toBe(404)
  expect((await browser.get('/api/interviews/abc')).status).toBe(404)
  expect(generate).toHaveBeenCalledTimes(1)
})

test('other users cannot use the match or the interview', async () => {
  const { id, questions: asked } = (await start()).body
  const other = await logIn('other@example.com')
  expect((await start(other)).status).toBe(404)
  expect((await other.get(`/api/interviews/${id}`)).status).toBe(404)
  expect((await other.get(`/api/interviews/${id}/report`)).status).toBe(404)
  expect((await answer(id, asked[0].id, 'An answer', other)).status).toBe(404)
  expect((await db.interview.findUnique({ where: { id } })).status).toBe('in_progress')
})

test('limits how many interviews are started', async () => {
  for (let i = 0; i < 10; i++) await start()
  expect((await start()).status).toBe(429)
})
