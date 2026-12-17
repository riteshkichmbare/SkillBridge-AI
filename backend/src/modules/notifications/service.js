/**
 * Notifications: the messages in the bell menu, and the same message by email when the user wants that.
 * Any module can call `notify`, like the interviews module when a test result is ready.
 */
import { config } from '../../core/config.js'
import { db } from '../../core/db.js'
import { sendEmailLater } from '../../core/email.js'

/** The pages a notification can open. They have the same address in the frontend (models/routes.js). */
const LINKS = ['dashboard', 'resumes', 'match', 'roadmap', 'interview', 'results', 'settings', 'profile', 'applications', 'openings', 'postings', 'applicants']

/** A page, or one saved item on it, like "postings/4". */
const isLink = (link) => LINKS.includes(String(link).replace(/\/\d+$/, ''))

const BY_EMAIL_IS_ON =
  'You get these emails because "Also send them by email" is on. Turn it off in Settings'

/**
 * Saves a notification and emails it if the user turned that on.
 * `key` stops the same message being sent twice: a second call with the same kind and key does nothing.
 * `email` sends it by email whatever that setting is, and says why at the end: for interview reminders
 * and the job alerts, which have their own setting.
 * Returns the notification, or null when it was already sent.
 */
export async function notify(userId, { kind, key, title, body, link = null, email = null }) {
  let notification
  try {
    notification = await db.notification.create({
      data: { userId, kind, dedupeKey: `${kind}:${key}`, title, body, link: isLink(link) ? link : null },
    })
  } catch (error) {
    if (error.code === 'P2002') return null
    throw error
  }

  const user = await db.user.findUnique({
    where: { id: userId },
    select: { email: true, emailVerified: true, notifyByEmail: true },
  })
  if ((email || user?.notifyByEmail) && user?.emailVerified) {
    sendEmailLater({
      to: user.email,
      subject: title,
      text:
        `${body}\n\nOpen SkillSetu: ${config.appUrl}/${notification.link ?? 'dashboard'}\n\n` +
        `${email ?? BY_EMAIL_IS_ON}: ${config.appUrl}/settings`,
    })
  }
  return notification
}

export const notificationToJson = ({ id, kind, title, body, link, readAt, createdAt }) => ({
  id,
  kind,
  title,
  body,
  link,
  read: Boolean(readAt),
  date: createdAt.toISOString(),
})
