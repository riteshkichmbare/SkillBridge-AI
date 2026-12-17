/**
 * Reminders that nobody asks for: the backend runs these checks a few times a day (server.js).
 * Each one sends at most one message per user per day or week, however often it runs.
 */
import { db } from '../../core/db.js'
import { verifiedSkills } from '../badges/service.js'
import { findResume, resumeSkills } from '../hiring/seeker.js'
import { openWhere, scoreFor, withCompany } from '../hiring/service.js'
import { searchJobs } from '../matching/search.js'
import { notify } from './service.js'

const DAY = 24 * 60 * 60 * 1000
// Read notifications are deleted after this long.
const KEEP_DAYS = 90
// So is the login history. The privacy policy says so too.
const ACTIVITY_DAYS = 90

const day = (moment) => moment.toISOString().slice(0, 10)

// Interviews and emails go by India time.
const IST = 'Asia/Kolkata'
const indiaDay = (moment) => moment.toLocaleDateString('en-CA', { timeZone: IST })
const indiaHour = (moment) => Number(moment.toLocaleString('en-GB', { timeZone: IST, hour: 'numeric', hourCycle: 'h23' }))
const indiaTime = (moment) => moment.toLocaleString('en-IN', { timeZone: IST, hour: 'numeric', minute: '2-digit' })
// No emails at night: reminders and alerts wait until morning.
const daytime = (now, from) => indiaHour(now) >= from && indiaHour(now) < 21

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

// A job counts as a match from this score.
const ALERT_SCORE = 50
const ALERT_WHY = 'You get this weekly email because job alerts are on. Turn them off in Settings'

/**
 * Once a week: "3 new jobs match your skills this week". Jobs posted on SkillSetu in the last 7 days,
 * scored against the job seeker's newest confirmed resume, without the jobs they applied to already.
 * It comes by email too, unless they turned job alerts off.
 */
export async function alertNewJobs(now = new Date()) {
  if (!daytime(now, 9)) return 0
  const posts = await db.jobPost.findMany({
    where: { ...openWhere(), createdAt: { gte: new Date(now.getTime() - 7 * DAY) } },
    include: withCompany,
  })
  if (!posts.length) return 0
  const users = await db.user.findMany({
    where: { accountType: 'seeker', emailVerified: true, jobAlerts: true, resumes: { some: { confirmed: true } } },
    select: { id: true, applications: { select: { postId: true } } },
  })
  const key = weekKey(now)
  let sent = 0
  for (const { id, applications } of users) {
    const already = await db.notification.findUnique({
      where: { userId_dedupeKey: { userId: id, dedupeKey: `alert:${key}` } },
      select: { id: true },
    })
    if (already) continue
    const applied = new Set(applications.map(({ postId }) => postId))
    const [resume, verified] = await Promise.all([findResume(id), verifiedSkills(id)])
    const skills = resumeSkills(resume)
    const scored = await Promise.all(
      posts.filter((post) => !applied.has(post.id)).map(async (post) => ({ post, ...(await scoreFor(post, skills, id, verified)) })),
    )
    const matches = scored.filter(({ score }) => score >= ALERT_SCORE).sort((a, b) => b.score - a.score)
    if (!matches.length) continue
    const n = matches.length
    const best = matches.slice(0, 3).map(({ post, score }) => `${post.title} at ${post.company.name} (${Math.round(score)}% match)`)
    const done = await notify(id, {
      kind: 'alert',
      key,
      title: `${n} new ${n === 1 ? 'job matches' : 'jobs match'} your skills this week`,
      body: `${best.join('; ')}${n > 3 ? `; and ${n - 3} more` : ''}. Apply before they close.`,
      link: 'openings',
      email: ALERT_WHY,
    })
    if (done) sent++
  }
  return sent
}

const REMINDER_WHY = 'You get this email because you have an interview on SkillSetu. Your other email settings are in Settings'
const MAX_LISTED = 5

/**
 * Interview reminders by email and in the bell, to the job seeker and the recruiter: the day before
 * (from 9 am) and on the morning of the interview (from 7 am), India time. Someone invited in the last
 * 3 hours just got the invitation, so they get no reminder yet. A new interview time means new reminders.
 */
export async function remindInterviews(now = new Date()) {
  if (!daytime(now, 7)) return 0
  const today = indiaDay(now)
  const tomorrow = indiaDay(new Date(now.getTime() + DAY))
  const interviews = await db.application.findMany({
    where: { stage: 'interview', interviewAt: { gt: now, lt: new Date(now.getTime() + 2 * DAY) } },
    select: {
      id: true, userId: true, name: true, interviewAt: true, interviewInfo: true, interviewReply: true, stageAt: true,
      post: { select: { title: true, company: { select: { name: true, userId: true } } } },
    },
    orderBy: { interviewAt: 'asc' },
  })
  const due = interviews
    .map((interview) => {
      const date = indiaDay(interview.interviewAt)
      const when = date === today ? 'today' : date === tomorrow && indiaHour(now) >= 9 ? 'tomorrow' : null
      return { ...interview, date, when }
    })
    .filter(({ when }) => when)

  let sent = 0
  // The job seeker: one reminder for each interview. Not after asking for another time.
  for (const { id, userId, interviewAt, interviewInfo, interviewReply, stageAt, post, when } of due) {
    if (interviewReply === 'change' || now - stageAt < 3 * 60 * 60 * 1000) continue
    const done = await notify(userId, {
      kind: 'interview',
      key: `${id}:${interviewAt.toISOString()}:${when}`,
      title: `Your interview is ${when}`,
      // The details last, so a meeting link ends the text.
      body: `${post.title} at ${post.company.name}, ${when} at ${indiaTime(interviewAt)} (India time). Good luck!${interviewInfo ? ` Details: ${interviewInfo}` : ''}`.slice(0, 500),
      link: 'applications',
      email: REMINDER_WHY,
    })
    if (done) sent++
  }

  // The recruiter: one reminder a day, with all of that day's interviews.
  const byRecruiter = new Map()
  for (const interview of due) {
    const group = `${interview.post.company.userId}|${interview.date}|${interview.when}`
    byRecruiter.set(group, [...(byRecruiter.get(group) ?? []), interview])
  }
  for (const [group, list] of byRecruiter) {
    const [recruiterId, date, when] = group.split('|')
    const lines = list
      .slice(0, MAX_LISTED)
      .map(({ name, interviewAt, interviewReply, post }) =>
        `${indiaTime(interviewAt)}: ${name}, ${post.title}${interviewReply === 'change' ? ' (asked for another time)' : ''}`)
    const more = list.length > MAX_LISTED ? `, and ${list.length - MAX_LISTED} more` : ''
    const done = await notify(Number(recruiterId), {
      kind: 'interviews',
      key: `${date}:${when}`,
      title: list.length === 1 ? `You have an interview ${when}` : `You have ${list.length} interviews ${when}`,
      body: `${lines.join('; ')}${more} (India time).`.slice(0, 500),
      link: 'dashboard',
      email: REMINDER_WHY,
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
    ['job alerts', () => alertNewJobs(now)],
    ['interview reminders', () => remindInterviews(now)],
    [
      'old notifications',
      () => db.notification.deleteMany({ where: { readAt: { lt: new Date(now.getTime() - KEEP_DAYS * DAY) } } }),
    ],
    // Both hold IP addresses, so they are not kept longer than the privacy policy says.
    ['old logins', () => db.session.deleteMany({ where: { expiresAt: { lt: now } } })],
    [
      'old login history',
      () => db.activity.deleteMany({ where: { createdAt: { lt: new Date(now.getTime() - ACTIVITY_DAYS * DAY) } } }),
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

/**
 * Starts the checks a minute after the backend starts, then every 6 hours.
 * Interview reminders are checked every 10 minutes too, so the morning one comes in the morning.
 */
export function startChecks() {
  const run = () => runChecks()
  setTimeout(run, 60 * 1000).unref()
  setInterval(run, 6 * 60 * 60 * 1000).unref()
  const remind = () => remindInterviews().catch((error) => console.error(`Notifications: the interview reminders failed. (${error.message})`))
  setInterval(remind, 10 * 60 * 1000).unref()
}
