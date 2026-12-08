import { mkdtemp, readdir, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import JSZip from 'jszip'
import request from 'supertest'
import { afterAll, beforeAll, beforeEach, expect, test, vi } from 'vitest'
import { startTestDatabase } from './database.js'

// The AI is replaced, so tests use no tokens.
const generate = vi.hoisted(() => vi.fn())
vi.mock('../src/core/llm.js', async (original) => ({ ...(await original()), generate }))

const LINES = [
  'Asha Patel',
  'asha@example.com | +91 98765 43210 | github.com/asha',
  'Skills: Python, SQL',
  'Built a library website with React in 2019 - 2023',
]
const found = [
  { name: 'Python', evidence: null },
  { name: 'React', evidence: 'Built a library website with React in 2019 - 2023' },
  { name: 'python', evidence: null },
  { name: 'SQL', evidence: 'Ran the database of a large bank' },
]
const checked = [
  { name: 'Python', evidence: null },
  { name: 'React', evidence: 'Built a library website with React in 2019 - 2023' },
  // The quote is not in the resume, so it is dropped.
  { name: 'SQL', evidence: null },
]

function makePdf(lines) {
  const text = lines.map((line) => `(${line}) Tj 0 -20 Td`).join(' ')
  const stream = `BT /F1 12 Tf 50 750 Td ${text} ET`
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>',
    `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
  ]
  let pdf = '%PDF-1.4\n'
  const offsets = objects.map((object, i) => {
    const offset = pdf.length
    pdf += `${i + 1} 0 obj\n${object}\nendobj\n`
    return `${String(offset).padStart(10, '0')} 00000 n \n`
  })
  const start = pdf.length
  pdf += `xref\n0 6\n0000000000 65535 f \n${offsets.join('')}`
  return Buffer.from(`${pdf}trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${start}\n%%EOF`)
}

function makeDocx(lines) {
  const zip = new JSZip()
  const types = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml'
  const office = 'http://schemas.openxmlformats.org'
  zip.file(
    '[Content_Types].xml',
    `<Types xmlns="${office}/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Override PartName="/word/document.xml" ContentType="${types}"/></Types>`,
  )
  zip.file(
    '_rels/.rels',
    `<Relationships xmlns="${office}/package/2006/relationships"><Relationship Id="r1" Type="${office}/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>`,
  )
  const body = lines.map((line) => `<w:p><w:r><w:t>${line}</w:t></w:r></w:p>`).join('')
  zip.file(
    'word/document.xml',
    `<w:document xmlns:w="${office}/wordprocessingml/2006/main"><w:body>${body}</w:body></w:document>`,
  )
  return zip.generateAsync({ type: 'nodebuffer' })
}

const pdf = makePdf(LINES)
let createApp, removePersonalDetails, database, db, uploads, browser

beforeAll(async () => {
  database = await startTestDatabase()
  uploads = await mkdtemp(join(tmpdir(), 'skillbridge-test-'))
  // Set before loading the app, so it can only use the test database and folder.
  process.env.DATABASE_URL = database.url
  process.env.UPLOAD_DIR = uploads
  ;({ createApp } = await import('../src/app.js'))
  ;({ db } = await import('../src/core/db.js'))
  ;({ removePersonalDetails } = await import('../src/modules/resumes/text.js'))
}, 300_000)

afterAll(async () => {
  await db?.$disconnect()
  await database?.stop()
  if (uploads) await rm(uploads, { recursive: true })
})

async function logIn(email) {
  const agent = request.agent(browser.app)
  await agent.post('/api/auth/signup').send({ email, password: 'correct horse' })
  return agent
}

beforeEach(async () => {
  await db.user.deleteMany()
  await db.skill.deleteMany()
  for (const file of await readdir(uploads)) await rm(join(uploads, file))
  generate.mockReset().mockResolvedValue({ skills: found })
  browser = { app: createApp() }
  browser = Object.assign(await logIn('asha@example.com'), { app: browser.app })
})

const upload = (file = pdf, name = 'resume.pdf', agent = browser) =>
  agent.post('/api/resumes').attach('file', file, name)

test.each([
  ['PDF', async () => pdf, 'résumé.pdf'],
  ['Word', () => makeDocx(LINES), 'resume.docx'],
])('reads a %s file without sending personal details to the AI', async (_, make, name) => {
  const response = await upload(await make(), name)
  expect(response.status).toBe(201)
  expect(response.body.resume).toMatchObject({ file_name: name, confirmed: false, skills: checked })
  const [task, , text] = generate.mock.calls[0]
  expect(task).toBe('resume')
  expect(text).toContain('Built a library website with React in 2019 - 2023')
  for (const detail of ['Asha', 'example.com', '98765', 'github.com']) expect(text).not.toContain(detail)
  expect(await readdir(uploads)).toHaveLength(1)
})

test('the same file is only sent to the AI once', async () => {
  const first = await upload()
  const again = await upload()
  expect(again.status).toBe(200)
  expect(again.body).toEqual(first.body)
  expect(generate).toHaveBeenCalledTimes(1)
  expect(await readdir(uploads)).toHaveLength(1)
})

test('two uploads of the same file at once create one resume', async () => {
  const replies = await Promise.all([upload(), upload()])
  expect(new Set(replies.map(({ body }) => body.resume.id)).size).toBe(1)
  expect(await readdir(uploads)).toHaveLength(1)
})

test('saves the corrected skills and uses the standard names', async () => {
  await db.skill.create({ data: { name: 'React', aliases: ['ReactJS'], category: 'Frontend' } })
  const { id } = (await upload()).body.resume
  const save = (skills) => browser.put(`/api/resumes/${id}`).send({ skills })
  const saved = await save([
    { name: 'reactjs', evidence: null },
    { name: 'React', evidence: 'Built a website' },
    { name: 'Node.js', evidence: '' },
  ])
  expect(saved.status).toBe(200)
  expect(saved.body.resume.confirmed).toBe(true)
  expect(saved.body.resume.skills.toSorted((a, b) => a.name.localeCompare(b.name))).toEqual([
    { name: 'Node.js', evidence: null },
    { name: 'React', evidence: 'Built a website' },
  ])
  expect((await browser.get('/api/resumes')).body.resumes).toEqual([saved.body.resume])

  const changed = await save([{ name: 'SQL', evidence: null }])
  expect(changed.body.resume.skills).toEqual([{ name: 'SQL', evidence: null }])
  expect((await save([])).body.detail).toBe('Add at least one skill.')
  expect((await save([{ name: ' ', evidence: null }])).status).toBe(422)
})

test('deletes the resume and its file', async () => {
  const { id } = (await upload()).body.resume
  expect((await browser.delete(`/api/resumes/${id}`)).status).toBe(200)
  expect((await browser.get('/api/resumes')).body).toEqual({ resumes: [] })
  expect(await readdir(uploads)).toEqual([])
})

test('other users cannot see, change or delete a resume', async () => {
  const { id } = (await upload()).body.resume
  const other = await logIn('other@example.com')
  expect((await other.get('/api/resumes')).body).toEqual({ resumes: [] })
  const body = { skills: [{ name: 'SQL', evidence: null }] }
  expect((await other.put(`/api/resumes/${id}`).send(body)).status).toBe(404)
  expect((await other.delete(`/api/resumes/${id}`)).status).toBe(404)
  expect((await browser.delete('/api/resumes/abc')).status).toBe(404)
  expect((await browser.get('/api/resumes')).body.resumes).toHaveLength(1)
})

test('refuses files it cannot use, without asking the AI', async () => {
  const detail = async (...file) => (await upload(...file)).body.detail
  expect(await detail(Buffer.from('plain text'), 'resume.pdf')).toBe('Upload a PDF or Word (.docx) file.')
  expect(await detail(makePdf(['Hi']))).toMatch('No text was found')
  expect(await detail(Buffer.from('%PDF-1.4 broken'))).toMatch('could not be read')
  expect(await detail(Buffer.from('PK\x03\x04broken'), 'a.docx')).toMatch('could not be read')
  expect(await detail(Buffer.alloc(5 * 1024 * 1024 + 1))).toMatch('too big')
  expect((await browser.post('/api/resumes')).body.detail).toBe('Choose a file.')
  expect(generate).not.toHaveBeenCalled()
  expect(await readdir(uploads)).toEqual([])
})

test('saves nothing when the AI is not available', async () => {
  const { LLMError } = await import('../src/core/llm.js')
  generate.mockRejectedValue(new LLMError('The AI is busy.'))
  const response = await upload()
  expect(response.status).toBe(503)
  expect(response.body.detail).toBe('The AI is busy.')
  expect((await browser.get('/api/resumes')).body).toEqual({ resumes: [] })
  expect(await readdir(uploads)).toEqual([])
})

test('limits uploads', async () => {
  for (let i = 0; i < 10; i++) await upload()
  expect((await upload()).status).toBe(429)
})

test('finds the name below a title and everywhere else', () => {
  expect(removePersonalDetails('Resume\nAsha Patel\nReference: ASHA PATEL, (022) 1234-5678')).toBe(
    'Resume\n[name]\nReference: [name], [phone]',
  )
})
