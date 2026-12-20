/**
 * The Admin panel: numbers about the app, reported jobs, companies, users, payments and feedback.
 * Only the emails in ADMIN_EMAILS may use it (requireAdmin). Every change says who made it in the terminal.
 */
import { Router } from 'express'
import { z } from 'zod'
import { isAdmin, requireAdmin } from '../../core/auth.js'
import { day } from '../../core/dates.js'
import { db } from '../../core/db.js'
import { HttpError, validate } from '../../core/errors.js'
import { limitPerUser, toId } from '../../core/requests.js'
import { acceptsApplications } from '../hiring/service.js'
import { notify } from '../notifications/service.js'

const SHOWN = 100
const DAY = 24 * 60 * 60 * 1000

const ListQuery = z.object({
  q: z.string().trim().max(100, 'Use at most 100 characters.').default(''),
  filter: z.string().trim().max(20).default(''),
})
const VerifiedBody = z.object({ verified: z.boolean('Choose yes or no.') }, 'Choose yes or no.')
const BlockBody = z.object({ blocked: z.boolean('Choose yes or no.') }, 'Choose yes or no.')

// % and _ would match any text in a search.
const contains = (q) => ({ contains: q.replace(/[\\%_]/g, '\\$&') })
const log = (req, what) => console.info(`Admin ${req.user.email}: ${what}`)

const tell = (userId, key, title, body, link) =>
  notify(userId, { kind: 'admin', key, title, body: body.slice(0, 500), link }).catch((error) =>
    console.error(`Could not save the admin notification. (${error.message})`),
  )

export function adminRouter() {
  const router = Router()
  const limitChanges = limitPerUser(120, 'Too many changes. Please try again in 15 minutes.')

  router.get('/admin/overview', requireAdmin, async (req, res) => {
    const since = new Date(Date.now() - 13 * DAY)
    since.setUTCHours(0, 0, 0, 0)
    const [types, blocked, premium, posts, companies, applications, revenue, reports, feedback, signups] = await Promise.all([
      db.user.groupBy({ by: ['accountType'], _count: { _all: true } }),
      db.user.count({ where: { blockedAt: { not: null } } }),
      db.user.count({ where: { premiumUntil: { gt: new Date() } } }),
      db.jobPost.groupBy({ by: ['status'], _count: { _all: true } }),
      db.company.groupBy({ by: ['verified'], _count: { _all: true } }),
      db.application.count(),
      db.payment.aggregate({ where: { status: 'paid' }, _sum: { amount: true }, _count: { _all: true } }),
      db.jobPost.count({ where: { status: 'review' } }),
      db.feedback.aggregate({ _avg: { rating: true }, _count: { _all: true } }),
      db.user.findMany({ where: { createdAt: { gte: since } }, select: { createdAt: true } }),
    ])
    const count = (rows, key, value) => rows.find((row) => row[key] === value)?._count._all ?? 0
    const days = Array.from({ length: 14 }, (_, i) => day(new Date(since.getTime() + i * DAY)))
    res.json({
      users: { seekers: count(types, 'accountType', 'seeker'), recruiters: count(types, 'accountType', 'recruiter'), blocked, premium },
      jobs: Object.fromEntries(['open', 'paused', 'closed', 'review'].map((status) => [status, count(posts, 'status', status)])),
      companies: { verified: count(companies, 'verified', true), unverified: count(companies, 'verified', false) },
      applications,
      revenue: { rupees: (revenue._sum.amount ?? 0) / 100, payments: revenue._count._all },
      reported_jobs: reports,
      feedback: { count: feedback._count._all, average: feedback._avg.rating ? Math.round(feedback._avg.rating * 10) / 10 : null },
      signups: days.map((date) => ({ day: date, count: signups.filter(({ createdAt }) => day(createdAt) === date).length })),
    })
  })

  // Hidden jobs first, then any other job that has reports.
  router.get('/admin/reports', requireAdmin, async (req, res) => {
    const posts = await db.jobPost.findMany({
      where: { reports: { some: {} } },
      include: {
        company: { select: { name: true, verified: true, website: true, user: { select: { email: true } } } },
        reports: { include: { user: { select: { email: true } } }, orderBy: { id: 'desc' } },
      },
      orderBy: { id: 'desc' },
      take: SHOWN,
    })
    posts.sort((a, b) => (b.status === 'review') - (a.status === 'review'))
    res.json(
      posts.map((post) => ({
        id: post.id,
        title: post.title,
        description: post.description,
        status: post.status,
        company: { name: post.company.name, verified: post.company.verified, website: post.company.website, email: post.company.user.email },
        reports: post.reports.map(({ reason, note, createdAt, user }) => ({ reason, note, by: user.email, date: day(createdAt) })),
      })),
    )
  })

  // The job was fine: it can be seen again and its reports are cleared.
  router.post('/admin/jobs/:postId/restore', requireAdmin, limitChanges, async (req, res) => {
    const post = await db.jobPost.findUnique({ where: { id: toId(req.params.postId) }, include: { company: true } })
    if (!post) throw new HttpError(404, 'Job not found.')
    const status = post.status === 'review' ? (acceptsApplications({ ...post, status: 'open' }) ? 'open' : 'closed') : post.status
    await db.$transaction([db.jobReport.deleteMany({ where: { postId: post.id } }), db.jobPost.update({ where: { id: post.id }, data: { status } })])
    log(req, `restored job ${post.id}`)
    await tell(post.company.userId, `${post.id}:restored:${Date.now()}`, 'Your job is visible again', `We checked "${post.title}" and it is fine. Job seekers can see it again.`, `postings/${post.id}`)
    res.json({ status })
  })

  // The job breaks the rules: it is closed for good, and stays closed.
  router.post('/admin/jobs/:postId/remove', requireAdmin, limitChanges, async (req, res) => {
    const post = await db.jobPost.findUnique({ where: { id: toId(req.params.postId) }, include: { company: true } })
    if (!post) throw new HttpError(404, 'Job not found.')
    await db.jobPost.update({ where: { id: post.id }, data: { status: 'closed', featuredUntil: null } })
    log(req, `removed job ${post.id}`)
    await tell(post.company.userId, `${post.id}:removed`, 'Your job was removed', `We checked "${post.title}" after reports from job seekers, and removed it because it breaks the rules for jobs on SkillSetu.`, `postings/${post.id}`)
    res.json({ status: 'closed' })
  })

  router.get('/admin/companies', requireAdmin, async (req, res) => {
    const { q, filter } = validate(ListQuery, req.query)
    const companies = await db.company.findMany({
      where: {
        ...(q && { OR: [{ name: contains(q) }, { website: contains(q) }, { contactEmail: contains(q) }] }),
        ...(filter === 'verified' && { verified: true }),
        ...(filter === 'unverified' && { verified: false }),
      },
      include: { user: { select: { email: true, blockedAt: true } }, _count: { select: { posts: true } } },
      orderBy: { id: 'desc' },
      take: SHOWN,
    })
    res.json(
      companies.map((company) => ({
        id: company.id,
        name: company.name,
        website: company.website,
        industry: company.industry,
        city: company.city,
        contact_email: company.contactEmail,
        account_email: company.user.email,
        blocked: Boolean(company.user.blockedAt),
        verified: company.verified,
        jobs: company._count.posts,
        created: day(company.createdAt),
      })),
    )
  })

  router.patch('/admin/companies/:companyId', requireAdmin, limitChanges, async (req, res) => {
    const { verified } = validate(VerifiedBody, req.body)
    const company = await db.company.findUnique({ where: { id: toId(req.params.companyId) } })
    if (!company) throw new HttpError(404, 'Company not found.')
    await db.company.update({ where: { id: company.id }, data: { verified } })
    log(req, `${verified ? 'verified' : 'unverified'} company ${company.id}`)
    if (verified && !company.verified) await tell(company.userId, `company:${company.id}:verified:${Date.now()}`, 'Your company is verified', `The SkillSetu team checked ${company.name}. Your jobs now show "Verified company".`, 'postings')
    res.json({ verified })
  })

  router.get('/admin/users', requireAdmin, async (req, res) => {
    const { q, filter } = validate(ListQuery, req.query)
    const users = await db.user.findMany({
      where: {
        ...(q && { OR: [{ email: contains(q) }, { name: contains(q) }] }),
        ...(['seeker', 'recruiter'].includes(filter) && { accountType: filter }),
        ...(filter === 'blocked' && { blockedAt: { not: null } }),
        ...(filter === 'premium' && { premiumUntil: { gt: new Date() } }),
      },
      select: { id: true, email: true, name: true, accountType: true, emailVerified: true, blockedAt: true, premiumUntil: true, createdAt: true, _count: { select: { applications: true } } },
      orderBy: { id: 'desc' },
      take: SHOWN,
    })
    res.json(
      users.map((user) => ({
        id: user.id,
        email: user.email,
        name: user.name,
        type: user.accountType,
        confirmed: user.emailVerified,
        blocked: Boolean(user.blockedAt),
        premium: Boolean(user.premiumUntil && user.premiumUntil > new Date()),
        admin: isAdmin(user.email),
        applications: user._count.applications,
        created: day(user.createdAt),
      })),
    )
  })

  // Blocking logs the user out everywhere. A blocked recruiter's open jobs are closed, so nobody applies to them.
  router.patch('/admin/users/:userId/block', requireAdmin, limitChanges, async (req, res) => {
    const { blocked } = validate(BlockBody, req.body)
    const user = await db.user.findUnique({ where: { id: toId(req.params.userId) } })
    if (!user) throw new HttpError(404, 'User not found.')
    if (user.id === req.user.id || isAdmin(user.email)) throw new HttpError(409, 'An admin cannot be blocked here. Remove the email from ADMIN_EMAILS first.')
    await db.$transaction([
      db.user.update({ where: { id: user.id }, data: { blockedAt: blocked ? new Date() : null } }),
      ...(blocked
        ? [
            db.session.deleteMany({ where: { userId: user.id } }),
            db.jobPost.updateMany({ where: { company: { userId: user.id }, status: { in: ['open', 'paused'] } }, data: { status: 'closed' } }),
          ]
        : []),
    ])
    log(req, `${blocked ? 'blocked' : 'unblocked'} user ${user.id}`)
    res.json({ blocked })
  })

  router.get('/admin/payments', requireAdmin, async (req, res) => {
    const payments = await db.payment.findMany({
      include: { user: { select: { email: true } }, post: { select: { title: true } } },
      orderBy: { id: 'desc' },
      take: SHOWN,
    })
    res.json(
      payments.map(({ id, plan, amount, status, orderId, paymentId, createdAt, paidAt, user, post }) => ({
        id,
        plan,
        amount: amount / 100,
        status,
        order_id: orderId,
        payment_id: paymentId,
        email: user.email,
        job: post?.title ?? null,
        date: (paidAt ?? createdAt).toISOString(),
      })),
    )
  })

  router.get('/admin/feedback', requireAdmin, async (req, res) => {
    const feedback = await db.feedback.findMany({ include: { user: { select: { email: true } } }, orderBy: { id: 'desc' }, take: SHOWN })
    res.json(feedback.map(({ id, rating, topic, message, createdAt, user }) => ({ id, rating, topic, message, email: user.email, date: day(createdAt) })))
  })

  return router
}
