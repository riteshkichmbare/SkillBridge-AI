import request from 'supertest'
import { afterAll, beforeAll, beforeEach, expect, test } from 'vitest'
import { startTestDatabase } from './database.js'
import { signUp } from './users.js'

let createApp, database, db, app, browser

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
  const { body } = await signUp(agent, email)
  return Object.assign(agent, { userId: body.user.id })
}

beforeEach(async () => {
  await db.user.deleteMany()
  app = createApp()
  browser = await logIn('asha@example.com')
  await browser.put('/api/users/me/profile').send({
    name: 'Asha Verma',
    details: {
      phone: '+91 98765 43210', city: 'Nadiad', about: 'BCA student who likes data.', college: 'DDU', course: 'BCA',
      graduationYear: 2027, linkedin: 'linkedin.com/in/asha', github: null, portfolio: null,
    },
  })
})

const save = (body, agent = browser) => agent.put('/api/users/me/public').send({ enabled: true, slug: 'asha-verma', show: ['badges'], ...body })

/** Gives the user a badge, a finished roadmap and two tries at a job test. */
async function addAchievements(userId) {
  const job = await db.job.create({ data: { userId, title: 'Data analyst', description: 'Private job text.' } })
  const skillTest = await db.interview.create({ data: { userId, skill: 'SQL', status: 'completed', overallScore: 90 } })
  await db.skillBadge.create({ data: { userId, skill: 'SQL', percent: 90, interviewId: skillTest.id } })
  await db.interview.createMany({
    data: [
      { userId, jobId: job.id, status: 'completed', overallScore: 60 },
      { userId, jobId: job.id, status: 'completed', overallScore: 80 },
      { userId, jobId: job.id, status: 'in_progress' },
    ],
  })
  const item = (week, topic, completed) => ({ week, topic, task: `Learn ${topic}`, estimatedHours: 3, completed, completedAt: completed ? new Date('2026-12-09T10:00:00Z') : null })
  await db.roadmap.create({
    data: { userId, jobId: job.id, weeklyHours: 6, targetDate: new Date('2027-01-01'), items: { create: [item(1, 'SQL', true), item(2, 'Excel', true)] } },
  })
  await db.roadmap.create({
    data: { userId, jobId: job.id, weeklyHours: 6, targetDate: new Date('2027-01-01'), items: { create: [item(1, 'Python', false)] } },
  })
}

test('the page is off until the user turns it on, with a link made from the name', async () => {
  const { body } = await browser.get('/api/users/me/public')
  expect(body).toMatchObject({ enabled: false, slug: 'asha-verma', show: ['about', 'goal', 'education', 'links', 'badges', 'roadmaps', 'tests'] })
  // Nobody can see it yet: the same answer as a page that does not exist.
  const closed = await request(app).get('/api/public/asha-verma')
  expect(closed.status).toBe(404)
  expect(closed.body.detail).toBe((await request(app).get('/api/public/nobody-here')).body.detail)

  expect((await save({ enabled: false })).status).toBe(200)
  expect((await request(app).get('/api/public/asha-verma')).status).toBe(404)
  expect((await save()).body).toMatchObject({ enabled: true, slug: 'asha-verma', show: ['badges'] })
  expect((await request(app).get('/api/public/ASHA-VERMA')).status).toBe(200)
})

test('shows only the chosen parts, and never the email or phone', async () => {
  await addAchievements(browser.userId)
  await save({ show: ['badges', 'roadmaps', 'tests', 'education', 'links'] })
  const { body } = await request(app).get('/api/public/asha-verma')
  expect(body).toEqual({
    name: 'Asha Verma',
    member_since: expect.stringMatching(/^\d{4}$/),
    show: ['education', 'links', 'badges', 'roadmaps', 'tests'],
    education: { college: 'DDU', course: 'BCA', graduation_year: 2027 },
    links: [{ kind: 'linkedin', url: 'https://linkedin.com/in/asha' }],
    badges: [{ skill: 'SQL', percent: 90, interview_id: expect.any(Number), date: expect.any(String) }],
    // Only the roadmap with every task done, and the best try at each job's test.
    roadmaps: [{ id: expect.any(Number), title: 'Data analyst', topics: ['SQL', 'Excel'], tasks: 2, hours: 6, weeks: 2, finished: '2026-12-09' }],
    tests: [{ title: 'Data analyst', percent: 80, date: expect.any(String) }],
  })
  const text = JSON.stringify(body)
  for (const secret of ['asha@example.com', '98765', 'Nadiad', 'Private job text']) expect(text).not.toContain(secret)

  await save({ show: ['city', 'photo', 'about'] })
  expect((await request(app).get('/api/public/asha-verma')).body).toEqual({
    name: 'Asha Verma', member_since: expect.any(String), show: ['photo', 'about', 'city'],
    photo: null, about: 'BCA student who likes data.', city: 'Nadiad',
  })
})

test('a link belongs to one user and must be readable', async () => {
  await save()
  const other = await logIn('ravi@example.com')
  expect((await other.get('/api/users/me/public')).body.slug).toBe('ravi')
  const taken = await save({}, other)
  expect(taken.status).toBe(409)
  expect(taken.body.detail).toMatch(/^That link is taken/)

  for (const [slug, message] of [
    ['ab', 'Use 3 to 30 characters for your link.'],
    ['asha verma', 'Use only letters, numbers and single hyphens, like shreya-darji.'],
    ['-asha', 'Use only letters, numbers and single hyphens, like shreya-darji.'],
    ['asha--v', 'Use only letters, numbers and single hyphens, like shreya-darji.'],
    ['admin', 'That link is reserved. Choose another one.'],
  ]) {
    const response = await save({ slug }, other)
    expect([response.status, response.body.detail]).toEqual([422, message])
  }
  expect((await save({ show: ['email'] }, other)).status).toBe(422)
  // Upper case is stored in lower case.
  expect((await save({ slug: 'Ravi-K' }, other)).body.slug).toBe('ravi-k')

  // The settings need a login.
  expect((await request(app).get('/api/users/me/public')).status).toBe(401)
})

test('the owner sees what every part would add, before choosing it', async () => {
  await addAchievements(browser.userId)
  await save({ enabled: false, show: ['badges', 'goal'] })
  const { body } = await browser.get('/api/users/me/public')
  expect(body).toMatchObject({ enabled: false, show: ['goal', 'badges'] })
  expect(body.preview).toMatchObject({ name: 'Asha Verma', goal: null, city: 'Nadiad', tests: [{ percent: 80 }] })
  expect(body.preview.badges).toHaveLength(1)
  // A user without profile details yet gets a preview too.
  const other = await logIn('ravi@example.com')
  expect((await other.get('/api/users/me/public')).body.preview).toMatchObject({ name: 'ravi', badges: [], roadmaps: [], tests: [] })
})
