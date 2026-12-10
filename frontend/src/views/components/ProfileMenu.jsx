import { useEffect, useRef, useState } from 'react';
import { displayName } from '../../models/authModel';
import Avatar from './Avatar';
import Icon from './Icon';

/** The round profile icon at the top right. It opens a small menu with Settings and Log out. */
export default function ProfileMenu({ user, onSettings, onLogout }) {
  const [open, setOpen] = useState(false);
  const box = useRef(null);
  const name = displayName(user);

  // Close on a click outside or on Escape.
  useEffect(() => {
    if (!open) return undefined;
    const onDown = e => { if (!box.current?.contains(e.target)) setOpen(false); };
    const onKey = e => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('pointerdown', onDown); document.removeEventListener('keydown', onKey); };
  }, [open]);

  const pick = action => { setOpen(false); action(); };

  return (
    <div className="profile-menu" ref={box}>
      <button className="avatar-btn" aria-label="Account" aria-expanded={open} title={user?.email} onClick={() => setOpen(!open)}>
        <Avatar user={user} />
      </button>
      {open && (
        <div className="profile-pop">
          <div className="profile-who">
            <b>{name}</b>
            <span className="mute small">{user?.email}</span>
          </div>
          <button onClick={() => pick(onSettings)}><Icon name="user" size={18} />Settings</button>
          <button className="danger-item" onClick={() => pick(onLogout)}><Icon name="logout" size={18} />Log out</button>
        </div>
      )}
    </div>
  );
}
