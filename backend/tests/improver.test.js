import request from 'supertest'
import { afterAll, beforeAll, beforeEach, expect, test, vi } from 'vitest'
import { startTestDatabase } from './database.js'
import { signUp } from './users.js'

// The AI is replaced, so tests use no tokens.
const generate = vi.hoisted(() => vi.fn())
vi.mock('../src/core/llm.js', async (original) => ({ ...(await original()), generate }))

const PARSED = {
  education: ['BCA, 2027'],
  experience: ['Worked on website for college fest, mail me at asha@example.com', 'Helped with data entry'],
  projects: ['Built a React quiz app used by 200 students'],
  skills: [
    { name: 'HTML', category: 'technical', evidence: null },
    { name: 'React', category: 'technical', evidence: 'Quiz app' },
    { name: 'SQL', category: 'technical', evidence: null },
  ],
}

let createApp, orderSkills, database, db, app, browser, match

beforeAll(async () => {
  database = await startTestDatabase()
  process.env.DATABASE_URL = database.url
  ;({ createApp } = await import('../src/app.js'))
  ;({ db } = await import('../src/core/db.js'))
  ;({ orderSkills } = await import('../src/modules/improver/writer.js'))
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

async function createMatch(userId, parsedContent = PARSED) {
  const resume = await db.resume.create({
    data: { userId, fileName: 'a.pdf', filePath: 'a.pdf', fileHash: String(Math.random()), confirmed: true, parsedContent },
  })
  const sql = await db.skill.upsert({ where: { name: 'SQL' }, update: {}, create: { name: 'SQL', category: 'technical' } })
  const react = await db.skill.upsert({ where: { name: 'React' }, update: {}, create: { name: 'React', category: 'technical' } })
  const job = await db.job.create({
    data: {
      userId,
      title: 'Web developer',
      description: 'We build websites. Email jobs@shop.example to apply. You know React and SQL.',
      skills: { create: [{ skillId: sql.id, required: true }, { skillId: react.id, required: false }] },
    },
  })
  return db.matchResult.create({ data: { resumeId: resume.id, jobId: job.id, score: 60, skillDetails: [], gaps: [] } })
}

beforeEach(async () => {
  await db.user.deleteMany()
  generate.mockReset()
  app = createApp()
  browser = await logIn('asha@example.com')
  match = await createMatch(browser.userId)
})

const sentData = () => JSON.parse(generate.mock.calls.at(-1)[2])

test('suggests better wording for weak lines, and says where each line is', async () => {
  generate.mockResolvedValue({
    suggestions: [
      { number: 1, better: 'Built the college fest website with [number of] pages', why: 'Starts with an action verb.' },
      { number: 1, better: 'A second answer for the same line', why: 'Duplicate.' },
      { number: 2, better: 'Helped with data entry', why: 'Unchanged, so it is left out.' },
      { number: 9, better: 'No such line', why: 'Left out.' },
    ],
  })
  const { status, body } = await browser.post(`/api/matches/${match.id}/rewrite`)
  expect(status).toBe(200)
  expect(body.suggestions).toEqual([
    {
      section: 'experience',
      index: 0,
      original: PARSED.experience[0],
      better: 'Built the college fest website with [number of] pages',
      why: 'Starts with an action verb.',
    },
  ])
  const data = sentData()
  expect(data.job).toEqual({ title: 'Web developer', skills: expect.arrayContaining([{ name: 'SQL', importance: 'required' }]) })
  expect(data.lines.map((l) => l.number)).toEqual([1, 2, 3])
  // Contact details never reach the AI.
  expect(JSON.stringify(data)).not.toContain('asha@example.com')
  expect(generate.mock.calls.at(-1)[0]).toBe('improve')
})

test('tailors the resume: the job skills first, every line once, nothing new', async () => {
  generate.mockResolvedValue({
    summary: ' Web developer who built a React quiz app. ',
    lines: [
      { number: 3, text: 'Built a React quiz app used by 200 students' },
      { number: 1, text: 'Built the college fest website' },
      { number: 3, text: 'A repeat of line 3' },
    ],
  })
  const { body } = await browser.post(`/api/matches/${match.id}/tailor`)
  expect(body).toEqual({
    summary: 'Web developer who built a React quiz app.',
    skills: [{ name: 'SQL', forJob: true }, { name: 'React', forJob: true }, { name: 'HTML', forJob: false }],
    // Line 2 was left out by the AI, so it keeps its own words.
    experience: ['Built the college fest website', 'Helped with data entry'],
    projects: ['Built a React quiz app used by 200 students'],
    education: ['BCA, 2027'],
  })
})

test('writes a cover letter from the resume and the job ad, without the name or emails', async () => {
  generate.mockResolvedValue({ letter: 'Dear Hiring Manager,\n\n\n\nI would like to apply.\n\nYours sincerely,\n[Your name]\n' })
  const { body } = await browser.post(`/api/matches/${match.id}/cover-letter`)
  expect(body.letter).toBe('Dear Hiring Manager,\n\nI would like to apply.\n\nYours sincerely,\n[Your name]')
  const data = sentData()
  expect(data.job.description).toContain('We build websites.')
  expect(data.resume.skills).toContain('React: Quiz app')
  expect(JSON.stringify(data)).not.toMatch(/asha@example\.com|jobs@shop\.example/)
})

test("only the owner can use a match, and a resume needs details first", async () => {
  const other = await logIn('ravi@example.com')
  for (const path of ['rewrite', 'tailor', 'cover-letter']) {
    expect((await other.post(`/api/matches/${match.id}/${path}`)).status).toBe(404)
  }
  const empty = await createMatch(browser.userId, null)
  const { status, body } = await browser.post(`/api/matches/${empty.id}/tailor`)
  expect(status).toBe(409)
  expect(body.detail).toBe('This resume has no details yet. Check and confirm it first.')

  const noLines = await createMatch(browser.userId, { ...PARSED, experience: [], projects: [''] })
  const reply = await browser.post(`/api/matches/${noLines.id}/rewrite`)
  expect(reply.status).toBe(422)
  expect(generate).not.toHaveBeenCalled()
})

test('a match says which resume it used', async () => {
  const { body } = await browser.get(`/api/matches/${match.id}/gaps`)
  expect(body.resume_id).toBe(match.resumeId)
})

test('orders skills: required for the job, then preferred, then the rest', () => {
  const skills = ['Excel', 'react', 'SQL', 'Git'].map((name) => ({ name }))
  const job = [{ name: 'React', required: false }, { name: 'sql', required: true }]
  expect(orderSkills(skills, job)).toEqual([
    { name: 'SQL', forJob: true },
    { name: 'react', forJob: true },
    { name: 'Excel', forJob: false },
    { name: 'Git', forJob: false },
  ])
})

test('finds the job skills the resume does not show, as whole words', async () => {
  const { unshownSkills, claims } = await import('../src/modules/improver/writer.js')
  const job = { skills: [{ name: 'React' }, { name: 'SQL' }, { name: 'Git' }, { name: 'C++' }] }
  // MySQL shows SQL; Git and C++ are nowhere.
  const parsed = { ...PARSED, skills: [...PARSED.skills, { name: 'MySQL', evidence: null }] }
  expect(unshownSkills(parsed, job)).toEqual(['Git', 'C++'])
  expect(claims('I use Git and C++ daily.', ['Git', 'C++'])).toEqual(['Git', 'C++'])
  expect(claims('My GitHub page, and C# work.', ['Git', 'C++'])).toEqual([])
})

test('a reply that claims a skill the resume does not show is refused, and the next one is used', async () => {
  // Like the real AI helper: each reply is checked, and a refused one moves on to the next model.
  const replies = [
    { letter: `Dear Hiring Manager,\n\nI use Git every day. ${'Word '.repeat(90)}\n\nYours sincerely,\n[Your name]` },
    { letter: `Dear Hiring Manager,\n\nI built a React quiz app. ${'Word '.repeat(90)}\n\nYours sincerely,\n[Your name]` },
  ]
  generate.mockImplementation(async (task, instructions, data, schema) => {
    for (const reply of replies) {
      const checked = schema.safeParse(reply)
      if (checked.success) return checked.data
    }
    throw new Error('No usable reply.')
  })
  const job = await db.job.findFirst({ where: { userId: browser.userId } })
  const git = await db.skill.upsert({ where: { name: 'Git' }, update: {}, create: { name: 'Git', category: 'tools' } })
  await db.jobSkill.create({ data: { jobId: job.id, skillId: git.id, required: false } })
  const { body } = await browser.post(`/api/matches/${match.id}/cover-letter`)
  expect(body.letter).toContain('I built a React quiz app.')
  expect(body.letter).not.toContain('Git')

  // Better wording leaves out a line that claims Git.
  generate.mockReset().mockResolvedValue({
    suggestions: [
      { number: 1, better: 'Built the college fest website and managed it with Git', why: 'x' },
      { number: 2, better: 'Entered [number of] records into the college database', why: 'y' },
    ],
  })
  const { body: rewrite } = await browser.post(`/api/matches/${match.id}/rewrite`)
  expect(rewrite.suggestions.map((s) => s.better)).toEqual(['Entered [number of] records into the college database'])
})

test('knows a student from the education year, and refuses a letter that calls them a graduate', async () => {
  const { stillStudying } = await import('../src/modules/improver/writer.js')
  expect(stillStudying({ education: ['BCA, 2027'] }, 2026)).toBe(true)
  expect(stillStudying({ education: ['BCA, 2019 - 2022'] }, 2026)).toBe(false)
  const long = `${'Word '.repeat(90)}\n\nYours sincerely,\n[Your name]`
  const replies = [{ letter: `As a recent BCA graduate, I apply. ${long}` }, { letter: `As a BCA student, I apply. ${long}` }]
  generate.mockImplementation(async (task, instructions, data, schema) => replies.map((r) => schema.safeParse(r)).find((r) => r.success).data)
  const student = await createMatch(browser.userId, { ...PARSED, education: [`BCA, ${new Date().getFullYear() + 1}`] })
  const { body } = await browser.post(`/api/matches/${student.id}/cover-letter`)
  expect(body.letter).toMatch(/^As a BCA student/)
  expect(sentData().still_studying).toBe(true)
})

test('a letter that stops halfway is not used, and a student may say when they will graduate', async () => {
  const letter = (text) => ({ letter: `Dear Hiring Manager,\n\n${text} ${'Word '.repeat(90)}\n\nYours sincerely,\n[Your name]` })
  generate.mockResolvedValue(letter('Hello.'))
  await browser.post(`/api/matches/${match.id}/cover-letter`)
  const schema = generate.mock.calls[0][3]
  expect(schema.safeParse(letter('I will graduate in 2099.')).success).toBe(true)
  expect(schema.safeParse({ letter: `Dear Hiring Manager,\n\n${'Word '.repeat(90)}and this web-based tool` }).success).toBe(false)
})
