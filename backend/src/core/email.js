import { config } from './config.js'
import { HttpError } from './errors.js'

/** Call this before looking anyone up, so the reply never depends on who has an account. */
export function checkEmailIsSetUp() {
  if (config.production) throw new HttpError(501, 'Password reset emails are not set up yet.')
}

/**
 * TODO: send real emails once an email provider is chosen.
 * Until then the email is printed in the backend terminal, on development computers only.
 */
export async function sendEmail({ to, subject, text }) {
  checkEmailIsSetUp()
  console.log(`\n--- Email to ${to} ---\n${subject}\n\n${text}\n---\n`)
}
