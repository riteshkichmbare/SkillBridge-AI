/**
 * Payments through Razorpay (https://razorpay.com/docs/payments/server-integration/nodejs/). Test mode keys work.
 * The server decides the price and what it buys; the browser only opens Razorpay's checkout and sends back the
 * signed result, which is checked with the secret key before anything is switched on.
 */
import { createHmac, timingSafeEqual } from 'node:crypto'
import { Router } from 'express'
import { z } from 'zod'
import { requireUser } from '../../core/auth.js'
import { config } from '../../core/config.js'
import { indiaDayTime } from '../../core/dates.js'
import { db } from '../../core/db.js'
import { HttpError, validate } from '../../core/errors.js'
import { limitPerUser, toId } from '../../core/requests.js'
import { acceptsApplications } from '../hiring/service.js'
import { notify } from '../notifications/service.js'
import { usageOf } from './usage.js'

const DAY = 24 * 60 * 60 * 1000

/** What can be bought. Amounts are in paise: 9900 is ₹99. */
export const PLANS = {
  premium: { amount: 9900, days: 30, title: 'SkillSetu Premium, 30 days', for: 'seeker' },
  featured: { amount: 19900, days: 30, title: 'Featured job, 30 days', for: 'recruiter' },
}

const OrderBody = z.object(
  { plan: z.enum(Object.keys(PLANS), 'Choose a plan.'), post_id: z.int32().positive().nullish() },
  'Choose a plan.',
)
const id = (what) => z.string(what).trim().regex(/^[A-Za-z0-9_]{6,64}$/, what)
const VerifyBody = z.object(
  {
    razorpay_order_id: id('The payment could not be checked.'),
    razorpay_payment_id: id('The payment could not be checked.'),
    razorpay_signature: z.string('The payment could not be checked.').regex(/^[0-9a-f]{64}$/, 'The payment could not be checked.'),
  },
  'The payment could not be checked.',
)

const authHeader = () => `Basic ${Buffer.from(`${config.razorpayKeyId}:${config.razorpayKeySecret}`).toString('base64')}`

const enabled = () => Boolean(config.razorpayKeyId && config.razorpayKeySecret)

/** Creates an order at Razorpay. Its id ties the payment to this amount. */
async function createOrder(amount, receipt, notes) {
  const response = await fetch('https://api.razorpay.com/v1/orders', {
    method: 'POST',
    headers: {
      Authorization: authHeader(),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ amount, currency: 'INR', receipt, notes }),
    signal: AbortSignal.timeout(15_000),
  }).catch(() => null)
  if (!response?.ok) {
    console.error(`Razorpay did not create an order. (${response ? response.status : 'no answer'})`)
    throw new HttpError(502, 'The payment could not be started. Please try again in a minute.')
  }
  return response.json()
}

/** Razorpay signs "order_id|payment_id" with the secret key. Only Razorpay and this server know that key. */
export function signatureIsValid(orderId, paymentId, signature) {
  const expected = createHmac('sha256', config.razorpayKeySecret).update(`${orderId}|${paymentId}`).digest()
  const given = Buffer.from(signature, 'hex')
  return given.length === expected.length && timingSafeEqual(given, expected)
}

/** From the later of now and the old end date, so paying early adds the days instead of losing them. */
const extend = (until, days) => new Date(Math.max(Date.now(), until?.getTime() ?? 0) + days * DAY)

const paymentToJson = ({ id: paymentId, plan, amount, status, createdAt, paidAt, post }) => ({
  id: paymentId,
  plan,
  title: PLANS[plan]?.title ?? plan,
  job: post?.title ?? null,
  amount: amount / 100,
  status,
  date: (paidAt ?? createdAt).toISOString(),
})

/**
 * Marks an order paid and switches on what it bought. Only one caller can do it, even if two arrive at once:
 * the checkout's reply and the check of unfinished payments may both see the same payment.
 */
async function activate(payment, paymentId) {
  const { days } = PLANS[payment.plan]
  const paidAt = new Date()
  const done = await db.$transaction(async (tx) => {
    // Only one request may turn "created" into "paid", even if two arrive at once.
    const { count } = await tx.payment.updateMany({
      where: { id: payment.id, status: 'created' },
      data: { status: 'paid', paymentId: paymentId, paidAt },
    })
    if (!count) return false
    if (payment.plan === 'premium') {
      const user = await tx.user.findUniqueOrThrow({ where: { id: payment.userId }, select: { premiumUntil: true } })
      await tx.user.update({ where: { id: payment.userId }, data: { premiumUntil: extend(user.premiumUntil, days) } })
    } else if (payment.postId) {
      const post = await tx.jobPost.findUniqueOrThrow({ where: { id: payment.postId }, select: { featuredUntil: true } })
      await tx.jobPost.update({ where: { id: payment.postId }, data: { featuredUntil: extend(post.featuredUntil, days) } })
    }
    return true
  })
  const saved = await db.payment.findUniqueOrThrow({ where: { id: payment.id }, include: { post: true, user: { select: { premiumUntil: true } } } })
  if (done) {
    const until = payment.plan === 'premium' ? saved.user.premiumUntil : (await db.jobPost.findUnique({ where: { id: payment.postId ?? 0 } }))?.featuredUntil
    await notify(payment.userId, {
      kind: 'payment',
      key: String(payment.id),
      title: payment.plan === 'premium' ? 'Premium is on' : 'Your job is featured',
      body: `Thank you for your payment of ₹${payment.amount / 100}. ${payment.plan === 'premium' ? 'Premium' : `"${payment.post?.title}" stays featured`} until ${until ? indiaDayTime(until) : 'the end of the plan'} (India time).`.slice(0, 500),
      link: payment.plan === 'premium' ? 'dashboard' : 'postings',
    }).catch((error) => console.error(`Could not save the payment notification. (${error.message})`))
  }
  return { done, saved }
}

/**
 * Someone may pay and close the tab before the checkout's reply reaches us. Their orders from the last day are
 * asked about at Razorpay when they open the Plans page, and a captured payment of the full amount is switched on.
 */
async function settlePending(userId) {
  const pending = await db.payment.findMany({ where: { userId, status: 'created', createdAt: { gte: new Date(Date.now() - DAY) } }, include: { post: true } })
  for (const payment of pending) {
    const response = await fetch(`https://api.razorpay.com/v1/orders/${payment.orderId}/payments`, {
      headers: { Authorization: authHeader() },
      signal: AbortSignal.timeout(10_000),
    }).catch(() => null)
    if (!response?.ok) continue
    const { items = [] } = await response.json()
    const paid = items.find(({ status, amount, id }) => status === 'captured' && amount === payment.amount && /^pay_\w+$/.test(id))
    if (paid) await activate(payment, paid.id)
  }
}

export function paymentsRouter() {
  const router = Router()
  const limitOrders = limitPerUser(20, 'Too many payment attempts. Please try again in 15 minutes.')

  // The plans, the user's payments, and for a job seeker today's AI limits.
  router.get('/payments', requireUser, async (req, res) => {
    const userId = req.user.id
    if (enabled()) await settlePending(userId).catch((error) => console.error(`Could not check unfinished payments. (${error.message})`))
    const payments = await db.payment.findMany({
      where: { userId, status: 'paid' },
      include: { post: { select: { title: true } } },
      orderBy: { id: 'desc' },
      take: 50,
    })
    res.json({
      enabled: enabled(),
      plans: Object.fromEntries(Object.entries(PLANS).map(([key, plan]) => [key, { ...plan, amount: plan.amount / 100 }])),
      payments: payments.map(paymentToJson),
      usage: req.user.accountType === 'seeker' ? await usageOf(userId) : null,
    })
  })

  // Only job seekers buy Premium and only recruiters feature jobs.
  router.post('/payments/order', requireUser, limitOrders, async (req, res) => {
    if (!enabled()) throw new HttpError(503, 'Payments are not set up yet.')
    const { plan, post_id } = validate(OrderBody, req.body)
    const userId = req.user.id
    if (PLANS[plan].for !== req.user.accountType) throw new HttpError(403, 'This plan is not for your kind of account.')
    let postId = null
    if (plan === 'featured') {
      const post = await db.jobPost.findFirst({ where: { id: toId(post_id), company: { userId } } })
      if (!post) throw new HttpError(404, 'Job not found.')
      if (!acceptsApplications(post)) throw new HttpError(409, 'Only an open job can be featured.')
      postId = post.id
    }
    const { amount } = PLANS[plan]
    const created = await createOrder(amount, `u${userId}-${Date.now()}`, { plan, user: String(userId), post: String(postId ?? '') })
    if (created.amount !== amount || created.currency !== 'INR' || !/^order_\w+$/.test(created.id)) {
      throw new HttpError(502, 'The payment could not be started. Please try again in a minute.')
    }
    await db.payment.create({ data: { userId, plan, postId, amount, orderId: created.id } })
    res.status(201).json({
      key_id: config.razorpayKeyId,
      order_id: created.id,
      amount,
      currency: 'INR',
      title: PLANS[plan].title,
      email: req.user.email,
      name: req.user.name,
    })
  })

  // After Razorpay's checkout. Safe to call twice: a paid order is only switched on once.
  router.post('/payments/verify', requireUser, limitOrders, async (req, res) => {
    const body = validate(VerifyBody, req.body)
    const payment = await db.payment.findFirst({ where: { orderId: body.razorpay_order_id, userId: req.user.id }, include: { post: true } })
    if (!payment) throw new HttpError(404, 'Payment not found.')
    if (payment.status === 'paid') return res.json({ payment: paymentToJson(payment), already: true })
    if (!signatureIsValid(body.razorpay_order_id, body.razorpay_payment_id, body.razorpay_signature)) {
      throw new HttpError(400, 'The payment could not be checked. If money was taken, Razorpay returns it within a few days.')
    }
    const { done, saved } = await activate(payment, body.razorpay_payment_id)
    res.json({ payment: paymentToJson(saved), already: !done })
  })

  return router
}
