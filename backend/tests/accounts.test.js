import request from 'supertest'
import { afterAll, beforeAll, beforeEach, expect, test, vi } from 'vitest'
import { startTestDatabase } from './database.js'
import { authenticatorCode, signUp } from './users.js'

const account = { email: 'asha@example.com', password: 'correct horse' }
let createApp, database, db, app

beforeAll(async () => {
  database = await startTestDatabase()
  // Set before loading the app, so it can only connect to the test database.
  process.env.DATABASE_URL = database.url
  ;({ createApp } = await import('../src/app.js'))
  ;({ db } = await import('../src/core/db.js'))
}, 300_000)

afterAll(async () => {
  await db?.$disconnect()
  await database?.stop()
})

beforeEach(async () => {
  await db.user.deleteMany()
  await db.verification.deleteMany()
  app = createApp()
})

/** Runs a request and returns its reply and the emails it printed in the terminal. */
async function withEmails(send) {
  const log = vi.spyOn(console, 'log').mockImplementation(() => {})
  try {
    const response = await send()
    return { response, emails: log.mock.calls.flat().join('\n') }
  } finally {
    log.mockRestore()
  }
}

/** The code in the newest confirmation email. */
const emailedCode = (emails) => [...emails.matchAll(/Your code is (\d{6})/g)].at(-1)[1]
const confirmEmail = (browser, code, login = account) => browser.post('/api/auth/confirm-email').send({ ...login, code })

const user = { id: expect.any(Number), email: account.email, name: 'asha', image: null, accountType: 'seeker', twoFactor: false, preferences: { role: '', hours: 6 }, premium: false, admin: false }

test('sign up, confirm the email, log out and log in again', async () => {
  const browser = request.agent(app)
  const signup = await withEmails(() => browser.post('/api/auth/signup').send(account))
  expect(signup.response.status).toBe(201)
  expect(signup.response.body).toEqual({ user: null, detail: 'We sent a 6-digit code to your email.' })
  expect((await browser.get('/api/auth/me')).body).toEqual({ user: null })

  // Logging in before confirming sends a new code, and the old one stops working.
  const early = await withEmails(() => browser.post('/api/auth/login').send(account))
  expect(early.response.body).toEqual({ user: null, confirmEmail: true })
  const [old, code] = [emailedCode(signup.emails), emailedCode(early.emails)]
  if (old !== code) expect((await confirmEmail(browser, old)).status).toBe(400)

  const confirm = await confirmEmail(browser, code)
  expect(confirm.body).toEqual({ user })
  expect(confirm.headers['set-cookie'][0]).toMatch(/^skillbridge\.session_token=.*HttpOnly.*SameSite=Lax/)
  expect((await browser.get('/api/auth/me')).body).toEqual({ user })
  expect((await browser.get('/api/dashboard')).status).toBe(200)

  await browser.post('/api/auth/logout')
  expect((await browser.get('/api/auth/me')).body).toEqual({ user: null })
  expect((await browser.get('/api/dashboard')).status).toBe(401)

  const login = await browser.post('/api/auth/login').send({ ...account, email: 'ASHA@example.com ' })
  expect(login.status).toBe(200)
  expect(login.body).toEqual({ user })
  expect((await browser.get('/api/dashboard')).status).toBe(200)
})

test('a code stops working after 5 wrong tries, after 15 minutes, and once it is used', async () => {
  const browser = request.agent(app)
  const { emails } = await withEmails(() => browser.post('/api/auth/signup').send(account))
  const code = emailedCode(emails)
  const wrong = code === '123456' ? '654321' : '123456'
  expect((await confirmEmail(browser, '12345')).body.detail).toBe('Enter the 6-digit code.')
  for (let i = 0; i < 5; i++) expect((await confirmEmail(browser, wrong)).body.detail).toMatch('That code is not right')
  expect((await confirmEmail(browser, code)).status).toBe(400)

  const next = await withEmails(() => browser.post('/api/auth/login').send(account))
  await db.verification.updateMany({ data: { expiresAt: new Date(Date.now() - 1000) } })
  expect((await confirmEmail(browser, emailedCode(next.emails))).body.detail).toMatch('has expired')
  expect((await browser.get('/api/auth/me')).body).toEqual({ user: null })

  app = createApp()
  const other = request.agent(app)
  const last = await withEmails(() => other.post('/api/auth/login').send(account))
  expect((await confirmEmail(other, emailedCode(last.emails))).status).toBe(200)
  expect((await confirmEmail(request.agent(app), emailedCode(last.emails))).status).toBe(400)
}, 20_000)

test('signing up again before confirming sends a new code and takes the new password', async () => {
  const browser = request.agent(app)
  await withEmails(() => browser.post('/api/auth/signup').send(account))
  const again = { ...account, password: 'another password', account_type: 'recruiter' }
  const { response, emails } = await withEmails(() => browser.post('/api/auth/signup').send(again))
  expect(response.status).toBe(201)
  expect((await confirmEmail(browser, emailedCode(emails), again)).body.user).toMatchObject({ email: account.email, accountType: 'recruiter' })
  expect(await db.user.count()).toBe(1)
  expect((await request(app).post('/api/auth/login').send(account)).status).toBe(401)
})

test('a stranger who signs up first with someone\'s email cannot keep the account: the code decides the password', async () => {
  const stranger = { ...account, password: 'strangers password' }
  await withEmails(() => request(app).post('/api/auth/signup').send(stranger))
  // The owner signs up too. A new sign-up from the stranger only sends the owner a newer code.
  await withEmails(() => request(app).post('/api/auth/signup').send(account))
  const { emails } = await withEmails(() => request(app).post('/api/auth/signup').send(stranger))
  const owner = request.agent(app)
  expect((await confirmEmail(owner, emailedCode(emails))).status).toBe(200)
  expect((await request(app).post('/api/auth/login').send(stranger)).status).toBe(401)
  expect((await request(app).post('/api/auth/login').send(account)).body.user).toMatchObject({ email: account.email })
})

test('signing up with an email in use changes nothing, looks the same, and tells its owner', async () => {
  await signUp(request.agent(app), account.email, account.password)
  const stranger = { ...account, password: 'strangers password', account_type: 'recruiter' }
  const { response, emails } = await withEmails(() => request(app).post('/api/auth/signup').send(stranger))
  expect(response.body).toEqual({ user: null, detail: 'We sent a 6-digit code to your email.' })
  expect(emails).toContain('You already have a SkillSetu account')
  expect(emails).not.toContain('Your code is')
  expect((await request(app).post('/api/auth/login').send(account)).body).toEqual({ user })
})

test('one inbox gets at most 5 codes in 15 minutes from each page', async () => {
  const send = (path, email = account.email) => withEmails(() => request(app).post(path).send({ ...account, email }))
  await send('/api/auth/signup')
  for (let i = 0; i < 5; i++) expect((await send('/api/auth/login')).response.status).toBe(200)
  expect((await send('/api/auth/login')).response.status).toBe(429)
  expect((await send('/api/auth/signup', 'ravi@example.com')).response.status).toBe(201)
}, 20_000)

test('a copied cookie stops working after logout', async () => {
  const login = await signUp(request.agent(app), account.email, account.password)
  const cookie = login.headers['set-cookie'][0].split(';')[0]
  await request(app).post('/api/auth/logout').set('Cookie', cookie)
  expect((await request(app).get('/api/dashboard').set('Cookie', cookie)).status).toBe(401)
})

test('expired sessions are refused', async () => {
  const browser = request.agent(app)
  await signUp(browser, account.email, account.password)
  await db.session.updateMany({ data: { expiresAt: new Date(Date.now() - 1000) } })
  expect((await browser.get('/api/dashboard')).status).toBe(401)
})

test('stores only a hash of the password, the emailed code and reset links', async () => {
  const { emails } = await withEmails(() => request(app).post('/api/auth/signup').send(account))
  const verifications = await db.verification.findMany()
  expect(verifications).toHaveLength(1)
  expect(`${verifications[0].identifier} ${verifications[0].value}`).not.toContain(emailedCode(emails))
  const stored = JSON.stringify([await db.user.findMany(), await db.account.findMany(), verifications])
  expect(stored).toMatch(/scrypt\$/)
  expect(stored).not.toContain(account.password)
  const reset = await withEmails(() => request(app).post('/api/auth/forgot-password').send({ email: account.email }))
  const resetToken = reset.emails.match(/token=([\w-]+)/)[1]
  expect(JSON.stringify(await db.verification.findMany())).not.toContain(resetToken)
})

test('old passwords from before Better Auth still work', async () => {
  const { hashPassword } = await import('../src/modules/accounts/passwords.js')
  const { id } = await db.user.create({ data: { email: account.email, emailVerified: true } })
  await db.account.create({
    data: { userId: id, accountId: String(id), providerId: 'credential', password: await hashPassword(account.password) },
  })
  expect((await request(app).post('/api/auth/login').send(account)).status).toBe(200)
})

test('wrong password and unknown email give the same error', async () => {
  await signUp(request.agent(app), account.email, account.password)
  for (const change of [{ password: 'wrong password' }, { email: 'nobody@example.com' }]) {
    const response = await request(app).post('/api/auth/login').send({ ...account, ...change })
    expect(response.status).toBe(401)
    expect(response.body).toEqual({ detail: 'Wrong email or password.' })
  }
})

test('signing up again does not reveal the account, and invalid details are refused', async () => {
  await signUp(request.agent(app), account.email, account.password)
  const again = await withEmails(() => request(app).post('/api/auth/signup').send({ ...account, password: 'another one' }))
  expect(again.response.status).toBe(201)
  expect(again.response.body.detail).toBe('We sent a 6-digit code to your email.')
  expect((await request(app).post('/api/auth/login').send(account)).status).toBe(200)

  const signup = async (body) => (await request(app).post('/api/auth/signup').send(body)).body.detail
  expect(await signup({ ...account, email: 'nope' })).toBe('Enter a valid email.')
  expect(await signup({ ...account, password: 'short' })).toBe('Use at least 8 characters for the password.')
  expect(await signup(undefined)).toBe('Enter your email and password.')
})

test("Better Auth's own sign-in and sign-up addresses are turned off", async () => {
  expect((await request(app).post('/api/auth/sign-in/email').send(account)).status).toBe(404)
  expect((await request(app).post('/api/auth/sign-up/email').send({ ...account, name: 'a' })).status).toBe(404)
  expect((await request(app).post('/api/auth/request-password-reset').send(account)).status).toBe(404)
})

test('shows the Google button only when it is set up', async () => {
  expect((await request(app).get('/api/auth/providers')).body).toEqual({ google: false })
})

test('blocks repeated password guesses', async () => {
  const guess = () => request(app).post('/api/auth/login').send({ ...account, password: 'a guess!' })
  for (let i = 0; i < 10; i++) expect((await guess()).status).toBe(401)
  expect((await guess()).status).toBe(429)
  // Every guess hashes a password, which is slow on purpose.
}, 20000)

test('remembers preferences after a refresh and a new login', async () => {
  const browser = request.agent(app)
  await signUp(browser, account.email, account.password)
  const save = (body) => browser.put('/api/users/me/preferences').send(body)
  const preferences = { role: 'Web developer', hours: 10 }
  const saved = await save({ ...preferences, role: ' Web developer ' })
  expect(saved.status).toBe(200)
  expect(saved.body).toEqual(preferences)
  expect((await browser.get('/api/auth/me')).body.user.preferences).toEqual(preferences)
  expect((await request(app).post('/api/auth/login').send(account)).body.user.preferences).toEqual(preferences)

  expect((await save({ ...preferences, hours: 0 })).body.detail).toBe('Enter at least 1 hour per week.')
  expect((await save({ ...preferences, hours: 61 })).status).toBe(422)
  expect((await save({ ...preferences, hours: 2.5 })).status).toBe(422)
  expect((await save({ ...preferences, role: 'x'.repeat(201) })).status).toBe(422)
  expect((await browser.get('/api/auth/me')).body.user.preferences).toEqual(preferences)
  expect((await save({ role: '', hours: 5 })).body).toEqual({ role: '', hours: 5 })
})

test('changes the name and photo, and removes the photo', async () => {
  const browser = request.agent(app)
  await signUp(browser, account.email, account.password)
  const save = (body) => browser.put('/api/users/me/profile').send(body)
  const photo = 'data:image/jpeg;base64,/9j/4AAQSkZJRg=='
  const saved = await save({ name: ' Asha Verma ', image: photo })
  expect(saved.status).toBe(200)
  expect(saved.body.user).toEqual({ ...user, name: 'Asha Verma', image: photo })
  expect((await browser.get('/api/auth/me')).body.user).toMatchObject({ name: 'Asha Verma', image: photo })

  // Without an image the photo stays.
  expect((await save({ name: 'Asha' })).body.user).toMatchObject({ name: 'Asha', image: photo })
  expect((await save({ name: 'Asha', image: null })).body.user.image).toBeNull()

  expect((await save({ name: '  ' })).body.detail).toBe('Enter your name.')
  expect((await save({ name: 'x'.repeat(101) })).status).toBe(422)
  for (const image of ['data:image/svg+xml;base64,PHN2Zz4=', 'https://example.com/a.png', 'data:image/png;base64,<script>']) {
    expect([image, (await save({ name: 'Asha', image })).body.detail]).toEqual([image, 'Choose a PNG, JPEG or WebP photo.'])
  }
  expect((await save({ name: 'Asha', image: `data:image/png;base64,${'A'.repeat(90_000)}` })).status).toBe(422)
  expect((await request(app).put('/api/users/me/profile').send({ name: 'Nobody' })).status).toBe(401)
  expect((await browser.get('/api/auth/me')).body.user).toMatchObject({ name: 'Asha', image: null })
})

test('the profile page shows and saves the personal details', async () => {
  const browser = request.agent(app)
  await signUp(browser, account.email, account.password)
  const empty = {
    phone: null, city: null, about: null, college: null, course: null, semester: null,
    graduationYear: null, linkedin: null, github: null, portfolio: null,
  }
  const first = await browser.get('/api/users/me/profile')
  expect(first.status).toBe(200)
  expect(first.body).toEqual({
    user,
    details: empty,
    account: { memberSince: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/), emailConfirmed: true, logins: ['email'] },
  })

  const save = (details) => browser.put('/api/users/me/profile').send({ name: 'Asha Verma', details })
  const details = {
    phone: ' +91 98765 43210 ', city: 'Nadiad', about: 'I like data.', college: 'Dharmsinh Desai University',
    course: 'BCA', semester: 'Semester 5', graduationYear: 2027,
    linkedin: 'linkedin.com/in/asha', github: 'https://github.com/asha', portfolio: '',
  }
  const saved = await save(details)
  expect(saved.status).toBe(200)
  expect(saved.body.details).toEqual({
    ...details, phone: '+91 98765 43210', linkedin: 'https://linkedin.com/in/asha', portfolio: null,
  })
  expect((await browser.get('/api/users/me/profile')).body.details).toEqual(saved.body.details)

  // Fields left out keep their value, and saving the name alone keeps every detail.
  expect((await save({ city: 'Ahmedabad' })).body.details).toMatchObject({ city: 'Ahmedabad', college: 'Dharmsinh Desai University' })
  expect((await browser.put('/api/users/me/profile').send({ name: 'Asha' })).body.details.course).toBe('BCA')

  // Only real web links are kept, so a link on the page can never run script.
  for (const [field, value, detail] of [
    ['github', 'javascript:alert(1)', 'Enter a valid GitHub address.'],
    ['portfolio', 'data:text/html,hi', 'Enter a valid portfolio address.'],
    ['linkedin', 'not a link', 'Enter a valid LinkedIn address.'],
    ['phone', '12ab', 'Enter a valid phone number.'],
    ['graduationYear', 1900, 'Enter the year you graduate, like 2027.'],
    ['graduationYear', '2027', 'Enter the year you graduate, like 2027.'],
    ['about', 'x'.repeat(501), 'Use at most 500 characters for your about me.'],
  ]) {
    const reply = await save({ [field]: value })
    expect([field, value, reply.status, reply.body.detail]).toEqual([field, value, 422, detail])
  }
  expect((await request(app).get('/api/users/me/profile')).status).toBe(401)

  // Deleting the account deletes the details too.
  await browser.delete('/api/users/me')
  expect(await db.profile.count()).toBe(0)
})

test('preferences cannot be set through Better Auth', async () => {
  const browser = request.agent(app)
  await signUp(browser, account.email, account.password)
  await browser.post('/api/auth/update-user').set('Origin', 'http://localhost:5173').send({ weeklyHours: 99 })
  expect((await browser.get('/api/auth/me')).body.user.preferences.hours).toBe(6)
})

test('replies never contain the password hash or the 2FA secret', async () => {
  const browser = request.agent(app)
  const replies = [await signUp(browser, account.email, account.password)]
  replies.push(
    await browser.post('/api/auth/two-factor/enable').send({ password: account.password }),
    await browser.get('/api/auth/me'),
    await browser.put('/api/users/me/preferences').send({ role: '', hours: 5 }),
  )
  const [{ secret }] = await db.twoFactor.findMany()
  for (const { text } of replies) {
    expect(text).not.toMatch(/scrypt/)
    expect(text).not.toContain(secret)
  }
})

test('2FA: turn it on with an authenticator app, then log in with a code or a backup code', async () => {
  const browser = request.agent(app)
  await signUp(browser, account.email, account.password)

  expect((await browser.post('/api/auth/two-factor/enable').send({ password: 'wrong password' })).status).not.toBe(200)
  const enable = await browser.post('/api/auth/two-factor/enable').send({ password: account.password })
  expect(enable.status).toBe(200)
  const { totpURI, backupCodes } = enable.body
  expect(totpURI).toMatch(/^otpauth:\/\/totp\/SkillSetu:asha%40example\.com\?secret=/)
  expect(backupCodes).toHaveLength(10)
  // Nothing changes until the user proves the app works.
  expect((await browser.get('/api/auth/me')).body.user.twoFactor).toBe(false)
  expect((await browser.post('/api/auth/two-factor/verify-totp').send({ code: '000000' })).status).not.toBe(200)
  expect((await browser.post('/api/auth/two-factor/verify-totp').send({ code: authenticatorCode(totpURI) })).status).toBe(200)
  expect((await browser.get('/api/auth/me')).body.user.twoFactor).toBe(true)

  // The password alone is no longer enough.
  await browser.post('/api/auth/logout')
  const login = await browser.post('/api/auth/login').send(account)
  expect(login.body).toEqual({ user: null, twoFactor: true })
  expect((await browser.get('/api/auth/me')).body).toEqual({ user: null })
  expect((await browser.get('/api/dashboard')).status).toBe(401)

  const backup = await browser.post('/api/auth/two-factor/verify-backup-code').send({ code: backupCodes[0] })
  expect(backup.status).toBe(200)
  expect((await browser.get('/api/auth/me')).body.user.email).toBe(account.email)

  // A backup code works only once.
  await browser.post('/api/auth/logout')
  await browser.post('/api/auth/login').send(account)
  expect((await browser.post('/api/auth/two-factor/verify-backup-code').send({ code: backupCodes[0] })).status).not.toBe(200)
  expect((await browser.get('/api/auth/me')).body).toEqual({ user: null })

  // A code from another browser's login does not help a browser without the password step.
  const stranger = request.agent(app)
  expect((await stranger.post('/api/auth/two-factor/verify-totp').send({ code: authenticatorCode(totpURI) })).status).not.toBe(200)

  // Turning 2FA off needs the password.
  await browser.post('/api/auth/two-factor/verify-backup-code').send({ code: backupCodes[1] })
  expect((await browser.post('/api/auth/two-factor/disable').send({ password: account.password })).status).toBe(200)
  await browser.post('/api/auth/logout')
  expect((await browser.post('/api/auth/login').send(account)).body.user.twoFactor).toBe(false)
})

// Emails are printed in the terminal, so read the link from there.
async function requestReset(email) {
  const { response, emails } = await withEmails(() => request(app).post('/api/auth/forgot-password').send({ email }))
  return { response, token: emails.match(/reset-password\?token=([\w-]+)/)?.[1] }
}

const resetPassword = (token, new_password = 'a new password') =>
  request(app).post('/api/auth/reset-password').send({ token, new_password })

const logIn = async (password) =>
  (await request(app).post('/api/auth/login').send({ ...account, password })).status

test('a reset link changes the password once and logs out every browser', async () => {
  const browser = request.agent(app)
  await signUp(browser, account.email, account.password)
  const { token } = await requestReset(account.email)

  expect((await resetPassword(token, 'short')).status).toBe(422)
  expect((await resetPassword(token)).status).toBe(200)
  const again = await resetPassword(token, 'another password')
  expect(again.status).toBe(400)
  expect(again.body.detail).toBe('This reset link is not valid or has expired. Please request a new one.')
  expect((await browser.get('/api/auth/me')).body).toEqual({ user: null })
  expect(await logIn(account.password)).toBe(401)
  expect(await logIn('a new password')).toBe(200)
})

test('refuses expired and made-up reset links', async () => {
  await signUp(request.agent(app), account.email, account.password)
  const { token: expired } = await requestReset(account.email)
  await db.verification.updateMany({ data: { expiresAt: new Date(Date.now() - 1000) } })
  for (const token of [expired, 'made-up']) {
    expect((await resetPassword(token)).status).toBe(400)
  }
  expect((await resetPassword('')).status).not.toBe(200)
  expect(await logIn(account.password)).toBe(200)
})

test('forgot password does not reveal who has an account', async () => {
  await signUp(request.agent(app), account.email, account.password)
  const known = await requestReset(account.email)
  const unknown = await requestReset('nobody@example.com')
  expect(known.token).toBeDefined()
  expect(unknown.token).toBeUndefined()
  expect(unknown.response.status).toBe(200)
  expect(unknown.response.body).toEqual(known.response.body)
})

test('limits reset emails', async () => {
  for (let i = 0; i < 5; i++) await requestReset(account.email)
  expect((await requestReset(account.email)).response.status).toBe(429)
})
