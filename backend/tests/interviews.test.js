import request from 'supertest'
import { afterAll, beforeAll, beforeEach, expect, test, vi } from 'vitest'
import { z } from 'zod'
import { startTestDatabase } from './database.js'
import { signUp } from './users.js'

// The AI is replaced, so tests use no tokens.
const generate = vi.hoisted(() => vi.fn())
vi.mock('../src/core/llm.js', async (original) => ({ ...(await original()), generate }))

const gap = (rank, skill, status = 'missing') => ({ rank, skill, status, importance: 'required', reason: '' })
const GAPS = [gap(2, 'Docker'), gap(1, 'SQL', 'weak')]
const DETAILS = [{ skill: 'React', value: 1 }, { skill: 'SQL', value: 0.5 }, { skill: 'Docker', value: 0 }]
const NUMBERS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]
// The correct option is always the first one the AI gives, so it is "Right N" before shuffling.
const question = (number) => ({
  number,
  question: `Question ${number}?`,
  options: [`Right ${number}`, 'Wrong a', 'Wrong b', 'Wrong c'],
  answer: 1,
  explanation: `Because ${number}`,
})
const questions = NUMBERS.map(question)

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
  const { body } = await signUp(agent, email)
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
const answer = (id, question_id, choice, agent = browser) =>
  agent.post(`/api/interviews/${id}/answers`).send({ question_id, choice })
const right = ({ options }) => options.findIndex((option) => option.startsWith('Right'))
const wrong = (asked) => (right(asked) + 1) % 4

test('asks mostly about the gaps, hides the answers and can be continued after a refresh', async () => {
  const response = await start()
  expect(response.status).toBe(201)
  const { body } = response
  expect(body).toMatchObject({ title: 'Web developer', status: 'in_progress' })
  expect(body.questions.map(({ skill }) => skill)).toEqual([
    'SQL', 'Docker', 'React', 'SQL', 'Docker', 'React', 'SQL', 'Docker', 'React', 'SQL',
  ])
  expect(body.questions[0]).toMatchObject({ text: 'Question 1?', chosen: null })
  expect(body.questions[0].options.toSorted()).toEqual(['Right 1', 'Wrong a', 'Wrong b', 'Wrong c'])
  // Nothing tells which option is right before the end.
  expect(JSON.stringify(body)).not.toMatch(/correct|Because/i)

  await answer(body.id, body.questions[0].id, 2)
  const again = (await browser.get(`/api/interviews/${body.id}`)).body
  expect(again.questions[0].chosen).toBe(2)
  expect(again.questions.map(({ options }) => options)).toEqual(body.questions.map(({ options }) => options))

  const [task, , data] = generate.mock.calls[0]
  expect(task).toBe('interview')
  expect(data).not.toContain('Private')
})

test('shuffles the options, so the correct one is not always first', async () => {
  const places = new Set()
  // Three tests: the daily free limit. That is 30 questions.
  for (let i = 0; i < 3; i++) {
    for (const asked of (await start()).body.questions) places.add(right(asked))
  }
  expect(places.size).toBeGreaterThan(1)
})

test('picks the biggest gaps and one strong skill', () => {
  const names = (gaps, strong) => pickSkills(gaps, strong).map(({ skill }) => skill).slice(0, 5)
  const many = [6, 5, 4, 3, 2, 1].map((rank) => gap(rank, `Gap ${rank}`))
  expect(names(many, ['A', 'B'])).toEqual(['Gap 1', 'Gap 2', 'Gap 3', 'Gap 4', 'A'])
  expect(names(many, [])).toEqual(['Gap 1', 'Gap 2', 'Gap 3', 'Gap 4', 'Gap 5'])
  expect(names([], ['A', 'B'])).toEqual(['A', 'B', 'A', 'B', 'A'])
  expect(pickSkills(many, ['A'])).toHaveLength(10)
  expect(names([], [])).toEqual([])
})

test('only accepts complete questions with 4 different options and one answer', async () => {
  await start()
  const Questions = generate.mock.calls[0][3]
  const withFirst = (change) => ({ questions: [{ ...questions[0], ...change }, ...questions.slice(1)] })
  expect(Questions.safeParse({ questions }).success).toBe(true)
  expect(Questions.safeParse({ questions: questions.slice(1) }).success).toBe(false)
  const wrong = [
    { question: ' ' },
    { explanation: '' },
    { options: ['A', 'B', 'C'] },
    { options: ['A', 'B', 'C', 'D', 'E'] },
    { options: ['A', 'B', 'C', ' '] },
    { options: ['A', 'B', 'C', 'a'] },
    { answer: 0 },
    { answer: 5 },
    { answer: 1.5 },
  ]
  for (const change of wrong) expect([change, Questions.safeParse(withFirst(change)).success]).toEqual([change, false])
  // Some models refuse number and list limits in the format.
  expect(JSON.stringify(z.toJSONSchema(Questions))).not.toMatch(/minimum|maximum|minItems|maxItems/)
})

test('scores the test at the end and lists it in the results', async () => {
  const { id, questions: asked } = (await start()).body
  // SQL: 3 of 4 right, with question 10 not answered. Docker: 0 of 3. React: 3 of 3.
  const choices = asked.slice(0, 9).map((q, i) => ([1, 4, 7].includes(i) ? wrong(q) : right(q)))
  for (const [i, choice] of choices.entries()) {
    expect((await answer(id, asked[i].id, choice)).body).toEqual({ id: asked[i].id, chosen: choice })
  }
  // Changing an answer before the end is allowed.
  await answer(id, asked[0].id, wrong(asked[0]))
  await answer(id, asked[0].id, right(asked[0]))

  const { body } = await browser.get(`/api/interviews/${id}/report`)
  expect(body).toMatchObject({ id, title: 'Web developer', correct: 6, total: 10, percent: 60, strengths: ['SQL', 'React'], weak: ['Docker'] })
  expect(body.date).toMatch(/^\d{4}-\d{2}-\d{2}$/)
  expect(body.items[0]).toEqual({
    skill: 'SQL', question: 'Question 1?', options: asked[0].options, chosen: right(asked[0]),
    correct: right(asked[0]), isCorrect: true, explanation: 'Because 1',
  })
  expect(body.items[1]).toMatchObject({ chosen: wrong(asked[1]), correct: right(asked[1]), isCorrect: false })
  expect(body.items[9]).toMatchObject({ chosen: null, isCorrect: false })

  expect(await db.interview.findUnique({ where: { id } })).toMatchObject({ status: 'completed', overallScore: 60 })
  expect((await browser.get('/api/dashboard')).body.interviews).toEqual([{ id, title: 'Web developer', skill: null, percent: 60, date: body.date }])
  expect((await answer(id, asked[9].id, 0)).status).toBe(409)
  expect((await browser.get(`/api/interviews/${id}/report`)).body).toEqual(body)
  expect(generate).toHaveBeenCalledTimes(1)

  // The bell says the result is ready, once, however often the report is opened.
  const { items } = (await browser.get('/api/notifications')).body
  expect(items).toMatchObject([{ kind: 'result', title: 'Your test result is ready', body: expect.stringContaining('60%'), link: 'results', read: false }])
})

test('practises only the weak skills of a finished test again', async () => {
  const { id, questions: asked } = (await start()).body
  const retry = () => browser.post(`/api/interviews/${id}/retry`)
  expect((await retry()).body.detail).toBe('Finish this test first.')
  // Docker wrong every time, everything else right.
  for (const q of asked) await answer(id, q.id, q.skill === 'Docker' ? wrong(q) : right(q))
  await browser.get(`/api/interviews/${id}/report`)

  const response = await retry()
  expect(response.status).toBe(201)
  expect(response.body).toMatchObject({ title: 'Web developer', status: 'in_progress' })
  expect(new Set(response.body.questions.map(({ skill }) => skill))).toEqual(new Set(['Docker']))
  expect(response.body.questions).toHaveLength(10)
  const other = await logIn('ben@example.com')
  expect((await other.post(`/api/interviews/${id}/retry`)).status).toBe(404)
  expect(generate).toHaveBeenCalledTimes(2)
})

test('has nothing to practise again when every skill was right', async () => {
  const { id, questions: asked } = (await start()).body
  for (const q of asked) await answer(id, q.id, right(q))
  await browser.get(`/api/interviews/${id}/report`)
  const response = await browser.post(`/api/interviews/${id}/retry`)
  expect(response.status).toBe(422)
  expect(response.body.detail).toBe('You got every skill right. There is nothing to practise again.')
  expect(generate).toHaveBeenCalledTimes(1)
})

test('lists only finished tests, newest first', async () => {
  const first = (await start()).body
  await browser.get(`/api/interviews/${first.id}/report`)
  const second = (await start()).body
  await answer(second.id, second.questions[0].id, right(second.questions[0]))
  await browser.get(`/api/interviews/${second.id}/report`)
  await start()

  const { body } = await browser.get('/api/interviews')
  expect(body.map(({ id, title, correct, total, percent }) => ({ id, title, correct, total, percent }))).toEqual([
    { id: second.id, title: 'Web developer', correct: 1, total: 10, percent: 10 },
    { id: first.id, title: 'Web developer', correct: 0, total: 10, percent: 0 },
  ])
  expect(JSON.stringify(body)).not.toContain('Right')
})

test('saves nothing when the AI is not available', async () => {
  const { LLMError } = await import('../src/core/llm.js')
  generate.mockRejectedValue(new LLMError('The AI is busy.'))
  const response = await start()
  expect(response.status).toBe(503)
  expect(response.body.detail).toBe('The AI is busy.')
  expect(await db.interview.count()).toBe(0)
})

test('refuses bad requests without asking the AI', async () => {
  const { id, questions: asked } = (await start()).body
  const empty = await createMatch(browser.userId, [], [])
  expect((await start(browser, empty.id)).status).toBe(422)
  expect((await browser.post('/api/interviews')).body.detail).toBe('Run a job match first.')
  for (const choice of [-1, 4, 1.5, '1', undefined]) {
    expect([choice, (await answer(id, asked[0].id, choice)).body.detail]).toEqual([choice, 'Choose an option.'])
  }
  expect((await answer(id, 999_999, 0)).status).toBe(404)
  expect((await browser.get('/api/interviews/abc')).status).toBe(404)
  expect(generate).toHaveBeenCalledTimes(1)
})

test('other users cannot use the match, the interview or its results', async () => {
  const { id, questions: asked } = (await start()).body
  await answer(id, asked[0].id, 1)
  const other = await logIn('other@example.com')
  expect((await start(other)).status).toBe(404)
  expect((await other.get(`/api/interviews/${id}`)).status).toBe(404)
  expect((await answer(id, asked[0].id, 2, other)).status).toBe(404)
  expect((await other.get(`/api/interviews/${id}/report`)).status).toBe(404)
  await browser.get(`/api/interviews/${id}/report`)
  expect((await other.get('/api/interviews')).body).toEqual([])
  expect((await db.interviewAnswer.findUnique({ where: { id: asked[0].id } })).chosenOption).toBe(1)
})

test('limits how many interviews are started', async () => {
  for (let i = 0; i < 10; i++) await start()
  expect((await start()).status).toBe(429)
})
