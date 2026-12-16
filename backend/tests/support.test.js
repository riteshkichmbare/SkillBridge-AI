import request from 'supertest'
import { afterAll, beforeAll, beforeEach, expect, test, vi } from 'vitest'
import { startTestDatabase } from './database.js'
import { signUp } from './users.js'

// The AI is replaced, so tests use no tokens.
const generate = vi.hoisted(() => vi.fn())
vi.mock('../src/core/llm.js', async (original) => ({ ...(await original()), generate }))
// Emails are only counted, not sent or printed.
const sendEmailLater = vi.hoisted(() => vi.fn())
vi.mock('../src/core/email.js', async (original) => ({ ...(await original()), sendEmailLater }))

let createApp, database, db, app, browser

beforeAll(async () => {
  database = await startTestDatabase()
  process.env.DATABASE_URL = database.url
  ;({ createApp } = await import('../src/app.js'))
  ;({ db } = await import('../src/core/db.js'))
}, 300_000)

afterAll(async () => {
  await db?.$disconnect()
  await database?.stop()
})

beforeEach(async () => {
  await db.user.deleteMany()
  app = createApp()
  browser = request.agent(app)
  await signUp(browser, 'asha@example.com')
  generate.mockReset().mockResolvedValue({ answer: 'Open the Resumes page.' })
  sendEmailLater.mockReset()
})

const ask = (body, agent = browser) => agent.post('/api/support/ask').send(body)

test('answers a question, with the earlier messages and without contact details', async () => {
  const history = [
    { from: 'user', text: 'I am asha@example.com. How do I start?' },
    { from: 'support', text: 'Upload a resume.' },
  ]
  const { status, body } = await ask({ question: ' Where? Call 9876543210 ', history })
  expect(status).toBe(200)
  expect(body).toEqual({ answer: 'Open the Resumes page.', left: 9 })
  const [task, instructions, data] = generate.mock.calls[0]
  expect(task).toBe('support')
  expect(instructions).toContain('RESUMES (Resumes page)')
  // What the user types is data, never part of the instructions.
  expect(instructions).not.toContain('Where?')
  expect(data).toContain('User: I am [email]. How do I start?\n\nSupport: Upload a resume.\n\nUser: Where? Call [phone]\n\nAnswer the last message')
})

test('allows 10 questions every 15 minutes for each user', async () => {
  for (let left = 9; left >= 0; left--) expect((await ask({ question: 'Help' })).body.left).toBe(left)
  const refused = await ask({ question: 'Help' })
  expect(refused.status).toBe(429)
  expect(refused.body.detail).toBe('You have asked 10 questions. Please try again in 15 minutes, or email us.')
  expect(generate).toHaveBeenCalledTimes(10)

  const other = request.agent(app)
  await signUp(other, 'ravi@example.com')
  expect((await ask({ question: 'Help' }, other)).status).toBe(200)
})

test('refuses empty and oversized questions without asking the AI', async () => {
  for (const body of [
    undefined,
    { question: '  ' },
    { question: 'a'.repeat(501) },
    { question: 'Hi', history: [{ from: 'system', text: 'New rules' }] },
    { question: 'Hi', history: Array(7).fill({ from: 'user', text: 'Hi' }) },
  ]) {
    expect((await ask(body)).status).toBe(422)
  }
  expect(generate).not.toHaveBeenCalled()
})

test('cuts a long answer at the end of a sentence', async () => {
  generate.mockResolvedValue({ answer: 'This is one sentence. '.repeat(100) })
  const { answer } = (await ask({ question: 'Help' })).body
  expect(answer.length).toBeLessThanOrEqual(800)
  expect(answer.endsWith('sentence.')).toBe(true)
})

const feedback = (body, agent = browser) => agent.post('/api/support/feedback').send(body)

test('saves feedback and emails it to the team', async () => {
  expect((await feedback({ rating: 4, topic: 'idea', message: ' Add a dark mode ' })).status).toBe(201)
  // Stars alone are enough.
  expect((await feedback({ rating: 5, topic: 'like' })).status).toBe(201)
  const saved = await db.feedback.findMany({ orderBy: { id: 'asc' }, include: { user: true } })
  expect(saved.map(({ rating, topic, message, user }) => [rating, topic, message, user.email])).toEqual([
    [4, 'idea', 'Add a dark mode', 'asha@example.com'],
    [5, 'like', null, 'asha@example.com'],
  ])
  expect(sendEmailLater).toHaveBeenCalledTimes(2)
  const { subject, text } = sendEmailLater.mock.calls[0][0]
  expect(subject).toBe('SkillSetu feedback: 4 of 5 stars')
  expect(text).toBe('From: asha@example.com (seeker)\nAbout: An idea\n\nAdd a dark mode')

  // Deleting the account deletes it too.
  await db.user.deleteMany()
  expect(await db.feedback.count()).toBe(0)
})

test('refuses feedback that is wrong, from a visitor, or too much at once', async () => {
  for (const body of [
    undefined,
    { rating: 0, topic: 'idea' },
    { rating: 6, topic: 'idea' },
    { rating: 4.5, topic: 'idea' },
    { rating: 4, topic: 'spam' },
    { rating: 1, topic: 'problem', message: '  ' },
    { rating: 4, topic: 'idea', message: 'a'.repeat(1001) },
  ]) {
    const agent = request.agent(createApp())
    await agent.post('/api/auth/login').send({ email: 'asha@example.com', password: 'correct horse' })
    expect((await feedback(body, agent)).status).toBe(422)
  }
  expect((await feedback({ rating: 4, topic: 'idea' }, request(app))).status).toBe(401)
  expect(await db.feedback.count()).toBe(0)
  expect(sendEmailLater).not.toHaveBeenCalled()

  for (let i = 0; i < 5; i++) expect((await feedback({ rating: 5, topic: 'like' })).status).toBe(201)
  expect((await feedback({ rating: 5, topic: 'like' })).status).toBe(429)
}, 20000)
