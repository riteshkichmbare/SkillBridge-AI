import nodemailer from 'nodemailer'
import { config } from './config.js'
import { HttpError } from './errors.js'

/** Sends emails through the SMTP server in .env. Without one, emails are printed in the terminal. */
const smtp = config.smtpHost
  ? nodemailer.createTransport({
      host: config.smtpHost,
      port: config.smtpPort,
      // Port 465 starts encrypted. Port 587 must switch to encryption before the password is sent.
      secure: config.smtpPort === 465,
      requireTLS: config.smtpPort === 587,
      auth: config.smtpUser ? { user: config.smtpUser, pass: config.smtpPass } : undefined,
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 20_000,
    })
  : null

/** Call this before looking anyone up, so the reply never depends on who has an account. */
export function checkEmailIsSetUp() {
  if (!smtp && config.production) throw new HttpError(501, 'Emails are not set up yet.')
}

/** Logs in to the SMTP server once, so a wrong password shows when the backend starts. */
export async function checkSmtpLogin() {
  if (!smtp) {
    console.log('Emails: printed in this terminal. Fill in SMTP_HOST in .env to send real emails.')
    return
  }
  try {
    await smtp.verify()
    console.log(`Emails: sending through ${config.smtpHost}`)
  } catch (error) {
    // EAUTH: the server answered and refused the password. Anything else never got that far.
    const problem =
      error.code === 'EAUTH'
        ? `${config.smtpHost} refused the login. Check SMTP_USER and SMTP_PASS in .env.`
        : `could not reach ${config.smtpHost}. Check your internet connection, then SMTP_HOST and SMTP_PORT in .env.`
    console.error(`Emails: ${problem} (${error.message})`)
  }
}

export async function sendEmail({ to, subject, text }) {
  checkEmailIsSetUp()
  if (!smtp) {
    console.log(`\n--- Email to ${to} ---\n${subject}\n\n${text}\n---\n`)
    return
  }
  await smtp.sendMail({ from: { name: 'SkillSetu', address: config.emailFrom }, to, subject, text })
}

// A short break in the internet connection must not lose someone's confirmation code, which works for 15 minutes.
const RETRY_AFTER_MS = [5_000, 30_000, 120_000, 300_000]

/** Only these are tried again. After connecting, the email may have arrived, and nobody should get it twice. */
const neverConnected = ({ code, command }) => code === 'EDNS' || command === 'CONN'

/**
 * Sends without making the request wait. Waiting would make "forgot password" slower for
 * emails that have an account, which tells a stranger who has one.
 */
export async function sendEmailLater(email) {
  for (const wait of [...RETRY_AFTER_MS, null]) {
    try {
      return await sendEmail(email)
    } catch (error) {
      const retry = wait !== null && neverConnected(error)
      const next = retry ? ` Trying again in ${wait / 1000} seconds.` : ''
      console.error(`Could not send the email "${email.subject}": ${error.message}.${next}`)
      if (!retry) return
      await new Promise((resolve) => setTimeout(resolve, wait))
    }
  }
}
