/**
 * Finds real remote jobs that are open to people in India, from himalayas.app. A key is
 * optional: it gives a higher limit.
 *
 * Their terms (https://himalayas.app/terms#api): name Himalayas as the source with a link, use their
 * link for "Apply", save results where possible and do not show expired jobs.
 */
import { z } from 'zod'
import { config } from '../../core/config.js'
import { HttpError } from '../../core/errors.js'

const ADDRESS = 'https://himalayas.app/jobs/api/search'
const TIMEOUT_MS = 15_000
const RETRY_AFTER_MS = 1_000
const CACHE_MS = 60 * 60 * 1000
const CACHE_SIZE = 200
// Leaves room for the title within the limit for a job description.
const MAX_DESCRIPTION = 14_000

const Listing = z.object({
  title: z.string().min(1),
  companyName: z.string(),
  seniority: z.array(z.string()).nullish(),
  employmentType: z.string().nullish(),
  description: z.string(),
  // In seconds.
  pubDate: z.number(),
  expiryDate: z.number().nullish(),
  applicationLink: z.string().startsWith('https://himalayas.app/'),
})

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' }

/** Turns the HTML of a description into plain text with one paragraph or list item per line. */
export function htmlToText(html) {
  return html
    .replace(/<li[^>]*>/gi, '\n- ')
    .replace(/<(br|\/p|\/div|\/h\d|\/ul|\/ol)[^>]*>/gi, '\n')
    .replace(/<[^>]*>/g, '')
    .replace(/&#(\d{1,6});/g, (_, code) => String.fromCodePoint(Math.min(Number(code), 0x10ffff)))
    .replace(/&(\w+);/g, (entity, name) => ENTITIES[name] ?? entity)
    .replace(/[^\S\n]+/g, ' ')
    .replace(/\s*\n\s*/g, '\n')
    .trim()
}

async function askHimalayas(query, beginner) {
  const address = new URL(ADDRESS)
  address.searchParams.set('q', query)
  address.searchParams.set('country', 'IN')
  if (beginner) address.searchParams.set('seniority', 'Entry-level')
  const headers = config.himalayasApiKey ? { Authorization: `Bearer ${config.himalayasApiKey}` } : {}
  try {
    let response
    try {
      response = await fetch(address, { headers, signal: AbortSignal.timeout(TIMEOUT_MS) })
    } catch (error) {
      // fetch throws a TypeError when the connection drops or the name does not resolve. Such
      // blips are often gone a second later, so try once more.
      if (error.name !== 'TypeError') throw error
      await new Promise((resolve) => setTimeout(resolve, RETRY_AFTER_MS))
      response = await fetch(address, { headers, signal: AbortSignal.timeout(TIMEOUT_MS) })
    }
    if (response.status === 401) console.warn('HIMALAYAS_API_KEY in .env is not accepted.')
    if (!response.ok) throw new Error(`HTTP ${response.status}`)
    const { jobs } = z.object({ jobs: z.array(z.unknown()) }).parse(await response.json())
    // Skip a listing that we cannot read, instead of showing none.
    return jobs.map((job) => Listing.safeParse(job).data).filter(Boolean)
  } catch (error) {
    console.warn('Job search failed.', describe(error))
    throw new HttpError(503, 'The job search is busy. Try again in a minute, or use LinkedIn or Naukri.')
  }
}

/** Names the cause of a failed search for the log, such as "TypeError: fetch failed (ENOTFOUND)". */
function describe(error) {
  if (error.name === 'Error') return error.message
  if (error.name === 'ZodError') return 'ZodError: the reply was not in the expected shape'
  const cause = error.cause?.code ?? error.cause?.name
  return `${error.name}: ${error.message}${cause ? ` (${cause})` : ''}`
}

// Searches are limited, and without a key the limit is shared with everyone. Keep results for an hour.
const cache = new Map()

export async function searchJobs(query, beginner) {
  const key = JSON.stringify([query.toLowerCase(), beginner])
  let saved = cache.get(key)
  if (!saved || saved.until < Date.now()) {
    saved = { listings: await askHimalayas(query, beginner), until: Date.now() + CACHE_MS }
    cache.delete(key)
    cache.set(key, saved)
    if (cache.size > CACHE_SIZE) cache.delete(cache.keys().next().value)
  }
  return saved.listings
    .filter(({ expiryDate }) => !expiryDate || expiryDate * 1000 > Date.now())
    .map((job) => ({
      url: job.applicationLink,
      title: job.title,
      company: job.companyName,
      level: job.seniority?.join(', ') ?? '',
      type: job.employmentType ?? '',
      date: new Date(job.pubDate * 1000).toISOString().slice(0, 10),
      description: htmlToText(job.description).slice(0, MAX_DESCRIPTION),
    }))
}
