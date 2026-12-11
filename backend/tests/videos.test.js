import request from 'supertest'
import { afterAll, beforeAll, beforeEach, expect, test, vi } from 'vitest'
import { startTestDatabase } from './database.js'
import { signUp } from './users.js'

let database, db, app, browser, roadmap, clearVideos, formatDuration, config

const realFetch = globalThis.fetch
// Stands in for YouTube, so tests never call it. Records each address asked for.
const youtube = vi.fn()

const searchReply = {
  items: [1, 2, 3].map((n) => ({
    id: { videoId: `video${n}abcde` },
    snippet: {
      title: `SQL &amp; databases course ${n}`,
      channelTitle: `Channel ${n}`,
      thumbnails: { medium: { url: `https://i.ytimg.com/vi/video${n}/mqdefault.jpg` } },
    },
  })),
}
const detailsReply = { items: [{ id: 'video1abcde', contentDetails: { duration: 'PT4H2M5S' } }] }

beforeAll(async () => {
  database = await startTestDatabase()
  process.env.DATABASE_URL = database.url
  const { createApp } = await import('../src/app.js')
  ;({ db } = await import('../src/core/db.js'))
  ;({ config } = await import('../src/core/config.js'))
  ;({ clearVideos, formatDuration } = await import('../src/modules/roadmaps/videos.js'))
  app = createApp()
}, 300_000)

afterAll(async () => {
  await db?.user.deleteMany()
  await db?.$disconnect()
  await database?.stop()
})

beforeEach(async () => {
  await db.user.deleteMany()
  clearVideos()
  config.youtubeApiKey = 'test-key'
  youtube.mockReset().mockImplementation(async (address) => {
    const url = new URL(address)
    return Response.json(url.pathname.endsWith('/search') ? searchReply : detailsReply)
  })
  vi.stubGlobal('fetch', (address, options) =>
    String(address).startsWith('https://www.googleapis.com/') ? youtube(String(address), options) : realFetch(address, options),
  )
  browser = request.agent(app)
  const { body } = await signUp(browser, 'asha@example.com')
  const job = await db.job.create({ data: { userId: body.user.id, title: 'Data analyst', description: 'Text.' } })
  roadmap = await db.roadmap.create({
    data: {
      userId: body.user.id, jobId: job.id, weeklyHours: 6, targetDate: new Date(Date.now() + 30 * 864e5),
      items: { create: [{ week: 1, topic: 'SQL', task: 'Learn SQL', estimatedHours: 2 }] },
    },
    include: { items: true },
  })
})

const videos = (agent = browser) => agent.get(`/api/roadmaps/${roadmap.id}/items/${roadmap.items[0].id}/videos`)
const SEARCH = 'https://www.youtube.com/results?search_query=SQL+full+course+for+beginners'

test('finds full beginner courses on YouTube for the task topic, with thumbnails and lengths', async () => {
  const { status, body } = await videos()
  vi.unstubAllGlobals()
  expect(status).toBe(200)
  expect(body.search).toBe(SEARCH)
  expect(body.videos).toHaveLength(3)
  expect(body.videos[0]).toEqual({
    id: 'video1abcde',
    title: 'SQL & databases course 1',
    channel: 'Channel 1',
    thumbnail: 'https://i.ytimg.com/vi/video1/mqdefault.jpg',
    duration: '4:02:05',
    url: 'https://www.youtube.com/watch?v=video1abcde',
  })
  const search = new URL(youtube.mock.calls[0][0])
  expect(Object.fromEntries(search.searchParams)).toMatchObject({
    q: 'SQL full course for beginners', type: 'video', videoDuration: 'long', safeSearch: 'strict', maxResults: '3', key: 'test-key',
  })

  // The same topic again comes from memory: YouTube's daily limit is small.
  youtube.mockClear()
  vi.stubGlobal('fetch', (address) => youtube(String(address)))
  await videos()
  vi.unstubAllGlobals()
  expect(youtube).not.toHaveBeenCalled()
})

test('without a key, or when YouTube fails, there are no videos but the search link still works', async () => {
  config.youtubeApiKey = ''
  expect((await videos()).body).toEqual({ videos: [], search: SEARCH })
  expect(youtube).not.toHaveBeenCalled()

  config.youtubeApiKey = 'test-key'
  youtube.mockImplementation(async () => new Response('quota', { status: 403 }))
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
  try {
    expect((await videos()).body).toEqual({ videos: [], search: SEARCH })
  } finally {
    warn.mockRestore()
    vi.unstubAllGlobals()
  }
})

test('refuses a thumbnail that is not on YouTube\'s image server', async () => {
  youtube.mockImplementation(async () => Response.json({
    items: [{ id: { videoId: 'abcdefghijk' }, snippet: { title: 'T', channelTitle: 'C', thumbnails: { medium: { url: 'https://evil.example/x.jpg' } } } }],
  }))
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
  try {
    expect((await videos()).body.videos).toEqual([])
  } finally {
    warn.mockRestore()
    vi.unstubAllGlobals()
  }
})

test('only for the user\'s own tasks', async () => {
  const other = request.agent(app)
  await signUp(other, 'ravi@example.com')
  expect((await videos(other)).status).toBe(404)
  expect((await videos(request(app))).status).toBe(401)
  vi.unstubAllGlobals()
  expect(youtube).not.toHaveBeenCalled()
})

test('writes video lengths like YouTube does', () => {
  expect(formatDuration('PT1H2M3S')).toBe('1:02:03')
  expect(formatDuration('PT4M5S')).toBe('4:05')
  expect(formatDuration('PT45S')).toBe('0:45')
  expect(formatDuration('P1D')).toBeNull()
})
