import request from 'supertest'
import { afterAll, beforeAll, beforeEach, expect, test, vi } from 'vitest'
import { startTestDatabase } from './database.js'

const account = { email: 'asha@example.com', password: 'correct horse' }
let createApp, database, db, app

beforeAll(async () => {
  database = await startTestDatabase()
  // Set before loading the app, so it can only connect to the test database.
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

test('sign up, log out and log in again', async () => {
  const browser = request.agent(app)
  const signup = await browser.post('/api/auth/signup').send(account)
  expect(signup.status).toBe(201)
  expect(signup.body).toEqual({
    user: { id: expect.any(Number), email: account.email, preferences: { role: '', hours: 6 } },
  })
  expect(signup.headers['set-cookie'][0]).toMatch(/HttpOnly.*SameSite=Lax/)
  expect((await browser.get('/api/auth/me')).body.user.email).toBe(account.email)
  expect((await browser.get('/api/dashboard')).status).toBe(200)

  await browser.post('/api/auth/logout')
  expect((await browser.get('/api/auth/me')).body).toEqual({ user: null })
  expect((await browser.get('/api/dashboard')).status).toBe(401)

  const login = await browser.post('/api/auth/login').send({ ...account, email: 'ASHA@example.com ' })
  expect(login.status).toBe(200)
  expect((await browser.get('/api/dashboard')).status).toBe(200)
})

test('a copied cookie stops working after logout', async () => {
  const signup = await request(app).post('/api/auth/signup').send(account)
  const cookie = signup.headers['set-cookie'][0].split(';')[0]
  await request(app).post('/api/auth/logout').set('Cookie', cookie)
  expect((await request(app).get('/api/dashboard').set('Cookie', cookie)).status).toBe(401)
})

test('expired sessions are refused', async () => {
  const browser = request.agent(app)
  await browser.post('/api/auth/signup').send(account)
  await db.session.updateMany({ data: { expiresAt: new Date(Date.now() - 1000) } })
  expect((await browser.get('/api/dashboard')).status).toBe(401)
})

test('stores neither the password nor the session token', async () => {
  const signup = await request(app).post('/api/auth/signup').send(account)
  const token = signup.headers['set-cookie'][0].match(/session=([^;]+)/)[1]
  const stored = JSON.stringify([await db.user.findMany(), await db.session.findMany()])
  expect(stored).not.toContain(account.password)
  expect(stored).not.toContain(token)
})

test('wrong password and unknown email give the same error', async () => {
  await request(app).post('/api/auth/signup').send(account)
  for (const change of [{ password: 'wrong' }, { email: 'nobody@example.com' }]) {
    const response = await request(app).post('/api/auth/login').send({ ...account, ...change })
    expect(response.status).toBe(401)
    expect(response.body).toEqual({ detail: 'Wrong email or password.' })
  }
})

test('refuses duplicate emails and invalid details', async () => {
  await request(app).post('/api/auth/signup').send(account)
  const signup = async (body) => (await request(app).post('/api/auth/signup').send(body)).body.detail
  expect(await signup(account)).toBe('An account with this email already exists.')
  expect(await signup({ ...account, email: 'nope' })).toBe('Enter a valid email.')
  expect(await signup({ ...account, password: 'short' })).toBe(
    'Use at least 8 characters for the password.',
  )
  expect(await signup(undefined)).toBe('Enter your email and password.')
})

test('blocks repeated password guesses', async () => {
  const guess = () => request(app).post('/api/auth/login').send({ ...account, password: 'guess' })
  for (let i = 0; i < 10; i++) expect((await guess()).status).toBe(401)
  expect((await guess()).status).toBe(429)
})

test('remembers preferences after a refresh and a new login', async () => {
  const browser = request.agent(app)
  await browser.post('/api/auth/signup').send(account)
  const save = (body) => browser.put('/api/users/me/preferences').send(body)
  const preferences = { role: 'Web developer', hours: 10 }
  const saved = await save({ ...preferences, role: ' Web developer ' })
  expect(saved.status).toBe(200)
  expect(saved.body).toEqual(preferences)
  expect((await browser.get('/api/auth/me')).body.user.preferences).toEqual(preferences)
  expect((await request(app).post('/api/auth/login').send(account)).body.user.preferences).toEqual(preferences)

  expect((await save({ ...preferences, hours: 0 })).body.detail).toBe('Enter at least 1 hour per week.')
  expect((await save({ ...preferences, hours: 61 })).status).toBe(422)
  expect((await save({ ...preferences, hours: 2.5 })).status).toBe(422)
  expect((await save({ ...preferences, role: 'x'.repeat(201) })).status).toBe(422)
  expect((await browser.get('/api/auth/me')).body.user.preferences).toEqual(preferences)
  expect((await save({ role: '', hours: 5 })).body).toEqual({ role: '', hours: 5 })
})

test('replies never contain the password or reset token', async () => {
  const browser = request.agent(app)
  const replies = [await browser.post('/api/auth/signup').send(account)]
  await db.user.updateMany({ data: { resetTokenHash: 'secret-hash' } })
  replies.push(
    await browser.post('/api/auth/login').send(account),
    await browser.get('/api/auth/me'),
    await browser.put('/api/users/me/preferences').send({ role: '', hours: 5 }),
  )
  for (const { text } of replies) expect(text).not.toMatch(/scrypt|secret-hash/)
})

// Emails are printed in the terminal, so read the link from there.
async function requestReset(email) {
  const log = vi.spyOn(console, 'log').mockImplementation(() => {})
  const response = await request(app).post('/api/auth/forgot-password').send({ email })
  const printed = log.mock.calls.flat().join('\n')
  log.mockRestore()
  return { response, token: printed.match(/reset-password\?token=([\w-]+)/)?.[1] }
}

const resetPassword = (token, new_password = 'a new password') =>
  request(app).post('/api/auth/reset-password').send({ token, new_password })

const logIn = async (password) =>
  (await request(app).post('/api/auth/login').send({ ...account, password })).status

test('a reset link changes the password once and logs out every browser', async () => {
  const browser = request.agent(app)
  await browser.post('/api/auth/signup').send(account)
  const { token } = await requestReset(account.email)
  expect(JSON.stringify(await db.user.findMany())).not.toContain(token)

  expect((await resetPassword(token, 'short')).status).toBe(422)
  expect((await resetPassword(token)).status).toBe(200)
  expect((await resetPassword(token, 'another password')).status).toBe(400)
  expect((await browser.get('/api/auth/me')).body).toEqual({ user: null })
  expect(await logIn(account.password)).toBe(401)
  expect(await logIn('a new password')).toBe(200)
})

test('refuses expired, replaced and made-up reset links', async () => {
  await request(app).post('/api/auth/signup').send(account)
  const { token: replaced } = await requestReset(account.email)
  const { token: expired } = await requestReset(account.email)
  await db.user.updateMany({ data: { resetTokenExpiresAt: new Date(Date.now() - 1000) } })
  for (const token of [replaced, expired, 'made-up', '']) {
    expect((await resetPassword(token)).status).toBe(400)
  }
  expect(await logIn(account.password)).toBe(200)
})

test('forgot password does not reveal who has an account', async () => {
  await request(app).post('/api/auth/signup').send(account)
  const known = await requestReset(account.email)
  const unknown = await requestReset('nobody@example.com')
  expect(known.token).toBeDefined()
  expect(unknown.token).toBeUndefined()
  expect(unknown.response.status).toBe(200)
  expect(unknown.response.body).toEqual(known.response.body)
})

test('limits reset emails', async () => {
  for (let i = 0; i < 5; i++) await requestReset(account.email)
  expect((await requestReset(account.email)).response.status).toBe(429)
})
