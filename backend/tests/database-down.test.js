import request from 'supertest'
import { expect, test } from 'vitest'

test('says when the database is not available', async () => {
  // Nothing listens on port 1.
  process.env.DATABASE_URL = 'mysql://nobody:nothing@127.0.0.1:1/nowhere'
  const { createApp } = await import('../src/app.js')
  const response = await request(createApp())
    .post('/api/auth/login')
    .send({ email: 'asha@example.com', password: 'correct horse' })
  expect(response.status).toBe(503)
  expect(response.body.detail).toBe('The database is not available. Please try again later.')
}, 30_000)
