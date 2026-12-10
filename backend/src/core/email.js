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
    console.error(`Emails: could not log in to ${config.smtpHost}. Check SMTP_ in .env. (${error.message})`)
  }
}

export async function sendEmail({ to, subject, text }) {
  checkEmailIsSetUp()
  if (!smtp) {
    console.log(`\n--- Email to ${to} ---\n${subject}\n\n${text}\n---\n`)
    return
  }
  await smtp.sendMail({ from: { name: 'SkillBridge AI', address: config.emailFrom }, to, subject, text })
}

/**
 * Sends without making the request wait. Waiting would make "forgot password" slower for
 * emails that have an account, which tells a stranger who has one.
 */
export function sendEmailLater(email) {
  sendEmail(email).catch((error) => console.error(`Could not send the email "${email.subject}": ${error.message}`))
}
