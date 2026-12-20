/** The rules that stop fake jobs, fake companies and fake claims. */
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import request from 'supertest'
import { afterAll, beforeAll, beforeEach, expect, test, vi } from 'vitest'
import { startTestDatabase } from './database.js'
import { signUp } from './users.js'

const reply = vi.hoisted(() => vi.fn())
vi.mock('../src/core/llm.js', async (original) => ({
  ...(await original()),
  generate: vi.fn(async (task, instructions, data, schema) => schema.parse(reply(data))),
}))

const DAY = 24 * 60 * 60 * 1000
const date = (days) => new Date(Date.now() + days * DAY).toISOString().slice(0, 10)

let createApp, database, db, app, uploads, recruiter, seeker

beforeAll(async () => {
  database = await startTestDatabase()
  uploads = await mkdtemp(join(tmpdir(), 'trust-'))
  process.env.DATABASE_URL = database.url
  process.env.UPLOAD_DIR = uploads
  ;({ createApp } = await import('../src/app.js'))
  ;({ db } = await import('../src/core/db.js'))
}, 300_000)

afterAll(async () => {
  await db?.$disconnect()
  await database?.stop()
  await rm(uploads, { recursive: true, force: true })
})

async function logIn(email, type) {
  const agent = request.agent(app)
  const { body } = await signUp(agent, email, undefined, type)
  return Object.assign(agent, { userId: body.user.id })
}

beforeEach(async () => {
  await db.user.deleteMany()
  reply.mockReset()
  app = createApp()
  recruiter = await logIn('hr@acme.example', 'recruiter')
  seeker = await logIn('asha@example.com', 'seeker')
})

const COMPANY = {
  contact_name: 'Ravi Shah', contact_title: 'HR manager', contact_email: 'ravi@acme.example.com', contact_phone: null,
  name: 'Acme Software', website: 'acme.example.com', industry: 'Software', size: '11-50', city: 'Ahmedabad',
  about: 'We build billing software for small shops in Gujarat.',
}
const POST = {
  title: 'Junior web developer', type: 'job', workplace: 'office', city: 'Ahmedabad', pay_min: 20000, pay_max: 30000, pay_period: 'month',
  description: 'You will build screens for our billing software with React, and store its data in a MySQL database with the team.',
  openings: 2, last_date: date(30), education: null, experience: 'fresher',
  skills: [{ name: 'React', importance: 'required' }, { name: 'SQL', importance: 'required' }],
}

const addCompany = (body = {}) => recruiter.put('/api/company').send({ ...COMPANY, ...body })
const post = (body = {}) => recruiter.post('/api/postings').send({ ...POST, ...body })
const detail = async (call) => (await call).body.detail

/** Runs `call`, and returns its reply and what it printed as emails. */
async function withEmails(call) {
  const log = vi.spyOn(console, 'log').mockImplementation(() => {})
  try {
    const response = await call()
    await new Promise((resolve) => setTimeout(resolve, 50))
    return { response, emails: log.mock.calls.flat().join('\n') }
  } finally {
    log.mockRestore()
  }
}

async function addResume(agent = seeker) {
  await writeFile(join(uploads, `${agent.userId}.pdf`), '%PDF-1.4 sample')
  const resume = await db.resume.create({
    data: { userId: agent.userId, fileName: 'cv.pdf', filePath: `${agent.userId}.pdf`, fileHash: String(agent.userId), confirmed: true, parsedContent: {} },
  })
  const skill = await db.skill.upsert({ where: { name: 'React' }, create: { name: 'React', category: 'frameworks' }, update: {} })
  await db.resumeSkill.create({ data: { resumeId: resume.id, skillId: skill.id, evidence: 'Quiz app in React' } })
  return resume.id
}

const apply = (postId, resumeId, body = {}) =>
  seeker.post(`/api/openings/${postId}/apply`).send({ resume_id: resumeId, name: 'Asha Verma', agree: true, ...body })

test('a job post or company page with a clear sign of a scam is refused', async () => {
  expect(await detail(addCompany({ about: 'We are a staffing company. Message us on WhatsApp to apply for any job.' }))).toMatch(
    'sign of a job scam. It wants you to use WhatsApp or Telegram',
  )
  await addCompany()
  const fee = 'You will build screens for our billing software with React. Selected candidates must deposit Rs 2000 as a refundable amount before joining.'
  expect(await detail(post({ description: fee }))).toMatch(/money/)
  const tasks = 'Work from home and earn 500 rupees per like on YouTube videos. No experience needed, just a phone and two hours every day.'
  expect(await detail(post({ description: tasks }))).toMatch('It pays for easy online tasks')
  const form = 'You will build screens for our billing software with React. Fill in the form at forms.gle/abc123 to be considered.'
  expect(await detail(post({ description: form }))).toMatch('It has a short link or an online form')
  // An honest warning is not a sign.
  const honest = `${POST.description} We never charge any fee at any step.`
  expect((await post({ description: honest })).status).toBe(201)
})

test('a company that is not verified can have 3 open jobs, and no job twice', async () => {
  await addCompany()
  for (const title of ['Web developer', 'Tester', 'Designer']) expect((await post({ title })).status).toBe(201)
  expect(await detail(post({ title: 'Writer' }))).toMatch('not verified can have at most 3 open jobs')
  await db.company.updateMany({ data: { verified: true } })
  expect(await detail(post({ title: 'Tester' }))).toMatch('You already have this job open')
  expect((await post({ title: 'Tester', city: 'Surat' })).status).toBe(201)
})

test('a company verifies itself with a code sent to a work email on its own website', async () => {
  await addCompany({ contact_email: 'ravi.acme@gmail.com' })
  expect(await detail(recruiter.post('/api/company/verify'))).toMatch('not a Gmail')
  await addCompany({ contact_email: 'ravi@other.example' })
  expect(await detail(recruiter.post('/api/company/verify'))).toBe('Your work email must end with @acme.example.com, the address of your website.')
  await addCompany()

  const { response, emails } = await withEmails(() => recruiter.post('/api/company/verify'))
  expect(response.body).toEqual({ verified: false, sent_to: 'ravi@acme.example.com' })
  expect(emails).toContain('Email to ravi@acme.example.com')
  const code = emails.match(/Your code is (\d{6})/)[1]
  const confirm = (value) => recruiter.post('/api/company/verify/confirm').send({ code: value })
  const wrong = code === '000000' ? '111111' : '000000'
  expect(await detail(confirm(wrong))).toMatch('wrong or has expired')
  expect((await confirm(code)).body).toEqual({ verified: true })
  expect((await recruiter.get('/api/company')).body.company.verified).toBe(true)

  // A new work email has to be checked again.
  await addCompany({ contact_email: 'hr@acme.example.com' })
  expect((await recruiter.get('/api/company')).body.company.verified).toBe(false)
})

test('wrong company codes are limited, and a code is useless for another email', async () => {
  await addCompany()
  const { emails } = await withEmails(() => recruiter.post('/api/company/verify'))
  const code = emails.match(/Your code is (\d{6})/)[1]
  const confirm = (value) => recruiter.post('/api/company/verify/confirm').send({ code: value })
  const wrong = code === '000000' ? '111111' : '000000'
  for (let i = 0; i < 5; i++) expect((await confirm(wrong)).status).toBe(422)
  expect((await confirm(code)).status).toBe(429)

  const again = await withEmails(() => recruiter.post('/api/company/verify'))
  const next = again.emails.match(/Your code is (\d{6})/)[1]
  await addCompany({ contact_email: 'other@acme.example.com' })
  expect((await confirm(next)).status).toBe(422)
})

test('after people applied, a job cannot become another job or pay less', async () => {
  await addCompany()
  const { body: job } = await post()
  expect((await apply(job.id, await addResume())).status).toBe(201)
  const edit = (body) => recruiter.put(`/api/postings/${job.id}`).send({ ...POST, ...body })
  for (const change of [{ title: 'Sales executive' }, { pay_min: 10000 }, { pay_max: null }, { workplace: 'remote', city: null }, { city: 'Surat' }]) {
    expect(await detail(edit(change))).toMatch('cannot change')
  }
  expect((await edit({ description: `${POST.description} Lunch is free.`, pay_max: 35000, openings: 3 })).status).toBe(200)
})

test('reports from 3 job seekers hide a job until it is checked, and the recruiter cannot open it again', async () => {
  await addCompany()
  const { body: job } = await post()
  const report = (agent, body = { reason: 'money' }) => agent.post(`/api/openings/${job.id}/report`).send(body)
  expect(await detail(report(seeker, { reason: 'other' }))).toBe('Write what is wrong with the job.')
  expect((await report(seeker)).status).toBe(201)
  // The same person twice counts once.
  expect((await report(seeker)).status).toBe(200)
  expect((await db.jobPost.findFirst()).status).toBe('open')
  await report(await logIn('ravi@example.com', 'seeker'))
  expect((await report(await logIn('mina@example.com', 'seeker'), { reason: 'fake', note: 'Asked for money on a call.' })).status).toBe(201)

  expect((await db.jobPost.findFirst()).status).toBe('review')
  expect((await seeker.get('/api/openings')).body.jobs).toEqual([])
  expect((await seeker.get(`/api/openings/${job.id}`)).status).toBe(404)
  expect(await detail(recruiter.patch(`/api/postings/${job.id}/status`).send({ status: 'open' }))).toMatch('Job seekers reported this job')
  const [note] = await db.notification.findMany({ where: { userId: recruiter.userId } })
  expect(note).toMatchObject({ kind: 'job', title: 'Your job is hidden for a check', link: `postings/${job.id}` })
  // The recruiter still sees the job, but not who reported it.
  const own = await recruiter.get(`/api/postings/${job.id}`)
  expect(own.body.status).toBe('review')
  expect(JSON.stringify(own.body)).not.toMatch(/ravi@example|mina|money/)
})

test('an applicant must give a real name, and a recruiter cannot ask for money in a message', async () => {
  await addCompany()
  const { body: job } = await post()
  const resumeId = await addResume()
  for (const name of ['12345', 'x', '!!!']) expect(await detail(apply(job.id, resumeId, { name }))).toMatch('real full name')
  const { body: application } = await apply(job.id, resumeId, { name: "Asha D'Souza" })
  expect(application.id).toEqual(expect.any(Number))

  const stage = (body) => recruiter.patch(`/api/applicants/${application.id}/stage`).send(body)
  const later = new Date(Date.now() + 2 * DAY).toISOString()
  expect(await detail(stage({ stage: 'interview', interview_at: later, interview_info: 'Pay the interview fee of Rs 500 before you come.' }))).toMatch('It asks you for money')
  expect(await detail(stage({ stage: 'interview', interview_at: new Date(Date.now() + 400 * DAY).toISOString() }))).toMatch('within the next 6 months')
  expect((await stage({ stage: 'shortlisted' })).status).toBe(200)
  const template = { kind: 'selected', text: 'Welcome! Please share your OTP to finish your joining.' }
  expect(await detail(recruiter.put('/api/company/templates').send(template))).toMatch('It asks for an OTP')
})

test('a skill test has a clock and 3 tries a week, and only a common skill becomes a badge', async () => {
  const { awardBadge } = await import('../src/modules/badges/service.js')
  const answer = { position: 1, skill: 'SQL', question: 'Why?', options: ['A', 'B', 'C', 'D'], correctOption: 0, explanation: 'A.' }
  const test = (minutesAgo) =>
    db.interview.create({ data: { userId: seeker.userId, skill: 'SQL', createdAt: new Date(Date.now() - minutesAgo * 60_000), answers: { create: answer } }, include: { answers: true } })

  const late = await test(20)
  const send = (interview) => seeker.post(`/api/interviews/${interview.id}/answers`).send({ question_id: interview.answers[0].id, choice: 0 })
  expect(await detail(send(late))).toMatch('The time for this test is up')
  const open = await test(1)
  expect((await send(open)).status).toBe(200)
  expect((await seeker.get(`/api/interviews/${open.id}`)).body.ends_at).toEqual(expect.any(String))

  await test(5)
  expect(await detail(seeker.post('/api/interviews/skill').send({ skill: 'SQL' }))).toMatch('taken the SQL test 3 times this week')
  expect(reply).not.toHaveBeenCalled()

  const made = await db.interview.create({ data: { userId: seeker.userId, skill: 'AWS Certified Architect' } })
  expect(await awardBadge(seeker.userId, made, 100)).toEqual({ earned: false, improved: false })
  expect(await awardBadge(seeker.userId, open, 90)).toEqual({ earned: true, improved: false })
})
