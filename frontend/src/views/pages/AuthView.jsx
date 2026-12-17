import { useAuthController } from '../../controllers/useAuthController';
import Icon, { GoogleMark } from '../components/Icon';
import AccountTypes from '../components/AccountTypes';
import Logo from '../components/Logo';
import { Err, Field, PasswordField, Progress } from '../components/ui';

const PERKS = [
  ['target', 'See your match score for any job'],
  ['map', 'Get a week-by-week learning plan'],
  ['chat', 'Practise with mock interview tests'],
];
const RECRUITER_PERKS = [
  ['briefcase', 'Post jobs and internships for free'],
  ['target', 'See how well each applicant fits'],
  ['badge', 'Spot skills verified with a test'],
];

const TITLES = { login: 'Log in', signup: 'Create account', forgot: 'Reset password', code: 'Two-step verification', confirm: 'Confirm your email' };
const BUTTONS = { login: 'Log in', signup: 'Sign up', forgot: 'Send reset link', code: 'Verify', confirm: 'Confirm and log in' };

/* Auth (S1–S3), with 2FA and Google login */
export default function AuthView({ mode: initialMode, onIn, onBack, onLegal }) {
  const { accountType, setAccountType, mode, setMode, form, setField, backup, setBackup, msg, providers, busy, err, submit, newCode, socialLogin } =
    useAuthController({ onIn, initialMode });
  const hiring = mode === 'signup' && accountType === 'recruiter';
  const social = (mode === 'login' || mode === 'signup') && providers.google;

  return (
    <div className="auth-split">
      <aside className="auth-brand" aria-hidden="true">
        <div className="auth-brand-in">
          <span className="auth-brand-name"><Logo alt="" /> <b className="brand-word">Skill<span>Setu</span></b></span>
          <p className="auth-quote">{hiring ? <>Find people<br />by their skills.</> : <>Build skills.<br />Unlock opportunities.</>}</p>
          <ul>{(hiring ? RECRUITER_PERKS : PERKS).map(([icon, text]) => <li key={text}><span><Icon name={icon} size={18} /></span>{text}</li>)}</ul>
        </div>
      </aside>
      <main className="auth">
        <h1><button type="button" className="auth-home" onClick={onBack} aria-label="SkillSetu home" title="Home"><Logo /></button></h1>
        <p className="mute">{hiring ? 'Post a job and see how well each applicant fits it.' : 'See how your resume fits a job, and what to learn next.'}</p>
        <form className="card auth-card" onSubmit={e => { e.preventDefault(); submit(); }}>
          <h2>{TITLES[mode]}</h2>
          {mode === 'code' ? (
            <>
              <p className="mute">
                {backup ? 'Enter one of the backup codes you saved. Each one works once.' : 'Open your authenticator app and enter the 6-digit code for SkillSetu.'}
              </p>
              <Field
                label={backup ? 'Backup code' : '6-digit code'}
                autoComplete="one-time-code"
                inputMode={backup ? 'text' : 'numeric'}
                required
                autoFocus
                value={form.code}
                onChange={e => setField('code', e.target.value)}
              />
            </>
          ) : mode === 'confirm' ? (
            <>
              <p className="mute">We sent a 6-digit code to <b>{form.email.trim()}</b>. It works for 15 minutes.</p>
              <Field label="Code from the email" autoComplete="one-time-code" inputMode="numeric" maxLength={7} required autoFocus value={form.code} onChange={e => setField('code', e.target.value)} />
              <p className="mute small">Can’t find the email? Check your Spam folder.</p>
            </>
          ) : (
            <>
              {mode === 'signup' && <AccountTypes value={accountType} onChange={setAccountType} />}
              <Field label={hiring ? 'Work email' : 'Email'} type="email" autoComplete="email" required value={form.email} onChange={e => setField('email', e.target.value)} />
              {mode !== 'forgot' && (
                <PasswordField label="Password" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} required value={form.password} onChange={e => setField('password', e.target.value)} />
              )}
            </>
          )}
          <Err m={err} />
          {msg && <div role="status"><p>{msg}</p>{mode === 'forgot' && <p className="mute small">Can’t find the email? Check your Spam folder.</p>}</div>}
          <Progress on={busy} />
          <button className="btn wide" disabled={busy}>{BUTTONS[mode]}</button>
          {mode === 'signup' && (
            <p className="agree small mute">
              By signing up, or continuing with Google, you agree to the{' '}
              <button type="button" className="link" onClick={() => onLegal('terms')}>Terms and Conditions</button> and the{' '}
              <button type="button" className="link" onClick={() => onLegal('privacy')}>Privacy Policy</button>.
            </p>
          )}
          {social && (
            <>
              <p className="or"><span>or</span></p>
              <div className="social">
                <button type="button" className="btn social-btn" disabled={busy} onClick={() => socialLogin('google')}><GoogleMark />Continue with Google</button>
              </div>
            </>
          )}
          <p className="auth-links">
            {mode === 'login' && (
              <>
                <button type="button" className="link" onClick={() => setMode('signup')}>Create an account</button>
                {'  |  '}
                <button type="button" className="link" onClick={() => setMode('forgot')}>Forgot password</button>
              </>
            )}
            {mode === 'code' && (
              <>
                <button type="button" className="link" onClick={() => { setBackup(!backup); setField('code', ''); }}>
                  {backup ? 'Use the authenticator app' : 'Use a backup code'}
                </button>
                {'  |  '}
              </>
            )}
            {mode === 'confirm' && <><button type="button" className="link" disabled={busy} onClick={newCode}>Send a new code</button>{'  |  '}</>}
            {mode !== 'login' && <button type="button" className="link" onClick={() => setMode('login')}>Back to log in</button>}
          </p>
        </form>
      </main>
    </div>
  );
}
