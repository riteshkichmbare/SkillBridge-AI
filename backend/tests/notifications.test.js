import request from 'supertest'
import { afterAll, beforeAll, beforeEach, expect, test, vi } from 'vitest'
import { startTestDatabase } from './database.js'
import { signUp } from './users.js'

// The job search is replaced, so tests never call himalayas.app.
const searchJobs = vi.hoisted(() => vi.fn())
vi.mock('../src/modules/matching/search.js', async (original) => ({ ...(await original()), searchJobs }))

const DAY = 24 * 60 * 60 * 1000
// A Thursday, so "this week" started on Monday 7 December.
const NOW = new Date('2026-12-10T09:00:00Z')

let createApp, notify, remindToStudy, findNewJobs, runChecks, weekKey, database, db, app, browser

beforeAll(async () => {
  database = await startTestDatabase()
  // Set before loading the app, so it can only use the test database.
  process.env.DATABASE_URL = database.url
  ;({ createApp } = await import('../src/app.js'))
  ;({ db } = await import('../src/core/db.js'))
  ;({ notify } = await import('../src/modules/notifications/service.js'))
  ;({ remindToStudy, findNewJobs, runChecks, weekKey } = await import('../src/modules/notifications/checks.js'))
}, 300_000)

afterAll(async () => {
  await db?.user.deleteMany()
  await db?.$disconnect()
  await database?.stop()
})

async function logIn(email) {
  const agent = request.agent(app)
  const { body } = await signUp(agent, email)
  return Object.assign(agent, { userId: body.user.id })
}

/** A roadmap made `days` ago with these tasks: [completed, completedAt]. */
async function createRoadmap(userId, days, tasks) {
  const job = await db.job.create({ data: { userId, title: 'Web developer', description: 'Private text.' } })
  return db.roadmap.create({
    data: {
      userId,
      jobId: job.id,
      weeklyHours: 6,
      targetDate: new Date(NOW.getTime() + 30 * DAY),
      createdAt: new Date(NOW.getTime() - days * DAY),
      items: {
        create: tasks.map(([completed, completedAt = null], i) => ({
          week: 1, topic: 'SQL', task: `Task ${i + 1}`, estimatedHours: 2, completed, completedAt,
        })),
      },
    },
  })
}

const listFor = (userId) => db.notification.findMany({ where: { userId }, orderBy: { id: 'asc' } })

beforeEach(async () => {
  await db.user.deleteMany()
  searchJobs.mockReset()
  app = createApp()
  browser = await logIn('asha@example.com')
})

test('shows a user only their own notifications, newest first, and marks them read', async () => {
  const other = await logIn('ravi@example.com')
  await notify(browser.userId, { kind: 'result', key: '1', title: 'First', body: 'One', link: 'results' })
  await notify(browser.userId, { kind: 'result', key: '2', title: 'Second', body: 'Two', link: 'not-a-page' })
  await notify(other.userId, { kind: 'result', key: '1', title: 'Not yours', body: 'Three' })

  const { body } = await browser.get('/api/notifications')
  expect(body).toMatchObject({ unread: 2, byEmail: false })
  expect(body.items).toMatchObject([
    { kind: 'result', title: 'Second', body: 'Two', link: null, read: false },
    { title: 'First', link: 'results', read: false },
  ])
  expect(body.items[0].date).toMatch(/^\d{4}-\d{2}-\d{2}T/)

  // Someone else's id is ignored.
  const theirs = (await other.get('/api/notifications')).body.items[0].id
  expect((await browser.post('/api/notifications/read').send({ ids: [body.items[1].id, theirs] })).body).toEqual({ unread: 1 })
  expect((await other.get('/api/notifications')).body.unread).toBe(1)

  expect((await browser.post('/api/notifications/read').send({})).body).toEqual({ unread: 0 })
  expect((await browser.get('/api/notifications')).body.items.every(({ read }) => read)).toBe(true)
  expect((await browser.post('/api/notifications/read').send({ ids: ['x'] })).status).toBe(422)
})

test('needs a login', async () => {
  const visitor = request(app)
  expect((await visitor.get('/api/notifications')).status).toBe(401)
  expect((await visitor.post('/api/notifications/read').send({})).status).toBe(401)
  expect((await visitor.put('/api/notifications/settings').send({ byEmail: true })).status).toBe(401)
})

test('sends the same notification only once', async () => {
  const message = { kind: 'study', key: 'week', title: 'Hi', body: 'There' }
  expect(await notify(browser.userId, message)).toMatchObject({ title: 'Hi' })
  expect(await notify(browser.userId, message)).toBeNull()
  expect(await listFor(browser.userId)).toHaveLength(1)
})

test('emails a notification only when the user turned that on', async () => {
  const log = vi.spyOn(console, 'log').mockImplementation(() => {})
  const emails = () => log.mock.calls.flat().join('\n')
  try {
    await notify(browser.userId, { kind: 'result', key: '1', title: 'Your test result is ready', body: 'You scored 60%.', link: 'results' })
    expect(emails()).not.toContain('Your test result is ready')

    expect((await browser.put('/api/notifications/settings').send({ byEmail: true })).body).toEqual({ byEmail: true, jobAlerts: true })
    expect((await browser.get('/api/notifications')).body.byEmail).toBe(true)
    await notify(browser.userId, { kind: 'result', key: '2', title: 'Your test result is ready', body: 'You scored 80%.', link: 'results' })
    expect(emails()).toContain('Email to asha@example.com')
    expect(emails()).toContain('You scored 80%.')
    expect(emails()).toContain('http://localhost:5173/results')
    expect(emails()).toContain('http://localhost:5173/settings')
  } finally {
    log.mockRestore()
  }
  expect((await browser.put('/api/notifications/settings').send({ byEmail: 'yes' })).status).toBe(422)
})

test('ticking a task saves when, and unticking clears it', async () => {
  const roadmap = await createRoadmap(browser.userId, 1, [[false]])
  const [item] = await db.roadmapItem.findMany({ where: { roadmapId: roadmap.id } })
  await browser.patch(`/api/roadmaps/${roadmap.id}/items/${item.id}`).send({ done: true })
  expect((await db.roadmapItem.findUnique({ where: { id: item.id } })).completedAt).toBeInstanceOf(Date)
  await browser.patch(`/api/roadmaps/${roadmap.id}/items/${item.id}`).send({ done: false })
  expect((await db.roadmapItem.findUnique({ where: { id: item.id } })).completedAt).toBeNull()
})

test('reminds a user to study once a week, only when their newest roadmap has waited', async () => {
  const studied = await logIn('studied@example.com')
  const fresh = await logIn('fresh@example.com')
  const finished = await logIn('finished@example.com')

  await createRoadmap(browser.userId, 10, [[true, new Date(NOW.getTime() - 9 * DAY)], [false], [false]])
  await createRoadmap(studied.userId, 10, [[true, new Date(NOW.getTime() - 2 * DAY)], [false]])
  await createRoadmap(fresh.userId, 1, [[false]])
  // An old unfinished roadmap does not count once a newer one is done.
  await createRoadmap(finished.userId, 20, [[false]])
  await createRoadmap(finished.userId, 10, [[true, new Date(NOW.getTime() - 9 * DAY)]])

  expect(weekKey(NOW)).toBe('2026-12-07')
  expect(await remindToStudy(NOW)).toBe(1)
  expect(await listFor(browser.userId)).toMatchObject([
    { kind: 'study', dedupeKey: 'study:2026-12-07', title: "You haven't studied this week", link: 'roadmap' },
  ])
  expect((await listFor(browser.userId))[0].body).toContain('2 open tasks')
  for (const user of [studied, fresh, finished]) expect(await listFor(user.userId)).toEqual([])

  // Later the same week: nothing new. Next week, the other two have also gone 7 days without a tick.
  expect(await remindToStudy(new Date(NOW.getTime() + 2 * DAY))).toBe(0)
  expect(await remindToStudy(new Date(NOW.getTime() + 5 * DAY))).toBe(3)
})

test('tells users about new jobs for their target role, once a day, with one search per role', async () => {
  const same = await logIn('same@example.com')
  const noRole = await logIn('norole@example.com')
  const quiet = await logIn('quiet@example.com')
  await db.user.update({ where: { id: browser.userId }, data: { targetRole: 'Data analyst' } })
  await db.user.update({ where: { id: same.userId }, data: { targetRole: ' data analyst ' } })
  await db.user.update({ where: { id: quiet.userId }, data: { targetRole: 'Astronaut' } })
  searchJobs.mockImplementation(async (role) =>
    role.toLowerCase() === 'data analyst'
      ? [{ date: '2026-12-10' }, { date: '2026-12-09' }, { date: '2026-11-01' }]
      : [{ date: '2026-10-01' }],
  )

  expect(await findNewJobs(NOW)).toBe(2)
  expect(searchJobs).toHaveBeenCalledTimes(2)
  expect(searchJobs).toHaveBeenCalledWith('Data analyst', true)
  const [message] = await listFor(browser.userId)
  expect(message).toMatchObject({ kind: 'jobs', dedupeKey: 'jobs:2026-12-10', title: 'New jobs for you', link: 'match' })
  expect(message.body).toContain('2 new Data analyst jobs')
  expect(await listFor(same.userId)).toHaveLength(1)
  expect(await listFor(noRole.userId)).toEqual([])
  expect(await listFor(quiet.userId)).toEqual([])

  // The same day: no second search for users who already have today's message.
  searchJobs.mockClear()
  expect(await findNewJobs(NOW)).toBe(0)
  expect(searchJobs).toHaveBeenCalledTimes(1)
})

test('a failing check does not stop the others', async () => {
  await db.user.update({ where: { id: browser.userId }, data: { targetRole: 'Data analyst' } })
  await createRoadmap(browser.userId, 10, [[false]])
  searchJobs.mockRejectedValue(new Error('busy'))
  const old = await notify(browser.userId, { kind: 'result', key: 'old', title: 'Old', body: 'Old' })
  await db.notification.update({ where: { id: old.id }, data: { readAt: new Date(NOW.getTime() - 100 * DAY) } })

  await runChecks(NOW)
  expect((await listFor(browser.userId)).map(({ kind }) => kind)).toEqual(['study'])
})
