import request from 'supertest'
import { afterAll, beforeAll, beforeEach, expect, test, vi } from 'vitest'
import { findByRules, judge, keepReal } from '../src/modules/safety/signs.js'
import { startTestDatabase } from './database.js'
import { signUp } from './users.js'

// The AI is replaced, so tests use no tokens.
const generate = vi.hoisted(() => vi.fn())
vi.mock('../src/core/llm.js', async (original) => ({ ...(await original()), generate }))

const signsIn = (text) => [...new Set(findByRules(text).map(({ sign }) => sign))].sort()

test.each([
  ['Pay a refundable security deposit of Rs. 1500 before joining.', ['money']],
  ['Registration fee Rs 500 is not refundable.', ['money']],
  ['Candidates need to pay ₹999 for the ID card.', ['money']],
  ['Share the OTP you receive to confirm your seat.', ['secrets']],
  ['Earn ₹50 per like. Work from your phone.', ['tasks']],
  ['No interview, direct joining!', ['nointerview']],
  ['Send your Aadhaar and PAN card to HR.', ['documents']],
  ['Write to infosys.hr.jobs@gmail.com', ['email']],
  ['Contact HR on WhatsApp 98765 43210', ['chat']],
  ['Join t.me/fastjobs today', ['chat']],
  ['Apply here: https://bit.ly/3xYz', ['link']],
  ['Only 5 seats left, confirm now.', ['hurry']],
])('the rules find the sign in "%s"', (text, signs) => expect(signsIn(text)).toEqual(signs))

test.each([
  'We never charge any fee at any stage of hiring.',
  'Acme does not ask candidates for money or deposits.',
  'There is no registration fee.',
  'Please do not share your OTP or bank password with anyone.',
  'We pay ₹25,000 per month. Immediate joiners preferred.',
  'You will build an OTP login and connect our WhatsApp Business API.',
  'Selection: an online test, then two interviews. Write to careers@acme.in',
  'You will review code and rate limits, and manage our YouTube channel.',
])('the rules find nothing in "%s"', (text) => expect(signsIn(text)).toEqual([]))

test('keeps only what the AI can quote from the text', () => {
  const text = 'Paise bhejo tabhi  joining milegi. We never take money.'
  expect(
    keepReal(
      [
        { sign: 'money', quote: 'paise bhejo tabhi joining milegi' },
        { sign: 'income', quote: 'Earn one lakh a day' },
        { sign: 'money', quote: 'We never take money' },
        { sign: 'hurry', quote: '' },
      ],
      text,
    ),
  ).toEqual([{ sign: 'money', quote: 'paise bhejo tabhi joining milegi' }])
})

test('one strong sign or three others make a high risk', () => {
  const found = (...signs) => signs.map((sign) => ({ sign, quote: `the ${sign} part` }))
  expect(judge([])).toEqual({ risk: 'none', signs: [] })
  expect(judge(found('email', 'chat')).risk).toBe('some')
  expect(judge(found('email', 'chat', 'hurry')).risk).toBe('high')
  const { risk, signs } = judge([...found('email', 'money'), { sign: 'money', quote: 'money part' }])
  expect(risk).toBe('high')
  // Strong ones first, and the same words are not shown twice.
  expect(signs.map(({ sign, quotes }) => [sign, quotes])).toEqual([['money', ['the money part']], ['email', ['the email part']]])
})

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
  generate.mockReset().mockResolvedValue({ signs: [] })
})

const check = (text, agent = browser) => agent.post('/api/job-check').send({ text })
const SCAM = 'Ghar baithe kaam. Paise bhejo tabhi joining milegi. Likho hr.jobs@gmail.com ya 9876543210 par.'

test('joins what the rules and the AI find, and hides contact details from the AI', async () => {
  generate.mockResolvedValue({ signs: [{ sign: 'money', quote: 'Paise bhejo tabhi joining milegi' }, { sign: 'hurry', quote: 'made up' }] })
  const { status, body } = await check(SCAM)
  expect(status).toBe(200)
  expect(body.risk).toBe('high')
  expect(body.used_ai).toBe(true)
  expect(body.signs.map(({ sign }) => sign)).toEqual(['money', 'email'])
  const [task, instructions, data] = generate.mock.calls[0]
  expect(task).toBe('safety')
  expect(instructions).not.toContain('Ghar baithe')
  expect(data).not.toMatch(/gmail|9876543210/)
})

test('still checks with the rules when the AI is busy, and says so', async () => {
  const { LLMError } = await import('../src/core/llm.js')
  generate.mockRejectedValue(new LLMError('busy'))
  const { status, body } = await check(SCAM)
  expect(status).toBe(200)
  expect(body).toMatchObject({ risk: 'some', used_ai: false })
})

test('is only for job seekers, and needs a real text', async () => {
  expect((await check(SCAM, request(app))).status).toBe(401)
  const recruiter = request.agent(app)
  await signUp(recruiter, 'hr@acme.example', 'correct horse', 'recruiter')
  expect((await check(SCAM, recruiter)).status).toBe(403)
  for (const text of [undefined, 'too short', 'a'.repeat(15_001)]) expect((await check(text)).status).toBe(422)
  expect(generate).not.toHaveBeenCalled()
})
