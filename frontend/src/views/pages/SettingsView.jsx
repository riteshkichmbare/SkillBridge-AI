import { useSettingsController } from '../../controllers/useSettingsController';
import ProfileCard from '../components/ProfileCard';
import TwoFactorCard from '../components/TwoFactorCard';
import Icon from '../components/Icon';
import { Err, Field, PageHeader } from '../components/ui';

/* Settings (S4, S5) */
export default function SettingsView({ user, setUser, onOut }) {
  const { prefs, setPref, msg, confirming, setConfirming, err, save, deleteAccount } =
    useSettingsController({ user, setUser, onOut });

  return (
    <>
      <PageHeader icon="user" title="Settings" sub="Your profile, goals, security and data." />
      <ProfileCard user={user} setUser={setUser} />
      <div className="card">
        <h2 className="card-title"><Icon name="target" />Your goal</h2>
        <Field label="Target role" value={prefs.role} onChange={e => setPref('role', e.target.value)} />
        <Field label="Weekly study hours" type="number" min="1" max="60" value={prefs.hours} onChange={e => setPref('hours', +e.target.value)} />
        <div className="row" style={{ marginTop: '.8rem' }}>
          <button className="btn" onClick={save}>Save preferences</button>
          <span>{msg}</span>
        </div>
        <Err m={err} />
      </div>
      <TwoFactorCard user={user} setUser={setUser} />
      <div className="card danger-zone">
        <h2 className="card-title"><Icon name="trash" />Delete account</h2>
        <p>This permanently removes your files and records.</p>
        {confirming ? (
          <div className="row">
            <button className="btn danger" onClick={deleteAccount}>Yes, delete everything</button>
            <button className="btn ghost" onClick={() => setConfirming(false)}>Cancel</button>
          </div>
        ) : (
          <button className="btn danger" onClick={() => setConfirming(true)}>Delete my account</button>
        )}
      </div>
    </>
  );
}
