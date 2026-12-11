/**
 * Reminders that nobody asks for: the backend runs these checks a few times a day (server.js).
 * Each one sends at most one message per user per day or week, however often it runs.
 */
import { db } from '../../core/db.js'
import { searchJobs } from '../matching/search.js'
import { notify } from './service.js'

const DAY = 24 * 60 * 60 * 1000
// Read notifications are deleted after this long.
const KEEP_DAYS = 90

const day = (moment) => moment.toISOString().slice(0, 10)

/** The Monday of this week (UTC), so "this week" has one key. */
export function weekKey(now) {
  const monday = new Date(now.getTime() - ((now.getUTCDay() + 6) % 7) * DAY)
  return day(monday)
}

/**
 * "You haven't studied this week": the user's newest roadmap is older than 3 days, still has open
 * tasks, and no task was ticked in the last 7 days.
 */
export async function remindToStudy(now = new Date()) {
  const roadmaps = await db.roadmap.findMany({
    where: { createdAt: { lt: new Date(now.getTime() - 3 * DAY) } },
    select: { userId: true, items: { select: { completed: true, completedAt: true } } },
    orderBy: { id: 'desc' },
  })
  const seen = new Set()
  let sent = 0
  for (const { userId, items } of roadmaps) {
    if (seen.has(userId)) continue
    seen.add(userId)
    const open = items.filter(({ completed }) => !completed).length
    const studied = items.some(({ completedAt }) => completedAt && now - completedAt < 7 * DAY)
    if (!open || studied) continue
    const done = await notify(userId, {
      kind: 'study',
      key: weekKey(now),
      title: "You haven't studied this week",
      body: `You have ${open} open ${open === 1 ? 'task' : 'tasks'} on your learning roadmap. Even one hour this week keeps you on track.`,
      link: 'roadmap',
    })
    if (done) sent++
  }
  return sent
}

/**
 * "New jobs for you": jobs for the user's target role posted since yesterday.
 * Users with the same role share one search, and the job search keeps results for an hour.
 */
export async function findNewJobs(now = new Date()) {
  const users = await db.user.findMany({
    where: { targetRole: { not: null }, emailVerified: true },
    select: { id: true, targetRole: true },
  })
  const key = day(now)
  const since = day(new Date(now.getTime() - DAY))
  const counts = new Map()
  let sent = 0
  for (const { id, targetRole } of users) {
    const role = targetRole.trim()
    if (!role) continue
    const already = await db.notification.findUnique({
      where: { userId_dedupeKey: { userId: id, dedupeKey: `jobs:${key}` } },
      select: { id: true },
    })
    if (already) continue
    const search = role.toLowerCase()
    if (!counts.has(search)) {
      try {
        const listings = await searchJobs(role, true)
        counts.set(search, listings.filter(({ date }) => date >= since).length)
      } catch {
        // The job search is busy. Try again at the next check.
        counts.set(search, 0)
      }
    }
    const count = counts.get(search)
    if (!count) continue
    const done = await notify(id, {
      kind: 'jobs',
      key,
      title: 'New jobs for you',
      body: `${count} new ${role} ${count === 1 ? 'job was' : 'jobs were'} posted since yesterday. Match one with your resume.`,
      link: 'match',
    })
    if (done) sent++
  }
  return sent
}

const when = (days) => (days === 0 ? 'today' : days === 1 ? 'tomorrow' : `in ${days} days`)

/**
 * "Apply soon": a tracked job's deadline is today or in the next 2 days. One message per job and date,
 * so changing the date sends a new one. Jobs with an offer or a rejection are left alone.
 */
export async function remindDeadlines(now = new Date()) {
  const today = new Date(`${day(now)}T00:00:00Z`)
  const list = await db.application.findMany({
    where: {
      status: { in: ['saved', 'applied', 'interview'] },
      deadline: { gte: today, lte: new Date(today.getTime() + 2 * DAY) },
    },
    select: { id: true, userId: true, title: true, company: true, status: true, deadline: true },
  })
  let sent = 0
  for (const { id, userId, title, company, status, deadline } of list) {
    const days = Math.round((deadline - today) / DAY)
    const job = company ? `${title} at ${company}` : title
    const date = deadline.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'UTC' })
    const done = await notify(userId, {
      kind: 'deadline',
      key: `${id}:${day(deadline)}`,
      // Cut to fit the notification's columns: a job title can be long.
      title: (status === 'saved' ? `Apply ${when(days)}: ${title}` : `Coming up ${when(days)}: ${title}`).slice(0, 200),
      body: (status === 'saved'
        ? `The last day to apply for ${job} is ${date}. Your card is on the Applications board.`
        : `You set ${date} as the date for ${job}. Check your notes on the Applications board.`
      ).slice(0, 500),
      link: 'applications',
    })
    if (done) sent++
  }
  return sent
}

/** Runs every check. One failing does not stop the others. */
export async function runChecks(now = new Date()) {
  const checks = [
    ['study reminders', () => remindToStudy(now)],
    ['new jobs', () => findNewJobs(now)],
    ['deadlines', () => remindDeadlines(now)],
    [
      'old notifications',
      () => db.notification.deleteMany({ where: { readAt: { lt: new Date(now.getTime() - KEEP_DAYS * DAY) } } }),
    ],
  ]
  for (const [name, check] of checks) {
    try {
      await check()
    } catch (error) {
      console.error(`Notifications: the ${name} check failed. (${error.message})`)
    }
  }
}

/** Starts the checks a minute after the backend starts, then every 6 hours. */
export function startChecks() {
  const run = () => runChecks()
  setTimeout(run, 60 * 1000).unref()
  setInterval(run, 6 * 60 * 60 * 1000).unref()
}
