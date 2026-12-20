import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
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

const DAY = 24 * 60 * 60 * 1000
const date = (days) => new Date(Date.now() + days * DAY).toISOString().slice(0, 10)

let createApp, database, db, app, uploads, recruiter, seeker

beforeAll(async () => {
  database = await startTestDatabase()
  uploads = await mkdtemp(join(tmpdir(), 'hiring-'))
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
  return Object.assign(agent, { userId: body.user.id, type: body.user.accountType })
}

beforeEach(async () => {
  await db.user.deleteMany()
  reply.mockReset()
  app = createApp()
  recruiter = await logIn('hr@acme.example', 'recruiter')
  seeker = await logIn('asha@example.com', 'seeker')
})

const COMPANY = {
  contact_name: 'Ravi Shah', contact_title: 'HR manager', contact_email: 'ravi@acme.example', contact_phone: '+91 98765 00000',
  name: 'Acme Software', website: 'acme.example.com', industry: 'Software', size: '11-50', city: 'Ahmedabad',
  about: 'We build billing software for small shops in Gujarat.',
}
const POST = {
  title: 'Junior web developer', type: 'job', workplace: 'office', city: 'Ahmedabad', pay_min: 20000, pay_max: 30000, pay_period: 'month',
  description: 'You will build screens for our billing software with React, and store its data in a MySQL database with the team.',
  openings: 2, last_date: date(30), education: 'BCA or similar', experience: 'fresher',
  skills: [{ name: 'React', importance: 'required' }, { name: 'SQL', importance: 'required' }, { name: 'Docker', importance: 'preferred' }],
}

const addCompany = (agent = recruiter, body = {}) => agent.put('/api/company').send({ ...COMPANY, ...body })
async function addPost(body = {}, agent = recruiter) {
  const { body: post, status } = await agent.post('/api/postings').send({ ...POST, ...body })
  expect(post).toMatchObject({ id: expect.any(Number) })
  expect(status).toBe(201)
  return post
}

/** A confirmed resume with a file. React is proven, SQL is only listed. */
async function addResume(agent = seeker, file = 'resume-1.pdf') {
  await writeFile(join(uploads, file), '%PDF-1.4 sample')
  const resume = await db.resume.create({
    data: {
      userId: agent.userId, fileName: 'Asha Verma.pdf', filePath: file, fileHash: file, confirmed: true,
      parsedContent: {
        education: ['BCA, DDU'], experience: [], skills: [],
        projects: ['Quiz app in React, see https://github.com/asha or mail asha@example.com, 98765 43210'],
      },
    },
  })
  await agent.put(`/api/resumes/${resume.id}`).send({
    confirmed: true,
    parsed: {
      ...resume.parsedContent,
      skills: [
        { name: 'React', category: 'frameworks', evidence: 'Quiz app in React, github.com/asha' },
        { name: 'SQL', category: 'databases', evidence: null },
      ],
    },
  })
  return resume.id
}

const apply = (postId, resumeId, agent = seeker, body = {}) =>
  agent.post(`/api/openings/${postId}/apply`).send({
    resume_id: resumeId, name: 'Asha Verma', phone: '+91 98765 43210', message: 'Call me on 9876543210.', agree: true, ...body,
  })

async function applied() {
  await addCompany()
  const post = await addPost()
  const resumeId = await addResume()
  const { body } = await apply(post.id, resumeId)
  return { post, resumeId, id: body.id }
}

const setStage = (id, stage, more = {}, agent = recruiter) => agent.patch(`/api/applicants/${id}/stage`).send({ stage, ...more })

test('each account has one type, and only its own pages', async () => {
  expect([recruiter.type, seeker.type]).toEqual(['recruiter', 'seeker'])
  for (const path of ['/api/resumes', '/api/dashboard', '/api/openings', '/api/applications', '/api/roadmaps', '/api/badges']) {
    const { status, body } = await recruiter.get(path)
    expect([path, status, body.detail]).toEqual([path, 403, 'This is only for job seekers.'])
  }
  for (const path of ['/api/company', '/api/postings', '/api/recruiter/dashboard', '/api/applicants/1']) {
    const { status, body } = await seeker.get(path)
    expect([path, status, body.detail]).toEqual([path, 403, 'This is only for recruiters.'])
    expect((await request(app).get(path)).status).toBe(401)
  }
  expect((await request(app).get('/api/openings')).status).toBe(401)
  // Both use the bell.
  expect((await recruiter.get('/api/notifications')).status).toBe(200)

  // The type cannot be changed, by asking or by signing up again with the same email.
  expect((await seeker.put('/api/users/me/account-type').send({ account_type: 'recruiter' })).status).toBe(409)
  await signUp(request.agent(app), 'asha@example.com', 'correct horse', 'recruiter')
  expect((await seeker.get('/api/auth/me')).body.user.accountType).toBe('seeker')
})

test('someone new from Google chooses their type once', async () => {
  await db.user.update({ where: { id: seeker.userId }, data: { accountType: null } })
  expect((await seeker.get('/api/auth/me')).body.user.accountType).toBeNull()
  const refused = await seeker.get('/api/resumes')
  expect([refused.status, refused.body.detail]).toEqual([403, 'Choose how you want to use SkillSetu first.'])
  expect((await seeker.get('/api/company')).status).toBe(403)

  expect((await seeker.put('/api/users/me/account-type').send({ account_type: 'admin' })).status).toBe(422)
  const { body } = await seeker.put('/api/users/me/account-type').send({ account_type: 'recruiter' })
  expect(body.user.accountType).toBe('recruiter')
  expect((await seeker.get('/api/company')).body).toEqual({ company: null })
  expect((await seeker.put('/api/users/me/account-type').send({ account_type: 'seeker' })).status).toBe(409)
  expect((await request(app).post('/api/auth/signup').send({ email: 'x@example.com', password: 'correct horse', account_type: 'admin' })).status).toBe(422)
})

test('a recruiter adds their company before anything else', async () => {
  for (const reply of [await recruiter.get('/api/postings'), await recruiter.post('/api/postings').send(POST), await recruiter.get('/api/recruiter/dashboard')]) {
    expect([reply.status, reply.body.detail]).toEqual([409, 'Add your company details first.'])
  }
  const { body } = await addCompany(recruiter, { verified: true })
  // Nobody can verify their own company.
  expect(body.company).toMatchObject({ name: 'Acme Software', website: 'https://acme.example.com', contact_name: 'Ravi Shah', verified: false, logo: null })
  expect((await recruiter.get('/api/auth/me')).body.user.name).toBe('Ravi Shah')
  expect((await recruiter.get('/api/company')).body).toEqual(body)

  for (const bad of [{ website: 'javascript:alert(1)' }, { logo: 'https://example.com/x.png' }, { contact_email: 'ravi' }, { about: 'Short' }, { size: 'huge' }, { name: ' ' }]) {
    expect([bad, (await addCompany(recruiter, bad)).status]).toEqual([bad, 422])
  }

  // "Verified" is for one name: after changing it, the company must be checked again.
  await db.company.updateMany({ data: { verified: true } })
  expect((await addCompany(recruiter, { city: 'Surat' })).body.company.verified).toBe(true)
  expect((await addCompany(recruiter, { name: 'Other name' })).body.company.verified).toBe(false)
})

test('posts, edits, pauses and deletes a job', async () => {
  await addCompany()
  const post = await addPost()
  expect(post).toMatchObject({ title: 'Junior web developer', status: 'open', accepting: true, pay_min: 20000, last_date: date(30) })
  expect(post.skills).toEqual([
    { name: 'React', importance: 'required' }, { name: 'SQL', importance: 'required' }, { name: 'Docker', importance: 'preferred' },
  ])
  const bad = [
    { last_date: date(-2) }, { last_date: date(500) }, { last_date: 'soon' }, { city: '' }, { pay_min: null }, { pay_min: 40000 }, { pay_min: -1 },
    { skills: [] }, { skills: [{ name: 'React', importance: 'preferred' }] }, { openings: 0 }, { description: 'Short' }, { type: 'x' },
  ]
  // Each problem is named, so the recruiter knows what to change.
  const named = [
    [{ title: '##' }, 'Enter a real job title, like Junior web developer.'],
    [{ description: `${POST.description} Call 98765 43210 to apply.` }, /^Remove the phone number or email/],
    [{ description: `${POST.description} Mail hr@acme.example today.` }, /^Remove the phone number or email/],
    [{ description: `${POST.description} A registration fee of 500 is needed.` }, /^Remove the request for money/],
    [{ skills: [...POST.skills, { name: 'react', importance: 'preferred' }] }, 'A skill is in the list twice. Remove one of them.'],
    [{ questions: [{ text: 'When can you start?', type: 'text' }, { text: 'When can you start?', type: 'text' }] }, 'A question is asked twice. Remove one of them.'],
    [{ pay_min: 15, pay_max: null }, 'That pay looks too low. Enter it in rupees, like 15000 a month.'],
    [{ pay_min: 2_000_000, pay_max: null }, 'That is more than ₹10 lakh a month. Did you mean a year?'],
  ]
  for (const [change, message] of named) {
    const { status, body } = await recruiter.post('/api/postings').send({ ...POST, ...change })
    expect([status, body.detail]).toEqual([422, expect.stringMatching(message)])
  }
  // Unpaid work and a yearly salary are fine.
  for (const fine of [{ pay_min: 0, pay_max: null }, { pay_min: 300000, pay_max: 500000, pay_period: 'year' }]) {
    expect([fine, (await recruiter.put(`/api/postings/${post.id}`).send({ ...POST, ...fine })).status]).toEqual([fine, 200])
  }
  for (const change of bad) {
    expect([change, (await recruiter.post('/api/postings').send({ ...POST, ...change })).status]).toEqual([change, 422])
  }
  expect((await addPost({ workplace: 'remote', pay_min: null, pay_max: null })).city).toBeNull()

  const edited = await recruiter.put(`/api/postings/${post.id}`).send({ ...POST, title: 'Web developer' })
  expect(edited.body.title).toBe('Web developer')
  expect((await seeker.get('/api/openings')).body.jobs).toHaveLength(2)
  await recruiter.patch(`/api/postings/${post.id}/status`).send({ status: 'paused' })
  expect((await seeker.get('/api/openings')).body.jobs).toHaveLength(1)
  expect((await seeker.get(`/api/openings/${post.id}`)).status).toBe(404)

  expect((await recruiter.delete(`/api/postings/${post.id}`)).status).toBe(200)
  const list = (await recruiter.get('/api/postings')).body
  expect(list).toHaveLength(1)
  expect(list[0].applicants).toEqual({ applied: 0, shortlisted: 0, interview: 0, selected: 0, rejected: 0, total: 0 })
})

test('a job stops taking applications after its last date', async () => {
  await addCompany()
  const post = await addPost()
  const resumeId = await addResume()
  await db.jobPost.update({ where: { id: post.id }, data: { lastDate: new Date(date(-2)) } })
  expect((await seeker.get('/api/openings')).body.jobs).toEqual([])
  expect((await apply(post.id, resumeId)).status).toBe(404)
  await recruiter.patch(`/api/postings/${post.id}/status`).send({ status: 'closed' })
  expect((await recruiter.patch(`/api/postings/${post.id}/status`).send({ status: 'open' })).status).toBe(409)
  // It can still be corrected without moving the date.
  expect((await recruiter.put(`/api/postings/${post.id}`).send({ ...POST, last_date: date(-2) })).status).toBe(200)
})

test('finds the skills in a description with the AI', async () => {
  reply.mockReturnValue({ title: null, skills: [{ name: 'React', importance: 'required' }] })
  const { body } = await recruiter.post('/api/postings/skills').send({ text: POST.description })
  expect(body).toEqual({ skills: [{ name: 'React', importance: 'required' }] })
  expect((await recruiter.post('/api/postings/skills').send({ text: 'Short' })).status).toBe(422)
})

test('job seekers find jobs with their score, without the contact details of the recruiter', async () => {
  await addCompany()
  const post = await addPost()
  await addPost({ title: '100% remote tester', type: 'internship', workplace: 'remote', skills: [{ name: 'Selenium', importance: 'required' }] })
  const before = (await seeker.get('/api/openings')).body
  expect(before).toMatchObject({ has_resume: false, jobs: [{ score: null }, { score: null }] })
  const resumeId = await addResume()

  const { body } = await seeker.get('/api/openings')
  // React proven (2 of 2), SQL only listed (1 of 2), Docker missing (0 of 1): 3 of 5.
  expect(body.jobs.map(({ title, score }) => [title, score])).toEqual([['100% remote tester', 0], ['Junior web developer', 60]])
  expect(JSON.stringify(body)).not.toMatch(/ravi|HR manager|00000/i)

  const titles = async (query) => (await seeker.get(`/api/openings?${query}`)).body.jobs.map(({ id }) => id === post.id)
  expect(await titles('q=sql')).toEqual([true])
  expect(await titles('q=acme')).toEqual([false, true])
  expect(await titles('q=100%25')).toEqual([false])
  expect(await titles('q=_')).toEqual([])
  expect(await titles('type=internship&workplace=remote')).toEqual([false])

  const one = (await seeker.get(`/api/openings/${post.id}?resume_id=${resumeId}`)).body
  expect(one).toMatchObject({ match: { resume_id: resumeId, score: 60 }, application: null, company: { name: 'Acme Software', verified: false } })
})

test('applies once, and the recruiter is told', async () => {
  await addCompany()
  const post = await addPost()
  const resumeId = await addResume()
  for (const bad of [{ agree: false }, { name: '' }, { name: 'asha@example.com' }, { phone: 'call me' }, { resume_id: undefined }]) {
    expect([bad, (await apply(post.id, resumeId, seeker, bad)).status]).toEqual([bad, 422])
  }
  const { status, body } = await apply(post.id, resumeId)
  expect(status).toBe(201)
  expect(body).toMatchObject({ title: 'Junior web developer', company: 'Acme Software', stage: 'applied', score: 60, contact: null })
  expect((await apply(post.id, resumeId)).status).toBe(409)
  expect((await seeker.get('/api/applications')).body).toEqual([body])

  // Someone else's resume, and one that is not confirmed.
  const other = await logIn('other@example.com', 'seeker')
  expect((await apply(post.id, resumeId, other)).status).toBe(404)
  const otherResume = await addResume(other, 'resume-2.pdf')
  await db.resume.update({ where: { id: otherResume }, data: { confirmed: false } })
  expect((await apply(post.id, otherResume, other)).status).toBe(404)

  const { items } = (await recruiter.get('/api/notifications')).body
  expect(items).toEqual([expect.objectContaining({ kind: 'applicant', body: 'Asha Verma applied for Junior web developer, with a match of 60%.', link: `postings/${post.id}` })])
})

test('the recruiter gets the resume file on applying, and email and phone only after shortlisting', async () => {
  const { post, id } = await applied()
  const secrets = /asha@example|43210|github\.com/i
  const hidden = [await recruiter.get(`/api/postings/${post.id}`), await recruiter.get(`/api/applicants/${id}`)]
  for (const { body, text } of hidden) {
    expect(text).not.toMatch(secrets)
    expect(body.applicants?.[0] ?? body).toMatchObject({ name: 'Asha Verma', score: 60, contact: null, projects: [expect.stringContaining('Quiz app in React')] })
  }
  const early = await recruiter.get(`/api/applicants/${id}/resume`)
  expect(early.status).toBe(200)
  expect(early.headers['content-disposition']).toContain('attachment; filename="Asha Verma.pdf"')

  const { body } = await setStage(id, 'shortlisted')
  expect(body.contact).toEqual({ email: 'asha@example.com', phone: '+91 98765 43210' })
  expect(body.message).toContain('9876543210')
  const file = await recruiter.get(`/api/applicants/${id}/resume`)
  expect(file.status).toBe(200)
  expect(file.headers['content-disposition']).toContain('attachment; filename="Asha Verma.pdf"')
  // The job seeker now knows who may contact them.
  expect((await seeker.get('/api/applications')).body[0].contact).toEqual({ name: 'Ravi Shah', title: 'HR manager', email: 'ravi@acme.example' })

  // After a "no", it is hidden again.
  const rejected = await setStage(id, 'rejected')
  expect(rejected.text).not.toMatch(secrets)
  // The file came with the application, so it stays.
  expect((await recruiter.get(`/api/applicants/${id}/resume`)).status).toBe(200)
})

test('nobody sees the applicants or jobs of another recruiter', async () => {
  const { post, id } = await applied()
  const other = await logIn('spy@other.example', 'recruiter')
  await addCompany(other, { name: 'Other' })
  const tries = [
    other.get(`/api/postings/${post.id}`), other.put(`/api/postings/${post.id}`).send(POST), other.delete(`/api/postings/${post.id}`),
    other.patch(`/api/postings/${post.id}/status`).send({ status: 'closed' }), other.get(`/api/applicants/${id}`),
    setStage(id, 'shortlisted', {}, other), other.put(`/api/applicants/${id}/note`).send({ note: 'x' }), other.get(`/api/applicants/${id}/resume`),
  ]
  for (const attempt of tries) expect((await attempt).status).toBe(404)
  expect((await other.get('/api/postings')).body).toEqual([])
  expect((await other.get('/api/recruiter/dashboard')).body).toMatchObject({ jobs: 0, stages: { applied: 0 }, new_applicants: [] })
  // Nor can a job seeker touch someone else's application.
  const stranger = await logIn('stranger@example.com', 'seeker')
  expect((await stranger.delete(`/api/applications/${id}`)).status).toBe(404)
})

test('moves an applicant through the stages and tells them', async () => {
  const { id } = await applied()
  expect((await setStage(id, 'hired')).status).toBe(422)
  expect((await setStage(id, 'interview')).status).toBe(422)
  expect((await setStage(id, 'interview', { interview_at: new Date(Date.now() - DAY).toISOString() })).status).toBe(422)

  await setStage(id, 'shortlisted')
  await setStage(id, 'shortlisted')
  const at = new Date(Date.now() + 3 * DAY).toISOString()
  await setStage(id, 'interview', { interview_at: at, interview_info: 'Google Meet, link by email' })
  expect((await seeker.get('/api/applications')).body[0]).toMatchObject({ stage: 'interview', interview_at: at, interview_info: 'Google Meet, link by email' })
  const dashboard = (await recruiter.get('/api/recruiter/dashboard')).body
  expect(dashboard).toMatchObject({ jobs: 1, open_jobs: 1, stages: { applied: 0, interview: 1 }, interviews: [{ id, name: 'Asha Verma', interview_at: at }] })

  // A new time is told again. Going back clears the interview.
  const later = new Date(Date.now() + 4 * DAY).toISOString()
  await setStage(id, 'interview', { interview_at: later })
  await setStage(id, 'selected')
  const { items } = (await seeker.get('/api/notifications')).body
  expect(items.map(({ title }) => title)).toEqual(['You are selected', 'You have an interview', 'You have an interview', 'You are shortlisted'])
  expect(items[0].link).toBe('applications')
  expect((await setStage(id, 'applied')).body).toMatchObject({ stage: 'applied', interview_at: null, contact: null })
})

test('the note of the recruiter stays private', async () => {
  const { post, id } = await applied()
  expect((await recruiter.put(`/api/applicants/${id}/note`).send({ note: 'Strong on React' })).body).toEqual({ note: 'Strong on React' })
  expect((await recruiter.get(`/api/applicants/${id}`)).body.note).toBe('Strong on React')
  for (const path of ['/api/applications', `/api/openings/${post.id}`]) expect((await seeker.get(path)).text).not.toContain('Strong on React')
})

test('a Verified badge counts, and new skills in the job score everyone again', async () => {
  await addCompany()
  const post = await addPost()
  const resumeId = await addResume()
  const quiz = await db.interview.create({ data: { userId: seeker.userId, skill: 'SQL', status: 'completed' } })
  await db.skillBadge.create({ data: { userId: seeker.userId, skill: 'SQL', percent: 90, interviewId: quiz.id } })
  const { body } = await apply(post.id, resumeId)
  expect(body.score).toBe(80)
  const [applicant] = (await recruiter.get(`/api/postings/${post.id}`)).body.applicants
  expect(applicant.badges).toEqual([{ skill: 'SQL', percent: 90 }])

  await recruiter.put(`/api/postings/${post.id}`).send({ ...POST, skills: [{ name: 'React', importance: 'required' }] })
  expect((await recruiter.get(`/api/applicants/${body.id}`)).body).toMatchObject({ score: 100, details: [{ skill: 'React' }] })
})

test('a job with applicants is closed, not deleted, and they can still see it', async () => {
  const { post } = await applied()
  expect((await recruiter.delete(`/api/postings/${post.id}`)).status).toBe(409)
  await recruiter.patch(`/api/postings/${post.id}/status`).send({ status: 'closed' })
  expect((await seeker.get(`/api/openings/${post.id}`)).body).toMatchObject({ accepting: false, application: { stage: 'applied' } })
})

test('withdrawing, or deleting the resume or account, takes the data away from the recruiter', async () => {
  const { post, resumeId, id } = await applied()
  await setStage(id, 'shortlisted')
  await seeker.delete(`/api/resumes/${resumeId}`)
  expect((await recruiter.get(`/api/applicants/${id}`)).body.resume_file).toBeNull()
  expect((await recruiter.get(`/api/applicants/${id}/resume`)).status).toBe(404)
  expect((await seeker.delete(`/api/applications/${id}`)).status).toBe(200)
  expect((await recruiter.get(`/api/applicants/${id}`)).status).toBe(404)

  const again = (await apply(post.id, await addResume(seeker, 'resume-3.pdf'))).body
  await setStage(again.id, 'rejected')
  expect((await seeker.delete(`/api/applications/${again.id}`)).status).toBe(409)
  await seeker.delete('/api/users/me')
  expect((await recruiter.get(`/api/postings/${post.id}`)).body.applicants).toEqual([])

  await recruiter.delete('/api/users/me')
  expect(await db.jobPost.count()).toBe(0)
})

test('several skills written as one are split, also in jobs saved before that', async () => {
  await addCompany()
  const post = await addPost({ skills: [{ name: 'HTML/CSS/JavaScript', importance: 'required' }, { name: 'CI/CD', importance: 'preferred' }] })
  expect(post.skills.map(({ name }) => name).sort()).toEqual(['CI/CD', 'CSS', 'HTML', 'JavaScript'])

  const old = await addPost({ title: 'React developer', skills: [{ name: 'React', importance: 'required' }] })
  const { body } = await apply(old.id, await addResume())
  const skill = await db.skill.create({ data: { name: 'React/SQL', category: 'other' } })
  await db.jobPostSkill.deleteMany({ where: { postId: old.id } })
  await db.jobPostSkill.create({ data: { postId: old.id, skillId: skill.id, required: true } })
  await db.application.update({ where: { id: body.id }, data: { score: 0, skillDetails: [{ skill: 'React/SQL', importance: 'required', value: 0 }] } })
  const [applicant] = (await recruiter.get(`/api/postings/${old.id}`)).body.applicants
  expect(applicant).toMatchObject({ score: 75, details: [{ skill: 'React' }, { skill: 'SQL' }] })

  const options = (await recruiter.get('/api/skill-options')).body
  expect(options).toContainEqual({ name: 'JavaScript', also: expect.arrayContaining(['JS']) })
})

const QUESTIONS = [
  { text: 'Can you work in Ahmedabad?', type: 'yesno', wanted: 'yes' },
  { text: 'When can you start?', type: 'text', wanted: 'yes' },
]

test('applicants answer the questions of a job, and do not see which answer is hoped for', async () => {
  await addCompany()
  for (const bad of [[{ text: '', type: 'text' }], [{ text: 'A?', type: 'x' }], Array(6).fill(QUESTIONS[0])]) {
    expect((await recruiter.post('/api/postings').send({ ...POST, questions: bad })).status).toBe(422)
  }
  const post = await addPost({ questions: QUESTIONS })
  expect(post.questions).toEqual([QUESTIONS[0], { ...QUESTIONS[1], wanted: null }])
  const shown = await seeker.get(`/api/openings/${post.id}`)
  expect(shown.body.questions).toEqual([{ text: QUESTIONS[0].text, type: 'yesno' }, { text: QUESTIONS[1].text, type: 'text' }])
  expect(shown.text).not.toContain('wanted')

  const resumeId = await addResume()
  for (const answers of [undefined, ['yes'], ['maybe', 'Now'], ['yes', ' '], ['yes', 'Now', 'More']]) {
    expect([answers, (await apply(post.id, resumeId, seeker, { answers })).status]).toEqual([answers, 422])
  }
  const { body } = await apply(post.id, resumeId, seeker, { answers: ['no', 'Next month, call 98765 43210'] })
  expect(JSON.stringify(body)).not.toContain('wanted')
  // Editing the questions later does not change what was answered.
  await recruiter.put(`/api/postings/${post.id}`).send({ ...POST, questions: [] })
  const { answers } = (await recruiter.get(`/api/applicants/${body.id}`)).body
  expect(answers).toEqual([
    { question: QUESTIONS[0].text, type: 'yesno', answer: 'no', fits: false },
    { question: QUESTIONS[1].text, type: 'text', answer: expect.stringContaining('Next month'), fits: null },
  ])
  expect(answers[1].answer).not.toContain('43210')
})

test('an applicant accepts an interview or asks for another time', async () => {
  const { id } = await applied()
  const send = (body, agent = seeker) => agent.post(`/api/applications/${id}/interview-reply`).send(body)
  expect((await send({ reply: 'accept' })).status).toBe(409)
  const at = new Date(Date.now() + 3 * DAY).toISOString()
  await setStage(id, 'interview', { interview_at: at })
  expect((await send({ reply: 'change' })).status).toBe(422)
  expect((await send({ reply: 'accept' }, await logIn('stranger@example.com', 'seeker'))).status).toBe(404)
  expect((await send({ reply: 'change', note: 'After 4 pm' })).body).toMatchObject({ interview_reply: 'change', interview_reply_note: 'After 4 pm' })
  expect((await recruiter.get(`/api/applicants/${id}`)).body).toMatchObject({ interview_reply: 'change', interview_reply_note: 'After 4 pm' })

  // A new time needs a new reply.
  await setStage(id, 'interview', { interview_at: new Date(Date.now() + 4 * DAY).toISOString() })
  expect((await seeker.get('/api/applications')).body[0].interview_reply).toBeNull()
  await send({ reply: 'accept' })
  expect((await recruiter.get('/api/recruiter/dashboard')).body.interviews[0].interview_reply).toBe('accept')
  const { items } = (await recruiter.get('/api/notifications')).body
  expect(items.map(({ title, link }) => [title, link]).slice(0, 2)).toEqual([
    ['Interview confirmed', `applicants/${id}`], ['Another interview time, please', `applicants/${id}`],
  ])
  await db.application.update({ where: { id }, data: { interviewAt: new Date(Date.now() - DAY) } })
  expect((await send({ reply: 'accept' })).status).toBe(409)
})

test('a rejected applicant sees why and what to learn, and the message goes away with the decision', async () => {
  const { id } = await applied()
  expect((await setStage(id, 'rejected', { reason: 'ugly' })).status).toBe(422)
  await setStage(id, 'rejected', { reason: 'skills', message: 'Please apply again after learning Docker.' })
  const mine = async () => (await seeker.get('/api/applications')).body[0]
  expect(await mine()).toMatchObject({
    decision: { reason: 'A must-have skill was missing.', message: 'Please apply again after learning Docker.' }, missing: ['SQL', 'Docker'],
  })
  expect((await seeker.get('/api/notifications')).body.items[0].body).toContain('A must-have skill was missing.')
  await setStage(id, 'shortlisted', { message: 'x' })
  expect((await mine()).decision).toEqual({ reason: null, message: null })
})

test('the recruiter saves message templates', async () => {
  await addCompany()
  const save = (body) => recruiter.put('/api/company/templates').send(body)
  expect((await save({ kind: 'x', text: 'Hi' })).status).toBe(422)
  await save({ kind: 'rejected', text: 'Dear {name}' })
  expect((await save({ kind: 'selected', text: 'Welcome' })).body.templates).toEqual({ rejected: 'Dear {name}', selected: 'Welcome' })
  expect((await save({ kind: 'rejected', text: '' })).body.templates).toEqual({ selected: 'Welcome' })
  // Saving the company keeps them, and job seekers never see them.
  expect((await addCompany()).body.company.templates).toEqual({ selected: 'Welcome' })
  const post = await addPost()
  expect((await seeker.get(`/api/openings/${post.id}`)).text).not.toContain('Welcome')
})

test('the charts count how far applicants got and what they lack', async () => {
  const { post, id } = await applied()
  await setStage(id, 'interview', { interview_at: new Date(Date.now() + DAY).toISOString() })
  await setStage(id, 'rejected')
  const { charts } = (await recruiter.get('/api/recruiter/dashboard')).body
  expect(charts).toEqual({
    reached: [{ stage: 'applied', count: 1 }, { stage: 'shortlisted', count: 1 }, { stage: 'interview', count: 1 }, { stage: 'selected', count: 0 }],
    jobs: [{ id: post.id, title: 'Junior web developer', applicants: 1 }],
    gaps: [{ skill: 'Docker', missing: 1, asked: 1 }],
    days: expect.any(Array),
    scores: [{ band: 'good', count: 0 }, { band: 'warn', count: 1 }, { band: 'bad', count: 0 }],
  })
  // Today's application is in the last of the 14 days.
  expect(charts.days).toHaveLength(14)
  expect(charts.days.at(-1)).toEqual({ day: new Date().toISOString().slice(0, 10), count: 1 })
  expect(charts.days.slice(0, -1).every(({ count }) => count === 0)).toBe(true)
})

// The correct option always has the text "Right".
const writeTest = (data) => ({
  questions: JSON.parse(data).skills.map(({ number, skill }) => ({
    number, question: `${skill}?`, options: ['Right', 'Wrong 1', 'Wrong 2', 'Wrong 3'], answer: 1, explanation: 'Secret reason',
  })),
})

test('a skill test has one try, a time limit and no answers in it', async () => {
  reply.mockImplementation(writeTest)
  await addCompany()
  const post = await addPost({ has_test: true })
  const resumeId = await addResume()
  const { body: application } = await apply(post.id, resumeId)
  expect(application.test).toEqual({ state: 'waiting', percent: null })
  const path = `/api/applications/${application.id}/test`
  expect((await seeker.get(path)).body).toEqual({ title: POST.title, minutes: 15, started: false, result: null })
  expect((await seeker.put(path).send({ chosen: Array(10).fill(null) })).status).toBe(404)

  // Two starts at the same moment make one test.
  const [first, second] = await Promise.all([seeker.post(path), seeker.post(path)])
  expect(first.body.questions).toEqual(second.body.questions)
  expect(first.text).not.toMatch(/correct|Secret|explanation/i)
  expect(first.body.questions).toHaveLength(10)
  // Only the must-have skills are asked.
  expect(new Set(first.body.questions.map(({ skill }) => skill))).toEqual(new Set(['React', 'SQL']))
  const chosen = first.body.questions.map(({ options }, i) => (i < 7 ? options.indexOf('Right') : null))
  expect((await seeker.put(path).send({ chosen: [9], leaves: 0 })).status).toBe(422)
  expect((await seeker.put(path).send({ chosen, leaves: 2 })).body).toEqual({ result: null })
  // Going on after a refresh keeps the answers. The recruiter sees nothing until it is done.
  expect((await seeker.post(path)).body).toMatchObject({ chosen, leaves: 2 })
  expect((await recruiter.get(`/api/applicants/${application.id}`)).body.test).toBeNull()

  expect((await seeker.put(path).send({ chosen, leaves: 0, finish: true })).body).toEqual({ result: { percent: 70, correct: 7, total: 10 } })
  // Too late to change anything, also by applying again.
  expect((await seeker.put(path).send({ chosen: Array(10).fill(0), finish: true })).body.result.percent).toBe(70)
  expect((await recruiter.get(`/api/postings/${post.id}`)).body.applicants[0].test).toEqual({ percent: 70, correct: 7, total: 10, leaves: 2 })
  await seeker.delete(`/api/applications/${application.id}`)
  const again = (await apply(post.id, resumeId)).body
  expect(again.test).toEqual({ state: 'done', percent: 70 })
  expect((await seeker.post(`/api/applications/${again.id}/test`)).body).not.toHaveProperty('questions')
  expect((await (await logIn('stranger@example.com', 'seeker')).post(path)).status).toBe(404)
})

test('a skill test ends when its time is over', async () => {
  reply.mockImplementation(writeTest)
  const { post, id } = await applied()
  const path = `/api/applications/${id}/test`
  expect((await seeker.post(path)).status).toBe(404)
  await recruiter.put(`/api/postings/${post.id}`).send({ ...POST, has_test: true })
  const { questions } = (await seeker.post(path)).body
  const chosen = questions.map(({ options }) => options.indexOf('Right'))
  await seeker.put(path).send({ chosen: chosen.map((option, i) => (i < 2 ? option : null)) })
  await db.jobTest.updateMany({ data: { endsAt: new Date(Date.now() - 60_000) } })
  expect((await seeker.put(path).send({ chosen, finish: true })).body.result.percent).toBe(20)
  expect((await seeker.get('/api/applications')).body[0].test).toEqual({ state: 'done', percent: 20 })
})

test('suggested candidates chose to be found, stay anonymous and can be invited once', async () => {
  await addCompany()
  const post = await addPost()
  const resumeId = await addResume()
  const path = `/api/postings/${post.id}/candidates`
  const candidates = async () => (await recruiter.get(path)).body.candidates
  expect((await seeker.get('/api/users/me/visibility')).body).toEqual({ open: false })
  expect(await candidates()).toEqual([])

  expect((await seeker.put('/api/users/me/visibility').send({ open: 'yes' })).status).toBe(422)
  expect((await seeker.put('/api/users/me/visibility').send({ open: true })).body).toEqual({ open: true })
  const { text, body } = await recruiter.get(path)
  expect(text).not.toMatch(/asha|github|quiz app|evidence|DDU/i)
  const [{ code, ...candidate }] = body.candidates
  expect(candidate).toMatchObject({ score: 60, invitation: null })
  expect(Object.keys(candidate).sort()).toEqual(['details', 'invitation', 'score'])
  expect(code).toMatch(/^[0-9a-f]{16}$/)

  // The code is different on another job, and useless to another recruiter.
  const other = await addPost({ title: 'Web developer intern' })
  expect((await recruiter.get(`/api/postings/${other.id}/candidates`)).body.candidates[0].code).not.toBe(code)
  expect((await recruiter.post(`/api/postings/${other.id}/candidates/${code}/invite`).send({})).status).toBe(404)
  const spy = await logIn('spy@other.example', 'recruiter')
  expect((await spy.get(path)).status).toBe(404)
  expect((await spy.post(`${path}/${code}/invite`).send({})).status).toBe(404)

  const invited = await recruiter.post(`${path}/${code}/invite`).send({ message: 'We like your React skills.' })
  expect([invited.status, invited.body]).toEqual([201, { invitation: 'sent' }])
  expect((await recruiter.post(`${path}/${code}/invite`).send({})).status).toBe(409)
  expect((await candidates())[0].invitation).toBe('sent')
  expect((await seeker.get('/api/notifications')).body.items[0]).toMatchObject({ kind: 'invite', link: 'applications' })
  const [invitation] = (await seeker.get('/api/invitations')).body
  expect(invitation).toMatchObject({ message: 'We like your React skills.', job: { id: post.id, company: { name: 'Acme Software' } } })

  expect((await spy.get('/api/invitations')).status).toBe(403)
  const stranger = await logIn('stranger@example.com', 'seeker')
  expect((await stranger.post(`/api/invitations/${invitation.id}/decline`)).status).toBe(404)
  await seeker.post(`/api/invitations/${invitation.id}/decline`)
  expect((await seeker.get('/api/invitations')).body).toEqual([])
  expect((await candidates())[0].invitation).toBe('declined')
  expect((await recruiter.post(`${path}/${code}/invite`).send({})).status).toBe(409)

  // After applying they are an applicant, and no longer a candidate.
  const { body: application } = await apply(post.id, resumeId)
  expect((await recruiter.get(`/api/applicants/${application.id}`)).body.invited).toBe(true)
  expect(await candidates()).toEqual([])
  // Turning it off hides them everywhere.
  await seeker.put('/api/users/me/visibility').send({ open: false })
  expect((await recruiter.get(`/api/postings/${other.id}/candidates`)).body.candidates).toEqual([])
})

test('chat opens after shortlisting and closes after a rejection', async () => {
  const { id } = await applied()
  const theirs = `/api/applicants/${id}/messages`
  const mine = `/api/applications/${id}/messages`
  expect((await recruiter.post(theirs).send({ text: 'Hi' })).status).toBe(409)
  expect((await seeker.post(mine).send({ text: 'Hi' })).status).toBe(409)
  expect((await seeker.get('/api/applications')).body[0].chat).toBe(false)

  await setStage(id, 'shortlisted')
  expect((await recruiter.post(theirs).send({ text: ' ' })).status).toBe(422)
  expect((await recruiter.post(theirs).send({ text: 'Can you join on Monday?' })).body).toMatchObject({ mine: true, text: 'Can you join on Monday?' })
  await recruiter.post(theirs).send({ text: 'At 10 am.' })
  // Two messages, one notification.
  expect((await seeker.get('/api/notifications')).body.items.filter(({ kind }) => kind === 'message')).toHaveLength(1)
  expect((await seeker.get('/api/applications')).body[0]).toMatchObject({ unread: 2, chat: true })
  expect((await seeker.get(mine)).body).toMatchObject({ open: true, messages: [{ mine: false }, { mine: false, text: 'At 10 am.' }] })
  expect((await seeker.get('/api/applications')).body[0].unread).toBe(0)

  await seeker.post(mine).send({ text: 'Yes, call 98765 43210.' })
  expect((await recruiter.get(`/api/applicants/${id}`)).body.unread).toBe(1)
  expect((await recruiter.get('/api/notifications')).body.items[0]).toMatchObject({ kind: 'message', link: `applicants/${id}` })
  for (const [agent, path] of [[await logIn('spy@other.example', 'recruiter'), theirs], [await logIn('stranger@example.com', 'seeker'), mine]]) {
    expect((await agent.get(path)).status).toBe(404)
    expect((await agent.post(path).send({ text: 'Hi' })).status).toBe(404)
  }

  await setStage(id, 'rejected')
  expect((await recruiter.get(theirs)).body).toEqual({ open: false, messages: [] })
  expect((await seeker.get(mine)).body).toMatchObject({ open: false, messages: expect.any(Array) })
  expect((await seeker.get('/api/applications')).body[0].chat).toBe(true)
  expect((await seeker.post(mine).send({ text: 'Why?' })).status).toBe(409)
})

// India time: `days` from today, at "hh:mm".
const india = (days, time) => {
  const day = new Date(Date.now() + days * DAY).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' })
  return new Date(`${day}T${time}:00+05:30`)
}

/** Runs `check`, and returns what it printed as emails (tests have no email server). */
async function emailsOf(check) {
  const log = vi.spyOn(console, 'log').mockImplementation(() => {})
  try {
    await check()
    return log.mock.calls.flat().join('\n')
  } finally {
    log.mockRestore()
  }
}

test('job seekers get one email a week about new jobs that match their skills, unless they turn it off', async () => {
  const { alertNewJobs } = await import('../src/modules/notifications/checks.js')
  await addCompany()
  await addPost()
  await addPost({ title: 'Docker engineer', skills: [{ name: 'Docker', importance: 'required' }] })
  await addResume()
  // Not at night.
  expect(await alertNewJobs(india(0, '23:00'))).toBe(0)

  const now = india(0, '11:00')
  const emails = await emailsOf(() => alertNewJobs(now))
  expect(emails).toContain('Email to asha@example.com')
  expect(emails).toContain('1 new job matches your skills this week')
  expect(emails).toContain('Junior web developer at Acme Software (60% match)')
  expect(emails).not.toContain('Docker engineer')
  expect(emails).toContain('job alerts are on')
  const [note] = await db.notification.findMany({ where: { userId: seeker.userId } })
  expect(note).toMatchObject({ kind: 'alert', link: 'openings' })
  // Once a week.
  expect(await alertNewJobs(now)).toBe(0)

  await db.notification.deleteMany()
  expect((await seeker.put('/api/notifications/settings').send({ jobAlerts: false })).body).toEqual({ byEmail: false, jobAlerts: false })
  expect((await seeker.get('/api/notifications')).body.jobAlerts).toBe(false)
  expect(await alertNewJobs(now)).toBe(0)
})

test('reminds the job seeker and the recruiter of an interview the day before and on the morning', async () => {
  const { remindInterviews } = await import('../src/modules/notifications/checks.js')
  const { id } = await applied()
  const at = india(2, '10:00')
  await setStage(id, 'interview', { interview_at: at.toISOString(), interview_info: 'Google Meet, link by email' })
  // Invited long ago, so the reminders are due.
  await db.application.update({ where: { id }, data: { stageAt: new Date(Date.now() - 2 * DAY) } })
  await db.notification.deleteMany()

  // Not before 9 am the day before.
  expect(await remindInterviews(india(1, '08:00'))).toBe(0)
  // Invited an hour ago: only the recruiter is reminded, the job seeker just got the invitation.
  await db.application.update({ where: { id }, data: { stageAt: india(1, '08:30') } })
  expect(await remindInterviews(india(1, '09:30'))).toBe(1)
  expect(await db.notification.findMany({ where: { userId: seeker.userId } })).toEqual([])
  await db.notification.deleteMany()
  await db.application.update({ where: { id }, data: { stageAt: new Date(Date.now() - 2 * DAY) } })
  const dayBefore = await emailsOf(() => remindInterviews(india(1, '09:30')))
  expect(dayBefore).toContain('Email to asha@example.com')
  expect(dayBefore).toMatch(/Your interview is tomorrow\n\nJunior web developer at Acme Software, tomorrow at 10:00 am \(India time\)\. Good luck! Details: Google Meet, link by email/)
  expect(dayBefore).toContain('Email to hr@acme.example')
  expect(dayBefore).toContain('You have an interview tomorrow\n\n10:00 am: Asha Verma, Junior web developer (India time).')
  expect(dayBefore).toContain('because you have an interview on SkillSetu')
  // Once.
  expect(await remindInterviews(india(1, '15:00'))).toBe(0)

  const morning = await emailsOf(() => remindInterviews(india(2, '07:10')))
  expect(morning).toContain('Your interview is today')
  expect(morning).toContain('You have an interview today')

  // A new time brings new reminders. After asking for another time, only the recruiter gets one.
  const later = india(2, '16:00')
  await setStage(id, 'interview', { interview_at: later.toISOString(), interview_info: 'Office, floor 2' })
  await db.application.update({ where: { id }, data: { stageAt: new Date(Date.now() - 2 * DAY), interviewReply: 'change' } })
  await db.notification.deleteMany({ where: { kind: 'interviews' } })
  const changed = await emailsOf(() => remindInterviews(india(2, '09:00')))
  expect(changed).not.toContain('Email to asha@example.com')
  expect(changed).toContain('4:00 pm: Asha Verma, Junior web developer (asked for another time)')
})
