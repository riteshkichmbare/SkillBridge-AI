import { useSettingsController } from '../../controllers/useSettingsController';
import FindMeSwitch from '../components/FindMeSwitch';
import LoginActivityCard from '../components/LoginActivityCard';
import TwoFactorCard from '../components/TwoFactorCard';
import Icon from '../components/Icon';
import { Err, PageHeader } from '../components/ui';

/* Settings (S4, S5) */
export default function SettingsView({ user, setUser, go, onOut }) {
  const s = useSettingsController({ onOut });
  const recruiter = user?.accountType === 'recruiter';
  const { confirming, setConfirming, err, deleteAccount } = s;

  return (
    <>
      <PageHeader icon="user" title="Settings" sub={recruiter ? 'Notifications, security and your data. Your name and contact details are under Company details in the profile menu.' : 'Notifications, security and your data. Your name, photo, details and career goal are on Your profile.'} />
      <div className="card">
        <h2 className="card-title"><Icon name="bell" />Notifications</h2>
        <p>{recruiter ? 'The bell at the top tells you when someone applies, writes to you or replies to an interview.' : 'The bell at the top tells you about your job applications, new jobs for your target role, weeks without study and finished test results.'}</p>
        <label className="inline">
          <input type="checkbox" checked={Boolean(s.byEmail)} disabled={s.byEmail === null || s.saving} onChange={e => s.changeByEmail(e.target.checked)} />
          Also send them by email to {user?.email}
        </label>
        <p className="mute small">{recruiter ? 'One email for each new applicant, reply and chat.' : 'At most one email about new jobs a day and one study reminder a week.'} Turn it off here at any time.</p>
        {!recruiter && (
          <>
            <label className="inline">
              <input type="checkbox" checked={Boolean(s.jobAlerts)} disabled={s.jobAlerts === null || s.saving} onChange={e => s.changeJobAlerts(e.target.checked)} />
              Weekly job alerts by email
            </label>
            <p className="mute small">Once a week, the new jobs on SkillSetu that match the skills on your resume.</p>
          </>
        )}
        <p className="mute small"><Icon name="calendar" size={14} /> Interview reminders always come by email: the day before, and on the morning of the interview.</p>
        <Err m={s.emailErr} />
      </div>
      {!recruiter && <FindMeSwitch />}
      <TwoFactorCard user={user} setUser={setUser} />
      {/* The key loads it again when two-step verification changes, which is in the history too. */}
      <LoginActivityCard key={String(user.twoFactor)} twoFactor={user.twoFactor} />
      <div className="card">
        <h2 className="card-title"><Icon name="download" />Your data</h2>
        <p>See everything SkillSetu has saved about you, and download it as a PDF.</p>
        <button className="btn ghost" onClick={() => go('mydata')}>Download your data</button>
      </div>
      <div className="card danger-zone">
        <h2 className="card-title"><Icon name="trash" />Delete account</h2>
        <p>{recruiter ? 'This permanently removes your company, your jobs and every application to them.' : 'This permanently removes your files and records. Companies no longer see your applications.'} Download your data first if you want to keep a copy.</p>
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
