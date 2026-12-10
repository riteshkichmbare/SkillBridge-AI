import request from 'supertest'
import { afterAll, beforeAll, expect, test, vi } from 'vitest'
import { startTestDatabase } from './database.js'

let database, db, app

beforeAll(async () => {
  database = await startTestDatabase()
  // Set before loading the app: the test database, and made-up Google keys so the Google login exists.
  process.env.DATABASE_URL = database.url
  process.env.GOOGLE_CLIENT_ID = 'made-up-id'
  process.env.GOOGLE_CLIENT_SECRET = 'made-up-secret'
  const { createApp } = await import('../src/app.js')
  ;({ db } = await import('../src/core/db.js'))
  app = createApp()
}, 300_000)

afterAll(async () => {
  await db?.$disconnect()
  await database?.stop()
})

test('a Google return link that was already used goes to the login form with an error', async () => {
  // Better Auth logs the failed login, which tests keep quiet.
  const log = vi.spyOn(console, 'error').mockImplementation(() => {})
  try {
    const reply = await request(app).get('/api/auth/callback/google?state=already-used&code=made-up')
    expect(reply.status).toBe(302)
    expect(reply.headers.location).toBe('http://localhost:5173/login?error=state_mismatch')
  } finally {
    log.mockRestore()
  }
})
