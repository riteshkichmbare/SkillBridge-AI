import request from 'supertest'
import { afterAll, beforeAll, beforeEach, expect, test, vi } from 'vitest'
import { startTestDatabase } from './database.js'
import { authenticatorCode, signUp } from './users.js'

const WINDOWS = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36'
const IPHONE = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1'
const account = { email: 'asha@example.com', password: 'correct horse' }
let createApp, deviceName, runChecks, database, db, app

beforeAll(async () => {
  database = await startTestDatabase()
  // Set before loading the app, so it can only use the test database.
  process.env.DATABASE_URL = database.url
  ;({ createApp } = await import('../src/app.js'))
  ;({ db } = await import('../src/core/db.js'))
  ;({ deviceName } = await import('../src/modules/activity/service.js'))
  ;({ runChecks } = await import('../src/modules/notifications/checks.js'))
}, 300_000)

afterAll(async () => {
  await db?.$disconnect()
  await database?.stop()
})

beforeEach(async () => {
  await db.user.deleteMany()
  app = createApp()
})

/** A browser with its own name and address, as our frontend's server passes them on. */
const device = (userAgent, ip) => request.agent(app).set('User-Agent', userAgent).set('X-Forwarded-For', ip)
const load = async (browser) => (await browser.get('/api/activity')).body
const kinds = async (browser) => (await load(browser)).history.map(({ kind }) => kind)

test('names the browser and the system', () => {
  expect(deviceName(WINDOWS)).toBe('Chrome on Windows')
  expect(deviceName(`${WINDOWS} Edg/140.0.0.0`)).toBe('Edge on Windows')
  expect(deviceName(IPHONE)).toBe('Safari on iPhone')
  expect(deviceName('Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/28.0 Chrome/130.0.0.0 Mobile Safari/537.36')).toBe('Samsung Internet on Android')
  expect(deviceName('Mozilla/5.0 (X11; Linux x86_64; rv:140.0) Gecko/20100101 Firefox/140.0')).toBe('Firefox on Linux')
  expect(deviceName('curl/8.0')).toBe('Unknown device')
  expect(deviceName(undefined)).toBe('Unknown device')
})

test('lists the devices that are logged in, and logs one of them out', async () => {
  const laptop = device(WINDOWS, '203.0.113.7')
  const phone = device(IPHONE, '198.51.100.4')
  await signUp(laptop, account.email, account.password)
  await phone.post('/api/auth/login').send(account)

  const before = await laptop.get('/api/activity')
  expect(before.body.devices).toEqual([
    { id: expect.any(Number), device: 'Chrome on Windows', ip: '203.0.113.7', date: expect.any(String), current: true },
    { id: expect.any(Number), device: 'Safari on iPhone', ip: '198.51.100.4', date: expect.any(String), current: false },
  ])
  expect(before.body.history.map(({ kind, device, ip }) => [kind, device, ip])).toEqual([
    ['login_password', 'Safari on iPhone', '198.51.100.4'],
    ['login_password', 'Chrome on Windows', '203.0.113.7'],
  ])
  // The token is the login itself, so it never leaves the server.
  for (const { token } of await db.session.findMany()) expect(before.text).not.toContain(token)

  const [mine, other] = before.body.devices
  expect((await laptop.delete(`/api/activity/devices/${mine.id}`)).status).toBe(404)
  const after = await laptop.delete(`/api/activity/devices/${other.id}`)
  expect(after.body.devices.map(({ id }) => id)).toEqual([mine.id])
  expect(after.body.history[0].kind).toBe('device_out')
  expect((await phone.get('/api/activity')).status).toBe(401)
  expect((await laptop.get('/api/activity')).status).toBe(200)
  expect((await laptop.delete(`/api/activity/devices/${other.id}`)).status).toBe(404)
})

test('logs out all other devices, and only the user\'s own', async () => {
  const laptop = device(WINDOWS, '203.0.113.7')
  const phone = device(IPHONE, '198.51.100.4')
  const stranger = device(WINDOWS, '192.0.2.9')
  await signUp(laptop, account.email, account.password)
  await phone.post('/api/auth/login').send(account)
  await signUp(stranger, 'ravi@example.com')

  const [theirs] = (await load(stranger)).devices
  expect((await laptop.delete(`/api/activity/devices/${theirs.id}`)).status).toBe(404)
  const { body } = await laptop.delete('/api/activity/devices')
  expect(body.devices).toHaveLength(1)
  expect((await phone.get('/api/activity')).status).toBe(401)
  expect((await load(stranger)).devices).toHaveLength(1)
  expect(await kinds(stranger)).toEqual(['login_password'])
})

test('needs a login', async () => {
  expect((await request(app).get('/api/activity')).status).toBe(401)
  expect((await request(app).delete('/api/activity/devices')).status).toBe(401)
})

test('records a wrong password, a logout and a new password', async () => {
  const browser = device(WINDOWS, '203.0.113.7')
  await signUp(browser, account.email, account.password)
  const wrong = { ...account, password: 'not my password' }
  expect((await device(IPHONE, '192.0.2.9').post('/api/auth/login').send(wrong)).status).toBe(401)
  // Saved after the reply, so that its speed tells a stranger nothing.
  await vi.waitFor(async () => expect((await load(browser)).history[0]).toMatchObject({ kind: 'wrong_password', device: 'Safari on iPhone', ip: '192.0.2.9' }))
  await request(app).post('/api/auth/login').send({ ...wrong, email: 'nobody@example.com' })

  await browser.post('/api/auth/logout')
  const log = vi.spyOn(console, 'log').mockImplementation(() => {})
  await browser.post('/api/auth/forgot-password').send({ email: account.email })
  const [, token] = log.mock.calls.flat().join('\n').match(/reset-password\?token=([\w-]+)/)
  log.mockRestore()
  await browser.post('/api/auth/reset-password').send({ token, new_password: 'a new password' })
  await browser.post('/api/auth/login').send({ ...account, password: 'a new password' })
  expect(await kinds(browser)).toEqual(['login_password', 'password_changed', 'logout', 'wrong_password', 'login_password'])
}, 20_000)

test('confirming the email counts as a login', async () => {
  const browser = device(IPHONE, '198.51.100.4')
  const log = vi.spyOn(console, 'log').mockImplementation(() => {})
  await browser.post('/api/auth/signup').send(account)
  const [, code] = log.mock.calls.flat().join('\n').match(/Your code is (\d{6})/)
  log.mockRestore()
  await browser.post('/api/auth/confirm-email').send({ ...account, code })
  const { devices, history } = await load(browser)
  expect(history).toMatchObject([{ kind: 'login_link', device: 'Safari on iPhone', ip: '198.51.100.4' }])
  expect(devices).toMatchObject([{ ip: '198.51.100.4', current: true }])
})

test('with 2FA on, the password alone is not recorded as a login', async () => {
  const laptop = device(WINDOWS, '203.0.113.7')
  const phone = device(IPHONE, '198.51.100.4')
  await signUp(laptop, account.email, account.password)
  const { totpURI, backupCodes } = (await laptop.post('/api/auth/two-factor/enable').send({ password: account.password })).body
  expect(await kinds(laptop)).toEqual(['login_password'])
  await laptop.post('/api/auth/two-factor/verify-totp').send({ code: authenticatorCode(totpURI) })
  expect(await kinds(laptop)).toEqual(['2fa_on', 'login_password'])

  await phone.post('/api/auth/login').send(account)
  expect(await kinds(laptop)).toEqual(['code_needed', '2fa_on', 'login_password'])
  expect((await load(laptop)).devices).toHaveLength(1)
  await phone.post('/api/auth/two-factor/verify-totp').send({ code: '000000' })
  expect((await load(laptop)).history).toHaveLength(3)

  await phone.post('/api/auth/two-factor/verify-totp').send({ code: authenticatorCode(totpURI) })
  expect((await load(laptop)).devices).toHaveLength(2)
  await phone.post('/api/auth/logout')
  await phone.post('/api/auth/login').send(account)
  await phone.post('/api/auth/two-factor/verify-backup-code').send({ code: backupCodes[0] })
  await phone.post('/api/auth/two-factor/disable').send({ password: account.password })
  expect(await kinds(phone)).toEqual(['2fa_off', 'login_backup', 'code_needed', 'logout', 'login_code', 'code_needed', '2fa_on', 'login_password'])
}, 20_000)

test('a visitor cannot make up an address', async () => {
  // Our frontend's server adds the real address at the end of whatever the visitor sent.
  const browser = device(WINDOWS, '8.8.8.8, 203.0.113.7')
  await signUp(browser, account.email, account.password)
  const { devices, history } = await load(browser)
  expect(devices[0].ip).toBe('203.0.113.7')
  expect(history[0].ip).toBe('203.0.113.7')
})

test('a login still works when its history cannot be saved', async () => {
  const error = vi.spyOn(console, 'error').mockImplementation(() => {})
  const create = vi.spyOn(db.activity, 'create').mockRejectedValue(new Error('table is missing'))
  try {
    expect((await signUp(device(WINDOWS, '203.0.113.7'), account.email)).status).toBe(200)
    expect(error).toHaveBeenCalledWith(expect.stringContaining('table is missing'))
  } finally {
    create.mockRestore()
    error.mockRestore()
  }
})

test('old history and expired logins are deleted', async () => {
  const browser = device(WINDOWS, '203.0.113.7')
  const userId = (await signUp(browser, account.email, account.password)).body.user.id
  const DAY = 24 * 60 * 60 * 1000
  const ago = (days) => new Date(Date.now() - days * DAY)
  await db.activity.createMany({ data: [91, 89].map((days) => ({ userId, kind: 'logout', device: 'Edge on Windows', createdAt: ago(days) })) })
  await db.session.create({ data: { userId, token: 'old', expiresAt: ago(1) } })
  expect((await load(browser)).devices).toHaveLength(1)
  await runChecks()
  expect(await db.activity.count()).toBe(2)
  expect(await db.session.count()).toBe(1)
})
