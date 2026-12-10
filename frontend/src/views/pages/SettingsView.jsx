import { useSettingsController } from '../../controllers/useSettingsController';
import TwoFactorCard from '../components/TwoFactorCard';
import Icon from '../components/Icon';
import { Err, PageHeader } from '../components/ui';

/* Settings (S4, S5) */
export default function SettingsView({ user, setUser, onOut }) {
  const { confirming, setConfirming, err, deleteAccount } = useSettingsController({ onOut });

  return (
    <>
      <PageHeader icon="user" title="Settings" sub="Security and your data. Your name, photo, details and career goal are on Your profile." />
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
