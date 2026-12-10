import { createPortal } from 'react-dom';
import { useProfilePanelController } from '../../controllers/useProfilePanelController';
import { displayName } from '../../models/authModel';
import Avatar from './Avatar';
import Icon from './Icon';

const percent = value => (value == null ? '–' : `${value}%`);
const count = (n, one, many) => `${n} ${n === 1 ? one : many}`;

/**
 * The round profile picture at the top right. It opens a panel from the right side with the
 * user's profile, their numbers, their own pages, settings and log out.
 * The panel sits on the page itself, since the blurred top bar would clip it.
 */
export default function ProfileMenu({ user, page, onGo, onLogout }) {
  const c = useProfilePanelController();
  const s = c.summary;
  const role = user?.preferences?.role?.trim();
  const pick = action => { c.close(); action(); };
  const goTo = key => pick(() => onGo(key));

  const links = [
    ['profile', 'Your profile', 'user', s?.complete != null && `${s.complete}% complete`],
    ['resumes', 'My resumes', 'resume', s && count(s.resumes, 'resume', 'resumes')],
    ['match', 'Job matches', 'target', s && count(s.matches, 'match', 'matches')],
    ['roadmap', 'Learning roadmap', 'map', s && `${s.roadmap}% done`],
    ['results', 'Test results', 'trophy', s && count(s.tests, 'test', 'tests')],
  ];

  return (
    <div className="profile-menu">
      <button ref={c.opener} className="avatar-btn" aria-label="Account" aria-haspopup="dialog" aria-expanded={c.open} title={user?.email} onClick={c.show}>
        <Avatar user={user} />
      </button>
      {createPortal(
        <div className={`pp-layer no-print${c.open ? ' open' : ''}`} aria-hidden={!c.open} inert={!c.open}>
          <div className="pp-scrim" onClick={c.close} />
          <aside ref={c.panel} className="pp" role="dialog" aria-modal="true" aria-label="Your profile">
            <button className="pp-close" aria-label="Close profile" onClick={c.close}><Icon name="x" size={20} /></button>

            <div className="pp-head">
              <div className="pp-photo">
                <Avatar user={user} className="avatar-lg" />
                <button className="pp-edit" aria-label="Edit profile" title="Edit profile" onClick={() => goTo('profile')}>
                  <Icon name="pen" size={14} />
                </button>
              </div>
              <h2 className="pp-name">{displayName(user)}</h2>
              {role
                ? <p className="pp-role">Aiming for <b>{role}</b></p>
                : <button className="link pp-goal" onClick={() => goTo('profile')}>Set your target job</button>}
              <p className="pp-mail">{user?.email}</p>
              {user?.twoFactor && <p className="pp-safe"><Icon name="shield" size={15} />Two-step verification on</p>}
            </div>

            <div className="pp-numbers">
              <div className="pp-stats">
                <button onClick={() => goTo('match')}><b>{s ? percent(s.bestMatch) : '…'}</b><span>best match</span></button>
                <button onClick={() => goTo('results')}><b>{s ? percent(s.bestTest) : '…'}</b><span>best test</span></button>
                <button onClick={() => goTo('roadmap')}><b>{s ? percent(s.roadmap) : '…'}</b><span>roadmap done</span></button>
              </div>
              <button className="pp-more" onClick={() => goTo('dashboard')}>View my dashboard<Icon name="arrow" size={16} /></button>
            </div>

            <nav className="pp-links" aria-label="My pages">
              {links.map(([key, label, icon, hint]) => (
                <button key={key} aria-current={page === key ? 'page' : undefined} onClick={() => goTo(key)}>
                  <Icon name={icon} size={20} />{label}{hint && <small>{hint}</small>}
                </button>
              ))}
            </nav>

            <div className="pp-foot">
              <button onClick={() => goTo('settings')}><Icon name="lock" size={19} />Settings &amp; privacy</button>
              <button className="danger-item" onClick={() => pick(onLogout)}><Icon name="logout" size={19} />Log out</button>
            </div>

          </aside>
        </div>,
        document.body,
      )}
    </div>
  );
}
