import { useAuthController } from '../../controllers/useAuthController';
import Logo from '../components/Logo';
import { Err, Field, PasswordField, Progress } from '../components/ui';

const TITLES = { login: 'Log in', signup: 'Create account', forgot: 'Reset password', code: 'Two-step verification' };
const BUTTONS = { login: 'Log in', signup: 'Sign up', forgot: 'Send reset link', code: 'Verify' };

/* Auth (S1–S3), with 2FA and Google/GitHub login */
export default function AuthView({ mode: initialMode, onIn, onBack }) {
  const { mode, setMode, form, setField, backup, setBackup, msg, providers, busy, err, submit, socialLogin } =
    useAuthController({ onIn, initialMode });
  const social = (mode === 'login' || mode === 'signup') && (providers.google || providers.github);

  return (
    <div className="auth">
      <button type="button" className="link" onClick={onBack}>← Back to home</button>
      <h1><Logo /></h1>
      <p className="mute">See how your resume fits a job, and what to learn next.</p>
      <form className="card" onSubmit={e => { e.preventDefault(); submit(); }}>
        <h2>{TITLES[mode]}</h2>
        {mode === 'code' ? (
          <>
            <p className="mute">
              {backup ? 'Enter one of the backup codes you saved. Each one works once.' : 'Open your authenticator app and enter the 6-digit code for SkillBridge AI.'}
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
        ) : (
          <>
            <Field label="Email" type="email" autoComplete="email" required value={form.email} onChange={e => setField('email', e.target.value)} />
            {mode !== 'forgot' && (
              <PasswordField label="Password" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} required value={form.password} onChange={e => setField('password', e.target.value)} />
            )}
          </>
        )}
        <Err m={err} />
        {msg && <p>{msg}</p>}
        <Progress on={busy} />
        <div className="row" style={{ marginTop: '1rem' }}>
          <button className="btn" disabled={busy}>{BUTTONS[mode]}</button>
        </div>
        {social && (
          <div className="row" style={{ marginTop: '.8rem' }}>
            {providers.google && <button type="button" className="btn ghost" disabled={busy} onClick={() => socialLogin('google')}>Continue with Google</button>}
            {providers.github && <button type="button" className="btn ghost" disabled={busy} onClick={() => socialLogin('github')}>Continue with GitHub</button>}
          </div>
        )}
        <p style={{ marginTop: '1rem' }}>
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
          {mode !== 'login' && <button type="button" className="link" onClick={() => setMode('login')}>Back to log in</button>}
        </p>
      </form>
    </div>
  );
}
