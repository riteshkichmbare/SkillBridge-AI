import { afterEach, beforeEach, expect, test, vi } from 'vitest'

const sendMail = vi.hoisted(() => vi.fn())
vi.mock('nodemailer', () => ({ default: { createTransport: () => ({ sendMail }) } }))
vi.stubEnv('SMTP_HOST', 'smtp.example.com')
const { sendEmailLater } = await import('../src/core/email.js')

const email = { to: 'asha@example.com', subject: 'Hello', text: 'Hi' }
const fail = (fields) => Object.assign(new Error('Connection timeout'), fields)
let log

beforeEach(() => {
  vi.useFakeTimers()
  sendMail.mockReset()
  log = vi.spyOn(console, 'error').mockImplementation(() => {})
})
afterEach(() => {
  vi.useRealTimers()
  log.mockRestore()
})

test('an email that could not reach the server is sent again later', async () => {
  sendMail.mockRejectedValueOnce(fail({ code: 'EDNS' })).mockRejectedValueOnce(fail({ code: 'ETIMEDOUT', command: 'CONN' })).mockResolvedValue({})
  const sending = sendEmailLater(email)
  await vi.advanceTimersByTimeAsync(4_000)
  expect(sendMail).toHaveBeenCalledTimes(1)
  await vi.runAllTimersAsync()
  await sending
  expect(sendMail).toHaveBeenCalledTimes(3)
  expect(log.mock.calls[0][0]).toMatch('Trying again in 5 seconds.')
})

test('it gives up after five tries', async () => {
  sendMail.mockRejectedValue(fail({ code: 'EDNS' }))
  const sending = sendEmailLater(email)
  await vi.runAllTimersAsync()
  await sending
  expect(sendMail).toHaveBeenCalledTimes(5)
  expect(log.mock.calls.at(-1)[0]).not.toMatch('Trying again')
})

test('a refused login, or a break after connecting, is not tried again', async () => {
  for (const error of [fail({ code: 'EAUTH', command: 'AUTH PLAIN' }), fail({ code: 'ETIMEDOUT', command: 'DATA' })]) {
    sendMail.mockReset().mockRejectedValue(error)
    await sendEmailLater(email)
    expect(sendMail).toHaveBeenCalledTimes(1)
  }
})
