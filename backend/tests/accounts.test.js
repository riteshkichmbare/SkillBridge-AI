import request from 'supertest'
import { afterAll, beforeAll, beforeEach, expect, test } from 'vitest'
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
  expect(signup.body).toEqual({ user: { id: expect.any(Number), email: account.email } })
  expect(signup.headers['set-cookie'][0]).toMatch(/HttpOnly.*SameSite=Lax/)
  expect((await browser.get('/api/auth/me')).body.user.email).toBe(account.email)
  // 501 means the request got past the login check.
  expect((await browser.get('/api/dashboard')).status).toBe(501)

  await browser.post('/api/auth/logout')
  expect((await browser.get('/api/auth/me')).body).toEqual({ user: null })
  expect((await browser.get('/api/dashboard')).status).toBe(401)

  const login = await browser.post('/api/auth/login').send({ ...account, email: 'ASHA@example.com ' })
  expect(login.status).toBe(200)
  expect((await browser.get('/api/dashboard')).status).toBe(501)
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
