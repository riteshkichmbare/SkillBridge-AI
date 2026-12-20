/** Attacks on the app that must keep failing. */
import http from 'node:http'
import JSZip from 'jszip'
import request from 'supertest'
import { afterAll, afterEach, beforeAll, beforeEach, expect, test, vi } from 'vitest'
import { startTestDatabase } from './database.js'
import { signUp } from './users.js'

const ORIGIN = 'http://localhost:5173'
let createApp, database, db, app, server

beforeAll(async () => {
  database = await startTestDatabase()
  // Set before loading the app: the test database, and made-up Google keys so the Google login exists.
  process.env.DATABASE_URL = database.url
  process.env.GOOGLE_CLIENT_ID = 'made-up-id'
  process.env.GOOGLE_CLIENT_SECRET = 'made-up-secret'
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
  server = http.createServer(app)
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
})

afterEach(async () => {
  vi.restoreAllMocks()
  await new Promise((resolve) => server.close(resolve))
})

/** Sends the address exactly as written. Supertest would tidy up "..", as browsers do. */
function send(method, path, body = {}, headers = {}) {
  const data = JSON.stringify(body)
  return new Promise((resolve, reject) => {
    const req = http.request(
      {
        port: server.address().port,
        method,
        path,
        agent: false,
        headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(data), Origin: ORIGIN, ...headers },
      },
      (res) => {
        res.resume()
        res.on('end', () => resolve(res.statusCode))
      },
    )
    req.on('error', reject)
    req.end(data)
  })
}

const guess = { email: 'asha@example.com', password: 'a guess!' }

test.each([
  'sign-in/email',
  'x/../sign-in/email',
  'x/%2e%2e/sign-in/email',
  './sign-in/email',
  'sign-in\\email',
  'sign-in/email/',
  'two-factor/../sign-in/email',
  'x/../sign-up/email',
  'x/../request-password-reset',
  'send-verification-email',
  'update-user',
  'list-sessions',
])("Better Auth's own address /api/auth/%s is closed", async (path) => {
  expect(await send('POST', `/api/auth/${path}`, { ...guess, name: 'a' })).toBe(404)
  expect(await db.user.count()).toBe(0)
})

test('headers cannot point an allowed address at a closed one', async () => {
  const hidden = 'x/api/auth/sign-up/email?'
  const body = { ...guess, name: 'a' }
  await send('POST', '/api/auth/sign-in/social', body, { Host: hidden })
  await send('POST', '/api/auth/sign-in/social', body, { 'X-Forwarded-Proto': `http://${hidden}` })
  await send('POST', '/api/auth/sign-in/social', body, { 'X-Forwarded-Host': hidden })
  expect(await db.user.count()).toBe(0)
})

test.each(['/.env', '/api/../../.env', '/api/..%2f..%2f.env', '/api/resumes/..%2f..%2f.env', '/api/public/..%2f..%2f.env', '/api/public/%00', '/uploads/a.pdf'])(
  'no file can be read through %s',
  async (path) => {
    expect([401, 404]).toContain(await send('GET', path))
  },
)

test('wrong passwords lock out the visitor who typed them, and the account they guessed, and nobody else', async () => {
  const login = (visitor, body = guess) => send('POST', '/api/auth/login', body, { 'X-Forwarded-For': visitor })
  for (let i = 0; i < 10; i++) expect(await login('203.0.113.5')).toBe(401)
  expect(await login('203.0.113.5')).toBe(429)
  // Made-up addresses in front do not help: only the last one, added by our own server, counts.
  expect(await login('198.51.100.1, 203.0.113.5')).toBe(429)
  // Guessing the same account from many computers does not help either.
  expect(await login('203.0.113.6')).toBe(429)
  expect(await login('203.0.113.6', { ...guess, email: 'ravi@example.com' })).toBe(401)
  // Every guess hashes a password, which is slow on purpose.
}, 20000)

test('2FA codes cannot be guessed over and over', async () => {
  const browser = request.agent(app)
  await signUp(browser, 'asha@example.com')
  await browser.post('/api/auth/two-factor/enable').send({ password: 'correct horse' })
  const code = () => browser.post('/api/auth/two-factor/verify-totp').send({ code: '000000' })
  for (let i = 0; i < 10; i++) expect((await code()).status).toBe(401)
  expect((await code()).status).toBe(429)
})

test.each([
  [true, 1],
  [false, 0],
])('Google opens an existing account only if the email is confirmed there (%s)', async (verified, accounts) => {
  await signUp(request.agent(app), 'asha@example.com')
  vi.spyOn(console, 'error').mockImplementation(() => {})
  vi.spyOn(console, 'warn').mockImplementation(() => {})
  // What Google would answer: a token that says who logged in.
  const part = (value) => Buffer.from(JSON.stringify(value)).toString('base64url')
  const profile = { sub: '7', name: 'Someone', email: 'asha@example.com', email_verified: verified }
  const idToken = `${part({ alg: 'RS256' })}.${part(profile)}.made-up`
  vi.spyOn(globalThis, 'fetch').mockImplementation(async () =>
    Response.json({ access_token: 'made-up', token_type: 'bearer', id_token: idToken }))
  const stranger = request.agent(app)
  const start = await stranger.post('/api/auth/sign-in/social').set('Origin', ORIGIN).send({ provider: 'google', callbackURL: ORIGIN })
  const state = new URL(start.body.url).searchParams.get('state')
  await stranger.get('/api/auth/callback/google').query({ state, code: 'made-up' })
  expect(await db.account.count({ where: { providerId: 'google' } })).toBe(accounts)
  expect(Boolean((await stranger.get('/api/auth/me')).body.user)).toBe(verified)
})

/** A Word file whose text is `xml`. */
async function wordFile(xml) {
  const zip = new JSZip()
  zip.file(
    '[Content_Types].xml',
    '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>',
  )
  zip.file(
    '_rels/.rels',
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="r" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>',
  )
  zip.file('word/document.xml', `<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${xml}</w:body></w:document>`)
  return zip.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' })
}

test.each([
  ['unpacks to 60 MB', '<w:p><w:r><w:t>' + 'A'.repeat(60 * 1024 * 1024) + '</w:t></w:r></w:p>'],
  ['has millions of tiny parts', '<w:p/>'.repeat(4_000_000)],
])('a Word file that %s is refused, and the server keeps answering', async (_, xml) => {
  const file = await wordFile(xml)
  const browser = request.agent(app)
  await signUp(browser, 'asha@example.com')
  const upload = browser.post('/api/resumes').attach('file', file, 'cv.docx').then((reply) => reply.status)
  let slowest = 0
  let status
  upload.then((value) => (status = value))
  while (!status) {
    const start = Date.now()
    expect((await request(app).get('/api/health')).status).toBe(200)
    slowest = Math.max(slowest, Date.now() - start)
    await new Promise((resolve) => setTimeout(resolve, 50))
  }
  expect(await upload).toBe(422)
  expect(slowest).toBeLessThan(3000)
}, 60_000)
