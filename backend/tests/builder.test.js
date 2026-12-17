import request from 'supertest'
import { afterAll, beforeAll, beforeEach, expect, test, vi } from 'vitest'
import { startTestDatabase } from './database.js'
import { signUp } from './users.js'

// The AI is replaced, so tests use no tokens. The reply is checked against the real format.
const reply = vi.hoisted(() => vi.fn())
vi.mock('../src/core/llm.js', async (original) => ({
  ...(await original()),
  generate: vi.fn(async (task, instructions, data, schema) => schema.parse(reply(data))),
}))

let createApp, toParsed, Content, addsFacts, database, db, app, browser

beforeAll(async () => {
  database = await startTestDatabase()
  process.env.DATABASE_URL = database.url
  ;({ createApp } = await import('../src/app.js'))
  ;({ db } = await import('../src/core/db.js'))
  ;({ toParsed, Content } = await import('../src/modules/builder/content.js'))
  ;({ addsFacts } = await import('../src/modules/builder/writer.js'))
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
  reply.mockReset()
  app = createApp()
  browser = await logIn('asha@example.com')
})

const create = (body = { from: 'blank' }, agent = browser) => agent.post('/api/resume-drafts').send(body)

const FULL = {
  name: 'Asha Verma',
  email: 'asha@example.com',
  phone: '+91 98765 43210',
  education: [{ degree: 'BCA', school: 'DDU', start: '2024', end: '2027', note: 'CGPA 8.4' }],
  experience: [{ role: 'Intern', org: 'Example Labs', start: 'Jun 2026', end: 'Aug 2026', details: '- Built reports in Excel\n• Wrote SQL queries' }],
  projects: [{ name: 'Quiz app', tools: 'React, Node.js', details: 'Made a quiz app for 200 students' }],
  skills: ['SQL', 'ReactJS', 'React', 'Docker', ''],
}

test('a new resume is filled from the profile, the newest resume and the badges', async () => {
  await browser.put('/api/users/me/profile').send({
    name: 'Asha Verma',
    details: { phone: '+91 98765 43210', city: 'Nadiad', college: 'DDU', course: 'BCA', graduationYear: 2027, github: 'github.com/asha' },
  })
  await db.resume.create({
    data: {
      userId: browser.userId, fileName: 'a.pdf', filePath: 'a.pdf', fileHash: 'a', confirmed: true,
      parsedContent: { education: ['Old line'], experience: [], projects: ['Quiz app in React'], skills: [{ name: 'sql', category: 'databases', evidence: null }, { name: 'React', category: 'frameworks', evidence: null }] },
    },
  })
  const test = await db.interview.create({ data: { userId: browser.userId, skill: 'SQL', status: 'completed' } })
  await db.skillBadge.create({ data: { userId: browser.userId, skill: 'SQL', percent: 90, interviewId: test.id } })

  const { status, body } = await create({ from: 'profile' })
  expect(status).toBe(201)
  expect(body).toMatchObject({ name: 'My resume', template: 'modern', accent: 'blue' })
  expect(body.content).toMatchObject({
    name: 'Asha Verma', email: 'asha@example.com', city: 'Nadiad', github: 'https://github.com/asha',
    education: [{ degree: 'BCA', school: 'DDU', end: '2027' }],
    projects: [{ name: '', details: 'Quiz app in React' }],
    // The verified skill first, and once.
    skills: ['SQL', 'React'],
  })
})

test('saves, copies and deletes a resume', async () => {
  const { id } = (await create()).body
  const saved = await browser.put(`/api/resume-drafts/${id}`).send({ name: 'Web jobs', template: 'classic', accent: 'green', content: { ...FULL, email: 'half@' } })
  expect(saved.status).toBe(200)
  expect(saved.body.content).toMatchObject({ name: 'Asha Verma', email: 'half@', skills: ['SQL', 'ReactJS', 'React', 'Docker'] })
  expect((await browser.get(`/api/resume-drafts/${id}`)).body).toEqual(saved.body)

  const copy = (await create({ from: 'copy', id })).body
  expect(copy).toMatchObject({ name: 'Copy of Web jobs', template: 'classic', accent: 'green', content: saved.body.content })
  expect((await browser.get('/api/resume-drafts')).body).toHaveLength(2)

  expect((await browser.delete(`/api/resume-drafts/${id}`)).status).toBe(200)
  expect((await browser.get('/api/resume-drafts')).body.map((d) => d.id)).toEqual([copy.id])
})

test('checks what is sent', async () => {
  const { id } = (await create()).body
  const save = (body) => browser.put(`/api/resume-drafts/${id}`).send({ name: 'A', template: 'modern', accent: 'blue', content: {}, ...body })
  expect((await save({})).status).toBe(200)
  expect((await save({ name: ' ' })).body.detail).toBe('Name this resume.')
  expect((await save({ template: 'x' })).status).toBe(422)
  expect((await save({ content: { summary: 'a'.repeat(1001) } })).body.detail).toBe('Use at most 1000 characters for the summary.')
  expect((await create({ from: 'else' })).status).toBe(422)
  // A photo is a small picture inside the resume, never a link to somewhere else or a huge file.
  const photo = `data:image/jpeg;base64,${'A'.repeat(4000)}`
  expect((await save({ content: { photo } })).body.content.photo).toBe(photo)
  expect((await save({ content: { photo: '' } })).body.content.photo).toBe('')
  expect((await save({ content: { photo: 'https://example.com/me.jpg' } })).body.detail).toBe('Choose a PNG, JPEG or WebP photo.')
  expect((await save({ content: { photo: 'data:image/svg+xml;base64,AAAA' } })).body.detail).toBe('Choose a PNG, JPEG or WebP photo.')
  expect((await save({ content: { photo: `data:image/png;base64,${'A'.repeat(50_000)}` } })).body.detail).toBe('That photo is too big. Choose a smaller one.')
  await db.resumeDraft.createMany({ data: Array.from({ length: 19 }, () => ({ userId: browser.userId, name: 'x', content: {} })) })
  expect((await create()).status).toBe(409)
})

test("another user's resume cannot be opened, changed, copied or used", async () => {
  const { id } = (await create()).body
  const other = await logIn('ravi@example.com')
  const address = `/api/resume-drafts/${id}`
  expect((await other.get(address)).status).toBe(404)
  expect((await other.put(address).send({})).status).toBe(404)
  expect((await other.delete(address)).status).toBe(404)
  expect((await other.post(`${address}/use`)).status).toBe(404)
  expect((await create({ from: 'copy', id }, other)).status).toBe(404)
  expect((await other.get('/api/resume-drafts')).body).toEqual([])
  expect((await request(app).get(address)).status).toBe(401)
})

test('Job match reads the sections, and the proof of each skill', () => {
  expect(toParsed(Content.parse(FULL))).toEqual({
    education: ['BCA, DDU, 2024 - 2027, CGPA 8.4'],
    experience: ['Intern at Example Labs, Jun 2026 - Aug 2026: Built reports in Excel; Wrote SQL queries'],
    projects: ['Quiz app (React, Node.js): Made a quiz app for 200 students'],
    skills: [
      { name: 'SQL', category: 'databases', evidence: 'Wrote SQL queries' },
      { name: 'ReactJS', category: 'frameworks', evidence: null },
      { name: 'Docker', category: 'tools', evidence: null },
    ],
  })
})

test('using a resume for Job match adds it once, and updates it after a change', async () => {
  const { id } = (await create()).body
  expect((await browser.post(`/api/resume-drafts/${id}/use`)).body.detail).toMatch('Add at least one skill first')

  const save = (content) => browser.put(`/api/resume-drafts/${id}`).send({ name: 'Web jobs', template: 'modern', accent: 'blue', content })
  await save(FULL)
  const first = (await browser.post(`/api/resume-drafts/${id}/use`)).body
  await save({ ...FULL, skills: ['SQL'] })
  expect((await browser.post(`/api/resume-drafts/${id}/use`)).body).toEqual(first)

  const resumes = (await browser.get('/api/resumes')).body
  expect(resumes).toHaveLength(1)
  expect(resumes[0]).toMatchObject({ id: first.resume_id, filename: 'Web jobs', confirmed: true })
  expect(await db.resumeSkill.findMany({ where: { resumeId: first.resume_id }, select: { evidence: true } })).toEqual([{ evidence: 'Wrote SQL queries' }])
  // It has no file, and can still be deleted.
  expect((await browser.delete(`/api/resumes/${first.resume_id}`)).status).toBe(200)
})

test('writes a summary without sending the name or contact details', async () => {
  reply.mockReturnValue({ summary: 'BCA student who builds web apps.' })
  const ask = (content) => browser.post('/api/resume-builder/summary').send({ content })
  expect((await ask({ name: 'Asha' })).status).toBe(422)
  expect((await ask({ ...FULL, headline: 'Web developer' })).body).toEqual({ summary: 'BCA student who builds web apps.' })
  const sent = reply.mock.calls[0][0]
  expect(sent).toMatch('Quiz app')
  expect(sent).not.toMatch(/Asha|example\.com|98765/)
})

test('rewords points, and keeps a point when the AI adds something to it', async () => {
  reply.mockReturnValue({
    points: [
      { number: 1, text: 'Built a quiz app used by 200 students' },
      { number: 2, text: 'Automated reports, saving 40% of the time' },
      { number: 3, text: 'Designed pages with Docker' },
    ],
  })
  const details = '- Made a quiz app for 200 students\nMade reports\n\nMade pages'
  const { body } = await browser.post('/api/resume-builder/points').send({ title: 'Quiz app', details })
  expect(body.points).toEqual(['Built a quiz app used by 200 students', 'Made reports', 'Made pages'])
  expect((await browser.post('/api/resume-builder/points').send({ details: ' \n- ' })).status).toBe(422)
})

test('a long list of points never loses any', async () => {
  reply.mockReturnValue({ points: [] })
  const lines = Array.from({ length: 18 }, (_, i) => `Point number ${i}`)
  const { body } = await browser.post('/api/resume-builder/points').send({ title: '', details: lines.join('\n') })
  expect(body.points).toEqual(lines)
})

test('knows a new number or skill from ordinary words', () => {
  expect(addsFacts('Built 3 pages in React', 'Made 3 React pages')).toBe(false)
  expect(addsFacts('Cut costs by 30%', 'Cut costs')).toBe(true)
  expect(addsFacts('Used Python', 'Wrote a script')).toBe(true)
  expect(addsFacts('Helped teams express ideas and go faster', 'Helped teams')).toBe(false)
})
