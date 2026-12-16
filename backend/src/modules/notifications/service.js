/**
 * Notifications: the messages in the bell menu, and the same message by email when the user wants that.
 * Any module can call `notify`, like the interviews module when a test result is ready.
 */
import { config } from '../../core/config.js'
import { db } from '../../core/db.js'
import { sendEmailLater } from '../../core/email.js'

/** The pages a notification can open. They have the same address in the frontend (models/routes.js). */
const LINKS = ['dashboard', 'resumes', 'match', 'roadmap', 'interview', 'results', 'settings', 'profile', 'applications', 'postings', 'applicants']

/** A page, or one saved item on it, like "postings/4". */
const isLink = (link) => LINKS.includes(String(link).replace(/\/\d+$/, ''))

/**
 * Saves a notification and emails it if the user turned that on.
 * `key` stops the same message being sent twice: a second call with the same kind and key does nothing.
 * Returns the notification, or null when it was already sent.
 */
export async function notify(userId, { kind, key, title, body, link = null }) {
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
  if (user?.notifyByEmail && user.emailVerified) {
    sendEmailLater({
      to: user.email,
      subject: title,
      text:
        `${body}\n\nOpen SkillSetu: ${config.appUrl}/${notification.link ?? 'dashboard'}\n\n` +
        `You get these emails because "Also send them by email" is on. Turn it off in Settings: ${config.appUrl}/settings`,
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
