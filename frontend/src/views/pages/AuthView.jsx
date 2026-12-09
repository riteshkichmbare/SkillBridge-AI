import { useAuthController } from '../../controllers/useAuthController';
import Logo from '../components/Logo';
import { Err, Field, PasswordField, Progress } from '../components/ui';

const TITLES = { login: 'Log in', signup: 'Create account', forgot: 'Reset password' };
const BUTTONS = { login: 'Log in', signup: 'Sign up', forgot: 'Send reset link' };

/* Auth (S1–S3) */
export default function AuthView({ mode: initialMode, onIn, onBack }) {
  const { mode, setMode, form, setField, msg, busy, err, submit } = useAuthController({ onIn, initialMode });

  return (
    <div className="auth">
      <button type="button" className="link" onClick={onBack}>← Back to home</button>
      <h1><Logo /></h1>
      <p className="mute">See how your resume fits a job, and what to learn next.</p>
      <form className="card" onSubmit={e => { e.preventDefault(); submit(); }}>
        <h2>{TITLES[mode]}</h2>
        <Field label="Email" type="email" autoComplete="email" required value={form.email} onChange={e => setField('email', e.target.value)} />
        {mode !== 'forgot' && (
          <PasswordField label="Password" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} required value={form.password} onChange={e => setField('password', e.target.value)} />
        )}
        <Err m={err} />
        {msg && <p>{msg}</p>}
        <Progress on={busy} />
        <div className="row" style={{ marginTop: '1rem' }}>
          <button className="btn" disabled={busy}>{BUTTONS[mode]}</button>
        </div>
        <p style={{ marginTop: '1rem' }}>
          {mode === 'login' ? (
            <>
              <button type="button" className="link" onClick={() => setMode('signup')}>Create an account</button>
              {'  |  '}
              <button type="button" className="link" onClick={() => setMode('forgot')}>Forgot password</button>
            </>
          ) : (
            <button type="button" className="link" onClick={() => setMode('login')}>Back to log in</button>
          )}
        </p>
      </form>
    </div>
  );
}
