import request from 'supertest'
import { afterAll, beforeAll, beforeEach, expect, test, vi } from 'vitest'
import { GapsResponse } from '../src/modules/gaps/schemas.js'
import { calculateMatch } from '../src/modules/matching/score.js'
import { startTestDatabase } from './database.js'
import { signUp } from './users.js'

// The AI is replaced, so tests use no tokens.
const generate = vi.hoisted(() => vi.fn())
vi.mock('../src/core/llm.js', async (original) => ({ ...(await original()), generate }))

const text = `Junior Developer
We need React and SQL. Docker and AWS are a plus. Write to jobs@example.com or call +91 98765 43210.`
const found = {
  title: ' Junior  Developer ',
  skills: [
    { name: 'AWS', importance: 'preferred' },
    { name: 'ReactJS', importance: 'preferred' },
    { name: 'React.js', importance: 'required' },
    { name: 'SQL', importance: 'required' },
    { name: ' ', importance: 'required' },
  ],
}
const jobSkills = [
  { name: 'React', importance: 'required' },
  { name: 'SQL', importance: 'required' },
  { name: 'AWS', importance: 'preferred' },
]

let createApp, database, db, app, browser, resumeId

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
  await signUp(agent, email)
  return agent
}

beforeEach(async () => {
  await db.user.deleteMany()
  await db.skill.deleteMany()
  generate.mockReset().mockResolvedValue(found)
  app = createApp()
  browser = await logIn('asha@example.com')
  const { id: userId } = await db.user.findFirstOrThrow()
  const resume = await db.resume.create({
    data: {
      userId,
      fileName: 'resume.pdf',
      filePath: 'x.pdf',
      fileHash: 'x',
      confirmed: true,
      skills: {
        create: [
          // An older spelling that is already in the table.
          { evidence: 'Built a website', skill: { create: { name: 'React JS', category: 'frameworks' } } },
          { skill: { create: { name: 'SQL', category: 'databases' } } },
        ],
      },
    },
  })
  resumeId = resume.id
})

const addJob = (agent = browser) => agent.post('/api/jobs').send({ text })
const match = (job, changes, agent = browser) =>
  agent.post('/api/matches').send({ resume_id: resumeId, job_id: job.id, job_skills: job.skills, ...changes })

test('finds the skills of a job, and asks the AI only once', async () => {
  const response = await addJob()
  expect(response.status).toBe(201)
  expect(response.body).toEqual({ id: expect.any(Number), title: 'Junior Developer', skills: jobSkills })
  const [task, , sent] = generate.mock.calls[0]
  expect(task).toBe('job')
  expect(sent).toContain('Junior Developer')
  for (const detail of ['example.com', '98765']) expect(sent).not.toContain(detail)

  expect((await addJob()).body).toEqual(response.body)
  expect(generate).toHaveBeenCalledTimes(1)
})

test('scores a resume, ranks the gaps and shows them on the dashboard', async () => {
  const job = (await addJob()).body
  const { status, body } = await match(job)
  expect(status).toBe(201)
  // (2 x 1 + 2 x 0.5 + 1 x 0) / 5
  expect(body).toMatchObject({ job_id: job.id, title: 'Junior Developer', score: 60, strong: ['React'] })
  expect(body.details.map(({ skill, weight, value, evidence }) => [skill, weight, value, evidence])).toEqual([
    ['React', 2, 1, 'Built a website'],
    ['SQL', 2, 0.5, 'Only listed'],
    ['AWS', 1, 0, 'Not found in the resume'],
  ])
  expect(body.gaps.map(({ rank, skill, status }) => [rank, skill, status])).toEqual([
    [1, 'SQL', 'weak'],
    [2, 'AWS', 'missing'],
  ])
  GapsResponse.parse(body)
  expect((await browser.get(`/api/matches/${body.match_id}/gaps`)).body).toEqual(body)

  const dashboard = (await browser.get('/api/dashboard')).body
  expect(dashboard.history).toEqual([
    { id: body.match_id, title: 'Junior Developer', score: 60, date: body.date },
  ])
  expect(dashboard.skills).toEqual({
    title: 'Junior Developer', strong: 1, weak: 1, missing: 1,
    radar: [
      { skill: 'React', level: 1, required: true },
      { skill: 'SQL', level: 0.5, required: true },
      { skill: 'AWS', level: 0, required: false },
    ],
  })

  // A newer match with too few skills for a shape does not take the chart away.
  const saved = await db.matchResult.findUnique({ where: { id: body.match_id } })
  await db.matchResult.create({ data: { resumeId: saved.resumeId, jobId: saved.jobId, score: 100, skillDetails: saved.skillDetails.slice(0, 1), gaps: [] } })
  const later = (await browser.get('/api/dashboard')).body
  expect(later.history[0].score).toBe(100)
  expect(later.skills.radar).toHaveLength(3)
})

test("uses the user's corrections", async () => {
  const job = (await addJob()).body
  const corrected = [
    { name: 'react.js', importance: 'required' },
    { name: 'Kotlin', importance: 'required' },
  ]
  const { body } = await match(job, { job_skills: corrected, title: '  Android Developer ' })
  expect(body.score).toBe(50)
  expect(body.title).toBe('Android Developer')
  expect(body.gaps).toMatchObject([{ skill: 'Kotlin', status: 'missing', importance: 'required' }])
  const saved = (await addJob()).body
  expect(saved.title).toBe('Android Developer')
  expect(saved.skills.map(({ name }) => name)).toEqual(['Kotlin', 'React'])
})

test('refuses resumes that are not confirmed and unusable input', async () => {
  const job = (await addJob()).body
  const detail = async (changes) => (await match(job, changes)).body.detail
  expect(await detail({ job_skills: [] })).toBe('Add at least one skill.')
  expect(await detail({ title: ' ' })).toBe('Enter a job title.')
  expect(await detail({ job_skills: [{ name: ' ', importance: 'required' }] })).toBe('Enter a name for each skill.')
  expect(await detail({ resume_id: null })).toBe('Choose a resume.')
  expect(await detail({ resume_id: 2 ** 31 })).toBe('Choose a resume.')
  expect(await detail({ job_id: job.id + 1 })).toBe('Job not found.')
  await db.resume.update({ where: { id: resumeId }, data: { confirmed: false } })
  expect(await detail()).toBe('Check and confirm this resume first.')
  expect((await browser.post('/api/jobs').send({ text: 'Too short' })).status).toBe(422)
  expect((await browser.post('/api/jobs').send({ text: 'a'.repeat(15_001) })).status).toBe(422)
  expect(generate).toHaveBeenCalledTimes(1)
})

test("other users cannot use or see someone's resume, job or match", async () => {
  const job = (await addJob()).body
  const { match_id } = (await match(job)).body
  const other = await logIn('other@example.com')
  expect((await match(job, {}, other)).body.detail).toBe('Resume not found.')
  const otherJob = (await addJob(other)).body
  expect(otherJob.id).not.toBe(job.id)
  expect((await match(otherJob)).body.detail).toBe('Job not found.')
  expect((await other.get(`/api/matches/${match_id}/gaps`)).status).toBe(404)
  expect((await browser.get('/api/matches/abc/gaps')).status).toBe(404)
  expect((await other.get('/api/dashboard')).body).toMatchObject({ history: [], skills: null })
})

test('C, C++ and C# are different skills', () => {
  const skills = ['C', 'C++', 'C#'].map((name) => ({ name, importance: 'required' }))
  const { details } = calculateMatch(skills, [{ name: 'cpp', evidence: null }])
  expect(details.map(({ value }) => value)).toEqual([0, 0.5, 0])
})
