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
