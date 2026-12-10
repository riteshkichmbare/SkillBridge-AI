import { useProfileController } from '../../controllers/useProfileController';
import Avatar from './Avatar';
import Icon from './Icon';
import { Err, Field } from './ui';

/** Name and photo. */
export default function ProfileCard({ user, setUser }) {
  const c = useProfileController({ user, setUser });
  const onFile = e => {
    const file = e.target.files[0];
    e.target.value = '';
    if (file) c.pickPhoto(file);
  };
  return (
    <div className="card">
      <h2 className="card-title"><Icon name="user" />Your profile</h2>
      <div className="profile-edit">
        <div className="photo-col">
          <Avatar user={{ ...user, name: c.name, image: c.shown }} className="avatar-xl" />
          <label className="btn ghost small-btn">
            <Icon name="upload" size={16} />{c.shown ? 'Change photo' : 'Add photo'}
            <input className="sr-only" type="file" accept="image/png,image/jpeg,image/webp" aria-label="Profile photo" onChange={onFile} />
          </label>
          {c.shown && <button className="link" onClick={c.removePhoto}>Remove photo</button>}
        </div>
        <div className="grow">
          <Field label="Your name" value={c.name} maxLength={100} onChange={e => c.setName(e.target.value)} />
          <p className="mute small">Shown on your home page, dashboard and menu. Email: {user.email}</p>
          <div className="row" style={{ marginTop: '.8rem' }}>
            <button className="btn" disabled={c.busy || !c.changed} onClick={c.save}>Save profile</button>
            <span role="status">{c.msg}</span>
          </div>
          <Err m={c.err} />
        </div>
      </div>
    </div>
  );
}
