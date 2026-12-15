/** The public profile page at /u/<slug>: off by default, and it shows only what the user chose. Owner: Shreya. */
import { Router } from 'express'
import { rateLimit } from 'express-rate-limit'
import { z } from 'zod'
import { requireSeeker } from '../../core/auth.js'
import { db } from '../../core/db.js'
import { HttpError, validate } from '../../core/errors.js'
import { badgeToJson } from '../badges/service.js'

/** The parts a public page can show. The name is always shown; email, phone and resumes never are. */
export const PARTS = ['photo', 'about', 'goal', 'education', 'city', 'links', 'badges', 'roadmaps', 'tests']
/** Turned on the first time, so the page is useful but leaves out the photo and the city. */
export const DEFAULT_PARTS = ['about', 'goal', 'education', 'links', 'badges', 'roadmaps', 'tests']
const MAX_TESTS = 5

const SLUG = /^[a-z0-9](?:[a-z0-9-]{1,28}[a-z0-9])$/
const RESERVED = new Set(['me', 'admin', 'api', 'login', 'signup', 'settings', 'profile', 'skillbridge', 'careerpilot', 'skillsetu', 'support', 'help'])

const SettingsBody = z.object(
  {
    enabled: z.boolean('Choose whether the page is public.'),
    slug: z
      .string('Choose your link.')
      .trim()
      .toLowerCase()
      .refine((slug) => slug.length >= 3 && slug.length <= 30, 'Use 3 to 30 characters for your link.')
      .refine((slug) => SLUG.test(slug) && !slug.includes('--'), 'Use only letters, numbers and single hyphens, like shreya-darji.')
      .refine((slug) => !RESERVED.has(slug), 'That link is reserved. Choose another one.'),
    show: z.array(z.enum(PARTS, 'Choose what to show.'), 'Choose what to show.').max(PARTS.length),
  },
  'Choose your link.',
)

/** "Shreya Darji" becomes "shreya-darji". */
const toSlug = (text) =>
  text
    .normalize('NFKD')
    .replace(/[^\w\s-]/g, '')
    .toLowerCase()
    .replace(/[\s_-]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 24)
    .replace(/-$/, '')

/** A free link based on the name, like "shreya-darji" or "shreya-darji-2". */
async function suggestSlug(name, userId) {
  let base = toSlug(name || '')
  if (base.length < 3 || RESERVED.has(base)) base = `student-${userId}`
  for (let n = 1; n < 50; n++) {
    const slug = n === 1 ? base : `${base}-${n}`
    const owner = await db.profile.findUnique({ where: { publicSlug: slug }, select: { userId: true } })
    if (!owner || owner.userId === userId) return slug
  }
  return `student-${userId}`
}

const settingsToJson = (profile, suggested) => ({
  enabled: !!profile?.publicOn,
  slug: profile?.publicSlug ?? suggested,
  show: Array.isArray(profile?.publicShow) ? profile.publicShow.filter((part) => PARTS.includes(part)) : DEFAULT_PARTS,
})

const day = (moment) => moment.toISOString().slice(0, 10)

/** Roadmaps with every task ticked: the job, its topics, hours and when the last task was done. */
async function finishedRoadmaps(userId) {
  const roadmaps = await db.roadmap.findMany({
    where: { userId, items: { some: {}, none: { completed: false } } },
    include: { job: { select: { title: true } }, items: true },
    orderBy: { id: 'desc' },
  })
  return roadmaps.map(({ id, job, items }) => {
    const done = items.map(({ completedAt }) => completedAt).filter(Boolean)
    return {
      id,
      title: job.title,
      topics: [...new Set(items.map(({ topic }) => topic))].slice(0, 8),
      tasks: items.length,
      hours: Math.round(items.reduce((sum, { estimatedHours }) => sum + estimatedHours, 0)),
      weeks: Math.max(...items.map(({ week }) => week)),
      finished: done.length ? day(new Date(Math.max(...done))) : null,
    }
  })
}

/** The best score on each job's practice test, best first. Skill tests show as badges instead. */
async function bestTests(userId) {
  const tests = await db.interview.findMany({
    where: { userId, status: 'completed', skill: null, overallScore: { not: null } },
    include: { job: { select: { title: true } } },
    orderBy: { id: 'desc' },
  })
  const best = new Map()
  for (const { job, overallScore, createdAt } of tests) {
    const old = best.get(job.title)
    if (!old || overallScore > old.percent) best.set(job.title, { title: job.title, percent: Math.round(overallScore), date: day(createdAt) })
  }
  return [...best.values()].sort((a, b) => b.percent - a.percent).slice(0, MAX_TESTS)
}

/** The public page: only the chosen parts. Anything not chosen is not read or not sent. */
async function publicPage(user, profile) {
  const show = new Set(settingsToJson(profile).show)
  const page = { name: user.name || 'SkillSetu student', member_since: day(user.createdAt).slice(0, 4), show: [...show] }
  if (show.has('photo')) page.photo = user.image || null
  if (show.has('about')) page.about = profile.about || null
  if (show.has('goal')) page.goal = user.targetRole || null
  if (show.has('city')) page.city = profile.city || null
  if (show.has('education')) {
    const { college, course, graduationYear } = profile
    page.education = college || course || graduationYear ? { college, course, graduation_year: graduationYear } : null
  }
  if (show.has('links')) {
    page.links = ['linkedin', 'github', 'portfolio'].filter((key) => profile[key]).map((key) => ({ kind: key, url: profile[key] }))
  }
  const [badges, roadmaps, tests] = await Promise.all([
    show.has('badges') ? db.skillBadge.findMany({ where: { userId: user.id }, orderBy: [{ percent: 'desc' }, { skill: 'asc' }] }) : null,
    show.has('roadmaps') ? finishedRoadmaps(user.id) : null,
    show.has('tests') ? bestTests(user.id) : null,
  ])
  if (badges) page.badges = badges.map(badgeToJson)
  if (roadmaps) page.roadmaps = roadmaps
  if (tests) page.tests = tests
  return page
}

/** For the owner only: every part, so the settings can say what each one would add. */
const ownPreview = (user, profile) => publicPage(user, { ...(profile ?? {}), publicShow: PARTS })

export function publicRouter() {
  const router = Router()
  // Slows down anyone trying link after link.
  const limitViews = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 300,
    message: { detail: 'Too many requests. Please try again in 15 minutes.' },
  })

  router.get('/users/me/public', requireSeeker, async (req, res) => {
    const user = await db.user.findUnique({ where: { id: req.user.id }, include: { profile: true } })
    const settings = settingsToJson(user.profile, await suggestSlug(user.name, user.id))
    res.json({ ...settings, preview: await ownPreview(user, user.profile) })
  })

  router.put('/users/me/public', requireSeeker, async (req, res) => {
    const { enabled, slug, show } = validate(SettingsBody, req.body)
    const userId = req.user.id
    const taken = await db.profile.findUnique({ where: { publicSlug: slug }, select: { userId: true } })
    if (taken && taken.userId !== userId) throw new HttpError(409, 'That link is taken. Try adding a number or your surname.')
    const data = { publicOn: enabled, publicSlug: slug, publicShow: PARTS.filter((part) => show.includes(part)) }
    try {
      const profile = await db.profile.upsert({ where: { userId }, create: { userId, ...data }, update: data })
      const user = await db.user.findUnique({ where: { id: userId } })
      res.json({ ...settingsToJson(profile), preview: await ownPreview(user, profile) })
    } catch (error) {
      // Someone else took it at the same moment.
      if (error.code === 'P2002') throw new HttpError(409, 'That link is taken. Try adding a number or your surname.')
      throw error
    }
  })

  // Anyone can open this, without logging in. A private or unknown page looks the same: not found.
  router.get('/public/:slug', limitViews, async (req, res) => {
    const slug = String(req.params.slug).toLowerCase()
    const profile = SLUG.test(slug) && (await db.profile.findUnique({ where: { publicSlug: slug }, include: { user: true } }))
    if (!profile?.publicOn) throw new HttpError(404, 'This profile is private or does not exist.')
    res.set('Cache-Control', 'no-store')
    res.json(await publicPage(profile.user, profile))
  })

  return router
}
