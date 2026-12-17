import { api } from './api';

const MINUTE = 60 * 1000;

export const notificationModel = {
  /** { items: [{ id, kind, title, body, link, read, date }], unread, byEmail, jobAlerts } */
  load: () => api.notifications(),
  /** Marks these ids read, or every notification when ids is left out. Returns { unread }. */
  markRead: ids => api.readNotifications(ids),
  /** Each returns both settings: { byEmail, jobAlerts }. */
  setByEmail: on => api.notificationSettings({ byEmail: on }),
  setJobAlerts: on => api.notificationSettings({ jobAlerts: on }),

  /** The icon for each kind of notification. */
  icon: kind => ({ jobs: 'target', study: 'book', result: 'trophy', badge: 'badge', alert: 'spark', interview: 'calendar', interviews: 'calendar', application: 'briefcase', applicant: 'users', invite: 'send', message: 'chat' })[kind] || 'bell',

  /** "Just now", "5 min ago", "3 h ago", "Yesterday", "4 days ago", or the date. */
  timeAgo(iso, now = Date.now()) {
    const ago = now - new Date(iso).getTime();
    if (ago < MINUTE) return 'Just now';
    if (ago < 60 * MINUTE) return `${Math.floor(ago / MINUTE)} min ago`;
    if (ago < 24 * 60 * MINUTE) return `${Math.floor(ago / (60 * MINUTE))} h ago`;
    const days = Math.floor(ago / (24 * 60 * MINUTE));
    if (days === 1) return 'Yesterday';
    if (days < 7) return `${days} days ago`;
    return new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
  },
};
