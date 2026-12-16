import { readFileSync } from 'node:fs'
import request from 'supertest'
import { afterAll, beforeAll, beforeEach, expect, test } from 'vitest'
import { startTestDatabase } from './database.js'
import { signUp } from './users.js'

let createApp, database, db, app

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

beforeEach(async () => {
  await db.user.deleteMany()
  app = createApp()
})

async function logIn(email, type) {
  const agent = request.agent(app)
  const { body } = await signUp(agent, email, undefined, type)
  return Object.assign(agent, { userId: body.user.id })
}

/** One of everything, each with a text that can be found again. Returns the recruiter and the job seeker. */
async function fillEverything() {
  const recruiter = await logIn('hr@acme.example', 'recruiter')
  const seeker = await logIn('asha@example.com', 'seeker')
  const userId = seeker.userId
  const content = { education: ['BCA-line'], experience: ['Intern-line'], projects: ['Quiz-line'], skills: [{ name: 'React', evidence: 'React-proof' }] }
  const company = await db.company.create({
    data: {
      userId: recruiter.userId, name: 'Acme', industry: 'Software', size: '11-50', city: 'Surat', about: 'About-acme', contactTitle: 'HR', contactEmail: 'work@acme.example',
      posts: { create: { title: 'Posted-job', description: 'Posted-text', type: 'job', workplace: 'office', lastDate: new Date() } },
    },
    include: { posts: true },
  })
  await db.profile.create({ data: { userId, phone: '+91 11111', college: 'DDU-college', publicSlug: 'asha-slug', publicShow: ['badges'] } })
  const resume = await db.resume.create({ data: { userId, fileName: 'Asha.pdf', filePath: 'secret-path.pdf', fileHash: 'h', parsedContent: content } })
  await db.resumeDraft.create({ data: { userId, name: 'For web jobs', content: { summary: 'Draft-summary', education: [], experience: [{ role: 'Draft-role', org: 'Draft-org' }], skills: ['Draft-skill'] } } })
  const job = await db.job.create({ data: { userId, title: 'Pasted-job', description: 'Pasted-text' } })
  await db.matchResult.create({ data: { resumeId: resume.id, jobId: job.id, score: 61.6, skillDetails: [], gaps: [{ skill: 'Docker', status: 'missing' }] } })
  await db.roadmap.create({ data: { userId, jobId: job.id, weeklyHours: 5, targetDate: new Date(), items: { create: { week: 1, topic: 'Docker', task: 'Task-text', estimatedHours: 2 } } } })
  const answer = { position: 1, skill: 'SQL', options: ['Option-a', 'Option-b', 'c', 'd'], chosenOption: 0, correctOption: 1, explanation: 'x' }
  const done = await db.interview.create({ data: { userId, jobId: job.id, status: 'completed', overallScore: 50, answers: { create: { ...answer, question: 'Question-done' } } } })
  await db.interview.create({ data: { userId, skill: 'SQL', answers: { create: { ...answer, question: 'Question-open', options: ['x', 'Spoiler', 'y', 'z'] } } } })
  await db.skillBadge.create({ data: { userId, skill: 'Badge-skill', percent: 90, interviewId: done.id } })
  await db.application.create({ data: { postId: company.posts[0].id, userId, resumeId: resume.id, name: 'Asha Verma', message: 'Please-hire-me', profile: content, score: 70, skillDetails: [], note: 'Private-note', stage: 'rejected', rejectReason: 'skills', stageNote: 'Decision-text',
    answers: [{ question: 'Start-when?', type: 'text', wanted: 'Wanted-answer', answer: 'Start-now' }], messages: { create: { fromRecruiter: false, text: 'Chat-text' } } } })
  await db.invitation.create({ data: { postId: company.posts[0].id, userId, message: 'Invite-text' } })
  const jobTest = { postId: company.posts[0].id, userId, total: 1, endsAt: new Date(), chosen: [0], questions: [{ skill: 'SQL', question: 'Job-question', options: ['Job-option', 'b', 'c', 'd'], correctOption: 1 }] }
  await db.jobTest.create({ data: jobTest })
  await db.feedback.create({ data: { userId, rating: 4, topic: 'idea', message: 'Feedback-text' } })
  await db.notification.create({ data: { userId, kind: 'jobs', dedupeKey: 'k', title: 'Bell-title', body: 'Bell-text' } })
  return { recruiter, seeker }
}

test('the copy has something from every part of the app', async () => {
  const { seeker } = await fillEverything()
  const { status, text, body } = await seeker.get('/api/users/me/export')
  expect(status).toBe(200)
  expect(body.sections.map(({ title }) => title)).toEqual([
    'Account and profile', 'Uploaded resumes', 'Resumes from the resume builder', 'Job descriptions and matches', 'Job applications', 'Skill tests of jobs', 'Invitations from companies',
    'Learning roadmaps', 'Practice tests', 'Skill badges', 'Feedback you sent', 'Notifications', 'Logins that are still open', 'Login history',
  ])
  for (const saved of [
    'asha@example.com', 'DDU-college', 'asha-slug', 'Asha.pdf', 'BCA-line', 'React-proof', 'Draft-summary', 'Draft-role · Draft-org', 'Draft-skill',
    'Pasted-text', '62% with Asha.pdf', 'Docker (missing)', 'Posted-job, Acme', 'Please-hire-me', 'Task-text', 'Question-done', 'Option-b',
    'Question-open', 'Badge-skill', 'Feedback-text', 'Bell-text', 'login_password',
    'A must-have skill was missing.', 'Decision-text', 'Start-when? Start-now', 'You: Chat-text', 'Invite-text', 'Job-question', 'Job-option',
  ]) expect(text).toContain(saved)
  // Fields that were never filled in are left out.
  expect(text).not.toContain('"Semester"')
})

test('the copy has no secrets, private notes or answers of an open test', async () => {
  const { seeker, recruiter } = await fillEverything()
  await seeker.post('/api/auth/two-factor/enable').send({ password: 'correct horse' })
  const secrets = [
    ...(await db.account.findMany()).map(({ password }) => password),
    ...(await db.session.findMany()).map(({ token }) => token),
    ...(await db.twoFactor.findMany()).flatMap(({ secret, backupCodes }) => [secret, backupCodes]),
    'Private-note', 'Wanted-answer', 'correctOption', 'Spoiler', 'secret-path.pdf',
  ]
  expect(secrets).toHaveLength(11)
  const copies = (await seeker.get('/api/users/me/export')).text + (await recruiter.get('/api/users/me/export')).text
  for (const secret of secrets) expect(copies).not.toContain(secret)
})

test('a recruiter gets their company and jobs, without the details of applicants', async () => {
  const { recruiter } = await fillEverything()
  const { text, body } = await recruiter.get('/api/users/me/export')
  expect(body.sections.map(({ title }) => title)).toEqual(['Account and profile', 'Company', 'Jobs you posted', 'Logins that are still open', 'Login history'])
  for (const saved of ['work@acme.example', 'About-acme', 'Posted-text']) expect(text).toContain(saved)
  expect(body.sections[2].items[0].rows).toContainEqual(['Applications received', 1])
  for (const theirs of ['Asha', 'Please-hire-me', 'Chat-text', 'Invite-text']) expect(text).not.toContain(theirs)
})

test('needs a login, works for a new account, and shows in the login history', async () => {
  expect((await request(app).get('/api/users/me/export')).status).toBe(401)
  const seeker = await logIn('new@example.com', 'seeker')
  expect((await seeker.get('/api/users/me/export')).body.sections).toHaveLength(3)
  expect((await seeker.get('/api/activity')).body.history[0].kind).toBe('data_copy')
})

// Fails when someone adds a table of user data and forgets this page. Two-factor holds only secrets.
test('every table that belongs to a user is in the copy', () => {
  const schema = readFileSync(new URL('../prisma/schema.prisma', import.meta.url), 'utf8')
  const [, fields] = schema.match(/model User \{([\s\S]*?)\n\}/)
  const tables = [...fields.matchAll(/^ {2}(\w+)\s+[A-Z]\w+(?:\[\]|\?)\s*$/gm)].map(([, name]) => name)
  expect(tables.length).toBeGreaterThan(12)
  const code = readFileSync(new URL('../src/modules/export/service.js', import.meta.url), 'utf8')
  for (const name of tables.filter((table) => table !== 'twoFactors')) expect(code).toMatch(new RegExp(`\\n      ${name}: `))
})
