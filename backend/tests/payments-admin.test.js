/** Payments (Razorpay is replaced) and the Admin panel. */
import { createHmac } from 'node:crypto'
import request from 'supertest'
import { afterAll, afterEach, beforeAll, beforeEach, expect, test, vi } from 'vitest'
import { startTestDatabase } from './database.js'
import { signUp } from './users.js'

const DAY = 24 * 60 * 60 * 1000
const date = (days) => new Date(Date.now() + days * DAY).toISOString().slice(0, 10)
const SECRET = 'tests-only-razorpay-secret'

let createApp, database, db, app, recruiter, seeker, orders, captured

beforeAll(async () => {
  database = await startTestDatabase()
  process.env.DATABASE_URL = database.url
  ;({ createApp } = await import('../src/app.js'))
  ;({ db } = await import('../src/core/db.js'))
}, 300_000)

afterAll(async () => {
  await db?.$disconnect()
  await database?.stop()
})

async function logIn(email, type) {
  const agent = request.agent(app)
  const { body } = await signUp(agent, email, undefined, type)
  return Object.assign(agent, { userId: body.user.id })
}

// Razorpay's order API, as far as the app uses it. Other requests (like supertest's) go through.
const realFetch = globalThis.fetch
beforeEach(async () => {
  await db.user.deleteMany()
  orders = []
  captured = {}
  vi.spyOn(globalThis, 'fetch').mockImplementation(async (url, options) => {
    if (!String(url).startsWith('https://api.razorpay.com/')) return realFetch(url, options)
    // The payments of an order: nothing captured, unless a test says so.
    if (String(url).endsWith('/payments')) return new Response(JSON.stringify({ items: captured[url] ?? [] }))
    const body = JSON.parse(options.body)
    orders.push({ ...body, auth: options.headers.Authorization })
    return new Response(JSON.stringify({ id: `order_test${orders.length}`, amount: body.amount, currency: body.currency }), { status: 200 })
  })
  app = createApp()
  recruiter = await logIn('hr@acme.example', 'recruiter')
  seeker = await logIn('asha@example.com', 'seeker')
})
afterEach(() => vi.restoreAllMocks())

const sign = (order, payment) => createHmac('sha256', SECRET).update(`${order}|${payment}`).digest('hex')
const pay = (agent, order, payment = 'pay_test1', signature = sign(order, payment)) =>
  agent.post('/api/payments/verify').send({ razorpay_order_id: order, razorpay_payment_id: payment, razorpay_signature: signature })

const COMPANY = {
  contact_name: 'Ravi Shah', contact_title: 'HR manager', contact_email: 'ravi@acme.example.com', name: 'Acme Software',
  website: 'acme.example.com', industry: 'Software', size: '11-50', city: 'Ahmedabad', about: 'We build billing software for small shops in Gujarat.',
}
const POST = {
  title: 'Junior web developer', type: 'job', workplace: 'office', city: 'Ahmedabad', pay_min: 20000, pay_max: 30000, pay_period: 'month',
  description: 'You will build screens for our billing software with React, and store its data in a MySQL database with the team.',
  openings: 2, last_date: date(30), experience: 'fresher', skills: [{ name: 'React', importance: 'required' }],
}
async function addPost(body = {}, agent = recruiter) {
  await agent.put('/api/company').send(COMPANY)
  return (await agent.post('/api/postings').send({ ...POST, ...body })).body
}

test('a job seeker buys Premium: the server sets the price, checks the signature, and switches it on once', async () => {
  const plans = (await seeker.get('/api/payments')).body
  expect(plans).toMatchObject({ enabled: true, plans: { premium: { amount: 99, days: 30 } }, payments: [], usage: { premium: false } })
  expect(plans.usage.limits.cover).toEqual({ used: 0, limit: 3 })

  // The browser cannot choose the amount: anything it sends is ignored.
  const { body: order, status } = await seeker.post('/api/payments/order').send({ plan: 'premium', amount: 1 })
  expect(status).toBe(201)
  expect(order).toMatchObject({ order_id: 'order_test1', amount: 9900, currency: 'INR', key_id: 'rzp_test_tests' })
  expect(orders[0]).toMatchObject({ amount: 9900, currency: 'INR' })
  expect(orders[0].auth).toBe(`Basic ${Buffer.from(`rzp_test_tests:${SECRET}`).toString('base64')}`)

  expect((await pay(seeker, order.order_id, 'pay_test1', 'a'.repeat(64))).status).toBe(400)
  expect((await seeker.get('/api/auth/me')).body.user.premium).toBe(false)
  // Someone else's order cannot be used.
  expect((await pay(recruiter, order.order_id)).status).toBe(404)

  expect((await pay(seeker, order.order_id)).body).toMatchObject({ already: false, payment: { plan: 'premium', amount: 99, status: 'paid' } })
  const { premiumUntil } = await db.user.findUnique({ where: { id: seeker.userId } })
  expect(premiumUntil.getTime()).toBeGreaterThan(Date.now() + 29 * DAY)
  expect((await pay(seeker, order.order_id)).body.already).toBe(true)
  expect((await db.user.findUnique({ where: { id: seeker.userId } })).premiumUntil).toEqual(premiumUntil)
  expect((await seeker.get('/api/auth/me')).body.user.premium).toBe(true)
  expect((await seeker.get('/api/payments')).body.usage.limits.cover.limit).toBe(30)
  const [note] = await db.notification.findMany({ where: { userId: seeker.userId } })
  expect(note).toMatchObject({ kind: 'payment', title: 'Premium is on' })
})

test('a payment is switched on even if the tab closed before the reply, but only when Razorpay has captured the full amount', async () => {
  const { body: order } = await seeker.post('/api/payments/order').send({ plan: 'premium' })
  const url = `https://api.razorpay.com/v1/orders/${order.order_id}/payments`
  captured[url] = [{ id: 'pay_small', status: 'captured', amount: 100 }, { id: 'pay_wait', status: 'authorized', amount: 9900 }]
  expect((await seeker.get('/api/payments')).body.usage.premium).toBe(false)
  captured[url] = [{ id: 'pay_full', status: 'captured', amount: 9900 }]
  const { body } = await seeker.get('/api/payments')
  expect(body.usage.premium).toBe(true)
  expect(body.payments).toMatchObject([{ plan: 'premium', status: 'paid' }])
  expect((await db.payment.findFirst()).paymentId).toBe('pay_full')
  // The checkout reply arriving late changes nothing.
  expect((await pay(seeker, order.order_id, 'pay_full')).body.already).toBe(true)
})

test('each plan is only for its kind of account, and a Razorpay order with another amount is refused', async () => {
  expect((await recruiter.post('/api/payments/order').send({ plan: 'premium' })).status).toBe(403)
  expect((await seeker.post('/api/payments/order').send({ plan: 'featured', post_id: 1 })).status).toBe(403)
  expect((await seeker.post('/api/payments/order').send({ plan: 'gold' })).status).toBe(422)

  fetch.mockImplementationOnce(async () => new Response(JSON.stringify({ id: 'order_x', amount: 100, currency: 'INR' })))
  expect((await seeker.post('/api/payments/order').send({ plan: 'premium' })).status).toBe(502)
  fetch.mockImplementationOnce(async () => new Response('{}', { status: 401 }))
  vi.spyOn(console, 'error').mockImplementation(() => {})
  expect((await seeker.post('/api/payments/order').send({ plan: 'premium' })).status).toBe(502)
  expect(await db.payment.count()).toBe(0)
})

test('a recruiter features their own open job, and it is shown first with a label', async () => {
  const first = await addPost()
  await addPost({ title: 'Tester' })
  const other = await logIn('hr@other.example', 'recruiter')
  const theirs = await addPost({ title: 'Designer' }, other)
  expect((await recruiter.post('/api/payments/order').send({ plan: 'featured', post_id: theirs.id })).status).toBe(404)
  await recruiter.patch(`/api/postings/${first.id}/status`).send({ status: 'paused' })
  expect((await recruiter.post('/api/payments/order').send({ plan: 'featured', post_id: first.id })).status).toBe(409)
  await recruiter.patch(`/api/postings/${first.id}/status`).send({ status: 'open' })

  const { body: order } = await recruiter.post('/api/payments/order').send({ plan: 'featured', post_id: first.id })
  expect(order.amount).toBe(19900)
  await pay(recruiter, order.order_id)
  const { jobs } = (await seeker.get('/api/openings')).body
  expect(jobs.map(({ title, featured }) => [title, featured])).toEqual([['Junior web developer', true], ['Designer', false], ['Tester', false]])
})

test('free job seekers have a daily limit on the AI features, and Premium raises it', async () => {
  const { useAi } = await import('../src/modules/payments/usage.js')
  for (let i = 0; i < 3; i++) await useAi(seeker.userId, 'cover')
  await expect(useAi(seeker.userId, 'cover')).rejects.toThrow('Get Premium')
  await useAi(seeker.userId, 'improve')
  // Ten at the same moment: only the two left today get through.
  const tries = await Promise.allSettled(Array.from({ length: 10 }, () => useAi(seeker.userId, 'improve')))
  expect(tries.filter(({ status }) => status === 'fulfilled').length).toBeLessThanOrEqual(2)
  expect(await db.aiUse.count({ where: { kind: 'improve' } })).toBeLessThanOrEqual(3)
  await db.user.update({ where: { id: seeker.userId }, data: { premiumUntil: new Date(Date.now() + DAY) } })
  await useAi(seeker.userId, 'cover')
  // Yesterday's uses do not count.
  await db.aiUse.updateMany({ data: { createdAt: new Date(Date.now() - 2 * DAY) } })
  await db.user.update({ where: { id: seeker.userId }, data: { premiumUntil: null } })
  await useAi(seeker.userId, 'cover')
})

test('only the emails in ADMIN_EMAILS can open the Admin panel', async () => {
  expect((await request(app).get('/api/admin/overview')).status).toBe(401)
  expect((await seeker.get('/api/admin/overview')).status).toBe(404)
  const admin = await logIn('admin@skillsetu.example', 'seeker')
  expect((await admin.get('/api/auth/me')).body.user.admin).toBe(true)
  expect((await seeker.get('/api/auth/me')).body.user.admin).toBe(false)
  await addPost()
  const { body } = await admin.get('/api/admin/overview')
  expect(body).toMatchObject({ users: { seekers: 2, recruiters: 1, blocked: 0 }, jobs: { open: 1 }, companies: { unverified: 1 }, revenue: { rupees: 0 } })
  expect(body.signups).toHaveLength(14)
})

test('an admin checks reported jobs, restores or removes them, and verifies companies', async () => {
  const admin = await logIn('admin@skillsetu.example', 'seeker')
  const job = await addPost()
  for (const email of ['a@example.com', 'b@example.com', 'c@example.com']) {
    await (await logIn(email, 'seeker')).post(`/api/openings/${job.id}/report`).send({ reason: 'money', note: 'Asked for a fee on a call.' })
  }
  const [reported] = (await admin.get('/api/admin/reports')).body
  expect(reported).toMatchObject({ id: job.id, status: 'review', company: { email: 'hr@acme.example' } })
  expect(reported.reports).toHaveLength(3)

  expect((await admin.post(`/api/admin/jobs/${job.id}/restore`)).body).toEqual({ status: 'open' })
  expect(await db.jobReport.count()).toBe(0)
  expect((await seeker.get('/api/openings')).body.jobs).toHaveLength(1)
  expect((await admin.post(`/api/admin/jobs/${job.id}/remove`)).body).toEqual({ status: 'closed' })
  expect((await seeker.get('/api/openings')).body.jobs).toHaveLength(0)

  const [company] = (await admin.get('/api/admin/companies?filter=unverified')).body
  expect((await admin.patch(`/api/admin/companies/${company.id}`).send({ verified: true })).body).toEqual({ verified: true })
  expect((await recruiter.get('/api/company')).body.company.verified).toBe(true)
  expect((await seeker.patch(`/api/admin/companies/${company.id}`).send({ verified: false })).status).toBe(404)
})

test('a blocked user is logged out everywhere, cannot log in, and their jobs close', async () => {
  const admin = await logIn('admin@skillsetu.example', 'seeker')
  await addPost()
  const block = (id, blocked) => admin.patch(`/api/admin/users/${id}/block`).send({ blocked })
  expect((await block(admin.userId, true)).status).toBe(409)
  expect((await block(recruiter.userId, true)).body).toEqual({ blocked: true })

  expect((await recruiter.get('/api/auth/me')).body).toEqual({ user: null })
  expect((await recruiter.get('/api/postings')).status).toBe(401)
  const login = await request(app).post('/api/auth/login').send({ email: 'hr@acme.example', password: 'correct horse' })
  expect(login.status).toBe(403)
  expect(login.body.detail).toMatch('blocked')
  expect((await seeker.get('/api/openings')).body.jobs).toHaveLength(0)
  expect((await admin.get('/api/admin/users?filter=blocked')).body.map(({ email }) => email)).toEqual(['hr@acme.example'])

  await block(recruiter.userId, false)
  expect((await request(app).post('/api/auth/login').send({ email: 'hr@acme.example', password: 'correct horse' })).status).toBe(200)
})
