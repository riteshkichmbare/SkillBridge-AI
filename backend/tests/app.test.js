import request from 'supertest'
import { expect, test, vi } from 'vitest'
import { createApp } from '../src/app.js'
import { GapsResponse, SAMPLE_GAPS } from '../src/modules/gaps/schemas.js'

const app = createApp()

test('health', async () => {
  const response = await request(app).get('/api/health')
  expect(response.body).toEqual({ status: 'ok' })
})

test('an error in a browser is written to the log, one line each, and nothing else comes back', async () => {
  const log = vi.spyOn(console, 'error').mockImplementation(() => {})
  try {
    const report = { message: 'x is undefined\n[server error] fake', where: 'crash', page: '/', stack: 'Error: x is undefined\n    at Page (page.js:4:2)' }
    const response = await request(app).post('/api/errors').send(report)
    expect(response.status).toBe(204)
    expect(log.mock.calls.map((call) => call.join(' '))).toEqual([
      '[browser error] crash on /: x is undefined [server error] fake',
      '    at Page (page.js:4:2)',
    ])
    log.mockClear()
    // A report that is not one is ignored.
    expect((await request(app).post('/api/errors').send({ message: 'x', where: 'nowhere' })).status).toBe(204)
    expect(log).not.toHaveBeenCalled()
  } finally {
    log.mockRestore()
  }
})

test('every answer carries the standard security headers', async () => {
  for (const path of ['/api/health', '/api/no-such-page']) {
    const { headers } = await request(app).get(path)
    expect(headers['content-security-policy']).toBe("default-src 'none';frame-ancestors 'none'")
    expect(headers['x-content-type-options']).toBe('nosniff')
    expect(headers['x-frame-options']).toBe('SAMEORIGIN')
    expect(headers['strict-transport-security']).toMatch(/max-age=\d+/)
    expect(headers['referrer-policy']).toBe('no-referrer')
    expect(headers['cross-origin-opener-policy']).toBe('same-origin')
    expect(headers['x-powered-by']).toBeUndefined()
  }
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
  ['post', '/api/support/ask'],
  ['get', '/api/openings'],
  ['post', '/api/openings/1/apply'],
  ['get', '/api/applications'],
  ['delete', '/api/applications/1'],
  ['get', '/api/company'],
  ['put', '/api/company'],
  ['get', '/api/postings'],
  ['get', '/api/postings/1/candidates'],
  ['post', '/api/postings/1/candidates/x/invite'],
  ['get', '/api/skill-options'],
  ['put', '/api/company/templates'],
  ['get', '/api/applicants/1/messages'],
  ['post', '/api/applicants/1/messages'],
  ['get', '/api/applications/1/messages'],
  ['post', '/api/applications/1/messages'],
  ['post', '/api/applications/1/interview-reply'],
  ['get', '/api/applications/1/test'],
  ['post', '/api/applications/1/test'],
  ['put', '/api/applications/1/test'],
  ['get', '/api/invitations'],
  ['post', '/api/invitations/1/decline'],
  ['get', '/api/users/me/visibility'],
  ['put', '/api/users/me/visibility'],
  ['post', '/api/postings'],
  ['get', '/api/applicants/1'],
  ['patch', '/api/applicants/1/stage'],
  ['get', '/api/applicants/1/resume'],
  ['put', '/api/users/me/account-type'],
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
