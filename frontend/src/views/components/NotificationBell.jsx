import { useNotificationsController } from '../../controllers/useNotificationsController';
import { notificationModel } from '../../models/notificationModel';
import Icon from './Icon';

/**
 * The bell at the top right: a red count of unread notifications, and a menu that lists them.
 * Opening one marks it read and goes to its page.
 */
export default function NotificationBell({ recruiter, onOpen, onSettings }) {
  const c = useNotificationsController({ onOpen });
  const label = c.unread ? `Notifications, ${c.unread} unread` : 'Notifications';

  return (
    <div className="bell" ref={c.box}>
      <button ref={c.opener} className="tool-btn bell-btn" aria-label={label} title="Notifications" aria-expanded={c.open} aria-controls="bell-menu" onClick={c.toggle}>
        <Icon name="bell" size={18} />
        {c.unread > 0 && <span className="bell-count" aria-hidden="true">{c.unread > 9 ? '9+' : c.unread}</span>}
      </button>
      {c.open && (
        <section id="bell-menu" className="bell-menu no-print" aria-label="Your notifications">
          <header className="bell-head">
            <h2>Notifications</h2>
            {c.unread > 0 && <button className="link" onClick={c.markAll}>Mark all as read</button>}
          </header>
          {c.items.length ? (
            <ul className="bell-list">
              {c.items.map(n => (
                <li key={n.id}>
                  <button className={n.read ? '' : 'unread'} onClick={() => c.pick(n)}>
                    <span className={`bell-icon k-${n.kind}`}><Icon name={notificationModel.icon(n.kind)} size={18} /></span>
                    <span className="bell-text">
                      <b>{n.title}</b>
                      <span>{n.body}</span>
                      <small>{notificationModel.timeAgo(n.date)}{!n.read && <span className="sr-only"> (unread)</span>}</small>
                    </span>
                    {!n.read && <span className="bell-dot" aria-hidden="true" />}
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="bell-empty"><Icon name="check" size={20} />You're all caught up. {recruiter ? 'New applicants show up here.' : 'New jobs, application updates, study reminders and test results show up here.'}</p>
          )}
          <footer className="bell-foot">
            <button className="link" onClick={() => { c.close(); onSettings(); }}><Icon name="mail" size={16} />Email settings</button>
          </footer>
        </section>
      )}
    </div>
  );
}
