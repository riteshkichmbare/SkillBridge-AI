import { createHmac } from 'node:crypto'
import { vi } from 'vitest'

/**
 * Signs up, confirms the email (as if the link had been opened) and logs in with this browser.
 * Returns the login reply. Load it only after the test database is set up.
 */
export async function signUp(browser, email, password = 'correct horse', type = 'seeker') {
  const { db } = await import('../src/core/db.js')
  // The confirmation email is printed in the terminal, which tests keep quiet.
  const log = vi.spyOn(console, 'log').mockImplementation(() => {})
  try {
    await browser.post('/api/auth/signup').send({ email, password, account_type: type })
  } finally {
    log.mockRestore()
  }
  await db.user.updateMany({ where: { email }, data: { emailVerified: true } })
  return browser.post('/api/auth/login').send({ email, password })
}

/** The current 6-digit code of an authenticator app, from the address in its QR code. */
export function authenticatorCode(totpURI) {
  const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'
  const bits = [...new URL(totpURI).searchParams.get('secret')]
    .map((letter) => letters.indexOf(letter).toString(2).padStart(5, '0'))
    .join('')
  const key = Buffer.from(bits.match(/.{8}/g).map((byte) => parseInt(byte, 2)))
  const counter = Buffer.alloc(8)
  counter.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30_000)))
  const hash = createHmac('sha1', key).update(counter).digest()
  const offset = hash[hash.length - 1] & 0xf
  return String((hash.readUInt32BE(offset) & 0x7fffffff) % 1_000_000).padStart(6, '0')
}
