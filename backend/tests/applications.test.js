import request from 'supertest'
import { afterAll, beforeAll, beforeEach, expect, test } from 'vitest'
import { startTestDatabase } from './database.js'
import { signUp } from './users.js'

let createApp, remindDeadlines, database, db, app, browser

beforeAll(async () => {
  database = await startTestDatabase()
  process.env.DATABASE_URL = database.url
  ;({ createApp } = await import('../src/app.js'))
  ;({ db } = await import('../src/core/db.js'))
  ;({ remindDeadlines } = await import('../src/modules/notifications/checks.js'))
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

async function createMatch(userId, score = 72.4) {
  const resume = await db.resume.create({
    data: { userId, fileName: 'a.pdf', filePath: 'a.pdf', fileHash: String(Math.random()), confirmed: true },
  })
  const job = await db.job.create({ data: { userId, title: 'Web developer', description: 'Private text.' } })
  return db.matchResult.create({ data: { resumeId: resume.id, jobId: job.id, score, skillDetails: [], gaps: [] } })
}

const SEARCHED = {
  title: 'Junior Web Developer',
  company: 'Example Labs',
  location: 'Remote',
  url: 'https://jobs.example.com/1',
  description: 'We need React and SQL.',
}

beforeEach(async () => {
  await db.user.deleteMany()
  app = createApp()
  browser = await logIn('asha@example.com')
})

test('saves a job from the search once, and lists it with its details', async () => {
  const first = await browser.post('/api/applications').send(SEARCHED)
  expect(first.status).toBe(201)
  expect(first.body).toMatchObject({
    title: 'Junior Web Developer', company: 'Example Labs', location: 'Remote', url: SEARCHED.url,
    status: 'saved', deadline: null, notes: null, has_description: true, applied_at: null, match: null,
  })
  // Saving it again returns the same card.
  const again = await browser.post('/api/applications').send(SEARCHED)
  expect(again.status).toBe(200)
  expect(again.body.id).toBe(first.body.id)
  const { body } = await browser.get('/api/applications')
  expect(body.map((a) => a.id)).toEqual([first.body.id])
  expect(JSON.stringify(body)).not.toContain('We need React')
  const ad = await browser.get(`/api/applications/${first.body.id}/description`)
  expect(ad.body).toEqual({ title: 'Junior Web Developer', company: 'Example Labs', description: 'We need React and SQL.' })
})

test('moves a card along, with a deadline, notes and its match', async () => {
  const match = await createMatch(browser.userId)
  const { body: card } = await browser.post('/api/applications').send({ title: 'Data analyst', url: 'example.com/jobs/7' })
  expect(card.url).toBe('https://example.com/jobs/7')

  const { status, body } = await browser
    .put(`/api/applications/${card.id}`)
    .send({ status: 'applied', deadline: '2026-12-20', notes: 'Sent on LinkedIn.', match_id: match.id })
  expect(status).toBe(200)
  expect(body).toMatchObject({ status: 'applied', deadline: '2026-12-20', notes: 'Sent on LinkedIn.' })
  expect(body.match).toEqual({ id: match.id, score: 72, title: 'Web developer', date: expect.any(String) })
  const appliedAt = body.applied_at
  expect(appliedAt).not.toBeNull()

  // Moving on keeps the first day it was applied for; blank fields are cleared.
  const later = await browser.put(`/api/applications/${card.id}`).send({ status: 'interview', notes: '  ', deadline: '' })
  expect(later.body).toMatchObject({ status: 'interview', notes: null, deadline: null, applied_at: appliedAt })

  // Deleting the match keeps the card, without its score.
  await db.matchResult.delete({ where: { id: match.id } })
  const { body: list } = await browser.get('/api/applications')
  expect(list[0]).toMatchObject({ title: 'Data analyst', match: null })
})

test('tracking a match twice returns the same card', async () => {
  const match = await createMatch(browser.userId)
  const first = await browser.post('/api/applications').send({ title: 'Web developer', match_id: match.id })
  const second = await browser.post('/api/applications').send({ title: 'Web developer', match_id: match.id })
  expect(second.body.id).toBe(first.body.id)
})

test('checks what is sent, and keeps cards private', async () => {
  const bad = [
    [{}, 'Enter the job title.'],
    [{ title: 'A', status: 'hired' }, 'Choose a status.'],
    [{ title: 'A', url: 'javascript:alert(1)' }, 'Enter the job link, like https://example.com/jobs/1.'],
    [{ title: 'A', deadline: '20 Dec' }, 'Choose a date.'],
    [{ title: 'A', notes: 'x'.repeat(2001) }, 'Use at most 2000 characters for the notes.'],
  ]
  for (const [body, detail] of bad) {
    const response = await browser.post('/api/applications').send(body)
    expect(response.status).toBe(422)
    expect(JSON.stringify(response.body)).toContain(detail)
  }

  const { body: card } = await browser.post('/api/applications').send(SEARCHED)
  const other = await logIn('ravi@example.com')
  expect((await other.get('/api/applications')).body).toEqual([])
  expect((await other.put(`/api/applications/${card.id}`).send({ status: 'offer' })).status).toBe(404)
  expect((await other.delete(`/api/applications/${card.id}`)).status).toBe(404)
  // Nobody can link someone else's match.
  const theirs = await createMatch(other.userId)
  expect((await browser.put(`/api/applications/${card.id}`).send({ match_id: theirs.id })).status).toBe(404)

  expect((await browser.delete(`/api/applications/${card.id}`)).status).toBe(204)
  expect((await browser.get('/api/applications')).body).toEqual([])
})

test('reminds about deadlines in the next 2 days, once per job and date', async () => {
  const NOW = new Date('2026-12-10T09:00:00Z')
  const add = (title, status, deadline) =>
    db.application.create({ data: { userId: browser.userId, title, status, deadline: new Date(`${deadline}T00:00:00Z`) } })
  await add('Due today', 'saved', '2026-12-10')
  await add('Interview soon', 'interview', '2026-12-12')
  await add('Too far', 'saved', '2026-12-13')
  await add('Already over', 'saved', '2026-12-09')
  await add('Got an offer', 'offer', '2026-12-11')

  expect(await remindDeadlines(NOW)).toBe(2)
  expect(await remindDeadlines(NOW)).toBe(0)
  const notes = await db.notification.findMany({ where: { userId: browser.userId }, orderBy: { id: 'asc' } })
  expect(notes.map(({ kind, title, link }) => ({ kind, title, link }))).toEqual([
    { kind: 'deadline', title: 'Apply today: Due today', link: 'applications' },
    { kind: 'deadline', title: 'Coming up in 2 days: Interview soon', link: 'applications' },
  ])
  expect(notes[0].body).toBe('The last day to apply for Due today is 10 Dec. Your card is on the Applications board.')
})
