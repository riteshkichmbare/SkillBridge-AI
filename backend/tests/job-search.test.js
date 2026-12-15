import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import request from 'supertest'
import { config } from '../src/core/config.js'
import { htmlToText } from '../src/modules/matching/search.js'

// Logging in has its own tests.
vi.mock('../src/core/auth.js', async (original) => ({
  ...(await original()),
  requireSeeker: (req, res, next) => {
    req.user = { id: 1 }
    next()
  },
}))

const { createApp } = await import('../src/app.js')

const inDays = (days) => Math.round(Date.now() / 1000 + days * 24 * 60 * 60)
const listing = {
  title: 'Web Developer Intern',
  companyName: 'Example Labs',
  seniority: ['Entry-level'],
  employmentType: 'Intern',
  description: '<h3>About</h3><p>Use <b>React</b> &amp; CSS</p><ul>\n<li>Build pages</li></ul>',
  pubDate: 1795700651,
  expiryDate: inDays(5),
  applicationLink: 'https://himalayas.app/companies/example/jobs/1',
}
const reply = (...jobs) => vi.fn(async () => Response.json({ jobs }))

let app
beforeEach(() => {
  app = createApp()
})
afterEach(() => vi.unstubAllGlobals())

const search = (query) => request(app).get('/api/job-search').query(query)

test('finds jobs and asks for the same search only once', async () => {
  const fetch = reply(
    listing,
    { ...listing, expiryDate: inDays(-1) },
    { ...listing, applicationLink: 'javascript:alert(1)' },
    { title: 'Broken' },
  )
  vi.stubGlobal('fetch', fetch)
  const { status, body } = await search({ q: ' Web Developer ', beginner: 'true' })
  expect(status).toBe(200)
  expect(body).toEqual([
    {
      url: listing.applicationLink,
      title: 'Web Developer Intern',
      company: 'Example Labs',
      level: 'Entry-level',
      type: 'Intern',
      date: '2026-11-26',
      description: 'About\nUse React & CSS\n- Build pages',
    },
  ])
  const asked = fetch.mock.calls[0][0].searchParams
  expect(Object.fromEntries(asked)).toEqual({ q: 'Web Developer', country: 'IN', seniority: 'Entry-level' })

  expect((await search({ q: 'web developer', beginner: 'true' })).body).toEqual(body)
  expect(fetch).toHaveBeenCalledTimes(1)
  await search({ q: 'web developer' })
  expect(fetch).toHaveBeenCalledTimes(2)
  expect(fetch.mock.calls[1][0].searchParams.has('seniority')).toBe(false)
})

test('explains when the job site is busy, and tries again next time', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => new Response('', { status: 429 })))
  const response = await search({ q: 'python' })
  expect(response.status).toBe(503)
  expect(response.body.detail).toMatch('The job search is busy')
  vi.stubGlobal('fetch', reply(listing))
  expect((await search({ q: 'python' })).body).toHaveLength(1)
})

test('tries once more when the connection drops', async () => {
  const dropped = () => Object.assign(new TypeError('fetch failed'), { cause: { code: 'ECONNRESET' } })
  const fetch = vi.fn().mockRejectedValueOnce(dropped()).mockImplementation(reply(listing))
  vi.stubGlobal('fetch', fetch)
  expect((await search({ q: 'golang' })).body).toHaveLength(1)
  expect(fetch).toHaveBeenCalledTimes(2)

  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
  vi.stubGlobal('fetch', vi.fn(async () => Promise.reject(dropped())))
  expect((await search({ q: 'rust' })).status).toBe(503)
  expect(warn).toHaveBeenCalledWith('Job search failed.', 'TypeError: fetch failed (ECONNRESET)')
  warn.mockRestore()
})

test('sends the key if there is one', async () => {
  const fetch = reply(listing)
  vi.stubGlobal('fetch', fetch)
  await search({ q: 'java' })
  config.himalayasApiKey = 'test-key'
  await search({ q: 'kotlin' })
  config.himalayasApiKey = ''
  expect(fetch.mock.calls.map(([, { headers }]) => headers)).toEqual([{}, { Authorization: 'Bearer test-key' }])
})

test('refuses an empty or very long search', async () => {
  const fetch = reply()
  vi.stubGlobal('fetch', fetch)
  expect((await search({})).body.detail).toBe('Enter a role or skill.')
  expect((await search({ q: ' ' })).status).toBe(422)
  expect((await search({ q: 'a'.repeat(101) })).status).toBe(422)
  expect(fetch).not.toHaveBeenCalled()
})

test('shows tags that are part of the text', () => {
  expect(htmlToText('<p>Know the &lt;div&gt; tag&#8217;s use&hellip;</p>')).toBe('Know the <div> tag’s use&hellip;')
})
