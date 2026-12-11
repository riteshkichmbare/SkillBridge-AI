/**
 * Video lectures for a roadmap topic, from the YouTube Data API v3 (https://developers.google.com/youtube/v3).
 * The key is optional: without it, or when YouTube fails, there are no videos and the app links to a search.
 * Each search uses 100 of the 10,000 free units a day, so a topic's videos are kept for a day.
 */
import { z } from 'zod'
import { config } from '../../core/config.js'
import { skillKey } from '../skills/standard.js'

const SEARCH = 'https://www.googleapis.com/youtube/v3/search'
const DETAILS = 'https://www.googleapis.com/youtube/v3/videos'
const COUNT = 3
const TIMEOUT_MS = 10_000
const CACHE_MS = 24 * 60 * 60 * 1000
const CACHE_SIZE = 300

const VideoId = z.string().regex(/^[\w-]{11}$/)
const Thumbnail = z.object({ url: z.string().startsWith('https://i.ytimg.com/') })

const SearchReply = z.object({
  items: z.array(
    z.object({
      id: z.object({ videoId: VideoId }),
      snippet: z.object({
        title: z.string(),
        channelTitle: z.string(),
        thumbnails: z.object({ medium: Thumbnail.optional(), high: Thumbnail.optional() }),
      }),
    }),
  ),
})

const DetailsReply = z.object({
  items: z.array(z.object({ id: VideoId, contentDetails: z.object({ duration: z.string() }) })),
})

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', '#39': "'", apos: "'" }
// Titles come HTML-escaped, like "Python &amp; SQL".
const unescape = (text) => text.replace(/&(amp|lt|gt|quot|#39|apos);/g, (_, name) => ENTITIES[name])

/** "PT1H2M3S" as "1:02:03", "PT4M5S" as "4:05". */
export function formatDuration(iso) {
  const match = /^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/.exec(iso)
  if (!match) return null
  const [h, m, s] = match.slice(1).map((part) => Number(part ?? 0))
  const pad = (n) => String(n).padStart(2, '0')
  return h ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`
}

/** The YouTube search for a topic, which always works, with or without a key. */
export const searchLink = (topic) =>
  `https://www.youtube.com/results?${new URLSearchParams({ search_query: `${topic} full course for beginners` })}`

async function askYouTube(address) {
  const response = await fetch(address, { signal: AbortSignal.timeout(TIMEOUT_MS) })
  if (response.status === 400 || response.status === 403) console.warn('YOUTUBE_API_KEY in .env is not accepted, or its daily limit is used up.')
  if (!response.ok) throw new Error(`HTTP ${response.status}`)
  return response.json()
}

async function findVideos(topic) {
  const search = new URL(SEARCH)
  search.search = new URLSearchParams({
    key: config.youtubeApiKey,
    part: 'snippet',
    type: 'video',
    q: `${topic} full course for beginners`,
    maxResults: String(COUNT),
    // Full courses, not short clips.
    videoDuration: 'long',
    relevanceLanguage: 'en',
    safeSearch: 'strict',
  })
  const { items } = SearchReply.parse(await askYouTube(search))
  if (!items.length) return []

  // Lengths need a second, cheap call (1 unit). The videos still show without them.
  const lengths = new Map()
  try {
    const details = new URL(DETAILS)
    details.search = new URLSearchParams({ key: config.youtubeApiKey, part: 'contentDetails', id: items.map((v) => v.id.videoId).join(',') })
    for (const { id, contentDetails } of DetailsReply.parse(await askYouTube(details)).items) {
      lengths.set(id, formatDuration(contentDetails.duration))
    }
  } catch {
    // Show the videos without their length.
  }

  return items.map(({ id: { videoId }, snippet }) => ({
    id: videoId,
    title: unescape(snippet.title).slice(0, 200),
    channel: unescape(snippet.channelTitle).slice(0, 100),
    thumbnail: (snippet.thumbnails.medium ?? snippet.thumbnails.high)?.url ?? `https://i.ytimg.com/vi/${videoId}/mqdefault.jpg`,
    duration: lengths.get(videoId) ?? null,
    url: `https://www.youtube.com/watch?v=${videoId}`,
  }))
}

const cache = new Map()

/** `{ videos: [{ id, title, channel, thumbnail, duration, url }], search }`. `videos` is empty without a key. */
export async function videosFor(topic) {
  const result = { videos: [], search: searchLink(topic) }
  if (!config.youtubeApiKey) return result
  const key = skillKey(topic)
  const saved = cache.get(key)
  if (saved && saved.until > Date.now()) return { ...result, videos: saved.videos }
  try {
    const videos = await findVideos(topic)
    cache.delete(key)
    cache.set(key, { videos, until: Date.now() + CACHE_MS })
    if (cache.size > CACHE_SIZE) cache.delete(cache.keys().next().value)
    return { ...result, videos }
  } catch (error) {
    console.warn('Video search failed.', error.name === 'Error' ? error.message : error.name)
    return result
  }
}

/** For tests: forget the saved videos. */
export const clearVideos = () => cache.clear()
