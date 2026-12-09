import request from 'supertest'
import { expect, test } from 'vitest'
import { createApp } from '../src/app.js'
import { GapsResponse, SAMPLE_GAPS } from '../src/modules/gaps/schemas.js'

const app = createApp()

test('health', async () => {
  const response = await request(app).get('/api/health')
  expect(response.body).toEqual({ status: 'ok' })
})

test.each([
  ['get', '/api/resumes'],
  ['post', '/api/resumes'],
  ['put', '/api/resumes/1'],
  ['delete', '/api/resumes/1'],
  ['get', '/api/job-search'],
  ['post', '/api/jobs'],
  ['post', '/api/matches'],
  ['get', '/api/matches/1/gaps'],
  ['get', '/api/roadmaps'],
  ['post', '/api/roadmaps'],
  ['patch', '/api/roadmaps/1/items/1'],
  ['post', '/api/roadmaps/topics'],
  ['post', '/api/interviews'],
  ['get', '/api/interviews'],
  ['get', '/api/interviews/1'],
  ['post', '/api/interviews/1/answers'],
  ['get', '/api/interviews/1/report'],
  ['get', '/api/dashboard'],
  ['put', '/api/users/me/preferences'],
  ['delete', '/api/users/me'],
])('%s %s refuses logged-out users', async (method, path) => {
  const response = await request(app)[method](path)
  expect(response.status).toBe(401)
  expect(response.body).toEqual({ detail: 'Please log in.' })
})

test('unknown addresses and unreadable bodies get a readable error', async () => {
  expect((await request(app).get('/api/nope')).status).toBe(404)
  const response = await request(app)
    .post('/api/auth/login')
    .set('Content-Type', 'application/json')
    .send('{oops')
  expect(response.status).toBe(400)
  expect(response.body.detail).toBe('The request could not be read.')
})

test('sample gaps follow the agreed format', () => {
  expect(GapsResponse.parse(SAMPLE_GAPS)).toEqual(SAMPLE_GAPS)
})
