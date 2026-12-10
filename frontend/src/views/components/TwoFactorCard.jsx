import QRCode from 'react-qr-code';
import Icon from './Icon';
import { useTwoFactorController } from '../../controllers/useTwoFactorController';
import { Err, Field, PasswordField, Progress } from './ui';

/* Two-step verification with an authenticator app (Google Authenticator, Microsoft Authenticator, ...) */
export default function TwoFactorCard({ user, setUser }) {
  const { step, password, setPassword, code, setCode, setup, secret, busy, err, begin, cancel, submitPassword, confirm } =
    useTwoFactorController({ user, setUser });

  return (
    <div className="card">
      <h2 className="card-title"><Icon name="shield" />Two-step verification</h2>
      {step === 'idle' && (
        <>
          <p>
            {user.twoFactor
              ? 'On. Logging in asks for a code from your authenticator app.'
              : 'Off. Turn it on so that a stolen password is not enough to log in.'}
          </p>
          <button className={user.twoFactor ? 'btn ghost' : 'btn'} onClick={begin}>
            {user.twoFactor ? 'Turn off' : 'Turn on'}
          </button>
        </>
      )}

      {step === 'password' && (
        <form onSubmit={e => { e.preventDefault(); submitPassword(); }}>
          <PasswordField
            label="Your password (leave empty if you only log in with Google or GitHub)"
            autoComplete="current-password"
            autoFocus
            value={password}
            onChange={e => setPassword(e.target.value)}
          />
          <Err m={err} />
          <Progress on={busy} />
          <div className="row" style={{ marginTop: '.8rem' }}>
            <button className={user.twoFactor ? 'btn danger' : 'btn'} disabled={busy}>
              {user.twoFactor ? 'Turn off two-step verification' : 'Continue'}
            </button>
            <button type="button" className="btn ghost" onClick={cancel}>Cancel</button>
          </div>
        </form>
      )}

      {step === 'scan' && setup && (
        <form onSubmit={e => { e.preventDefault(); confirm(); }}>
          <p>1. Scan this with an authenticator app, such as Google Authenticator or Microsoft Authenticator.</p>
          <div style={{ background: '#fff', padding: '.8rem', width: 'fit-content', margin: '.5rem 0' }}>
            <QRCode value={setup.totpURI} size={176} title="QR code for your authenticator app" />
          </div>
          <p className="mute">Cannot scan? Enter this key in the app: <code style={{ wordBreak: 'break-all' }}>{secret}</code></p>
          <p style={{ marginTop: '.8rem' }}>
            2. Save these backup codes somewhere safe. Each one logs you in once if you lose your phone.
          </p>
          <pre style={{ columns: 2, margin: '.4rem 0' }}>{setup.backupCodes.join('\n')}</pre>
          <p style={{ marginTop: '.8rem' }}>3. Enter the 6-digit code the app shows now.</p>
          <Field label="6-digit code" autoComplete="one-time-code" inputMode="numeric" required value={code} onChange={e => setCode(e.target.value)} />
          <Err m={err} />
          <Progress on={busy} />
          <div className="row" style={{ marginTop: '.8rem' }}>
            <button className="btn" disabled={busy}>Turn on</button>
            <button type="button" className="btn ghost" onClick={cancel}>Cancel</button>
          </div>
        </form>
      )}

      {step === 'done' && (
        <>
          <p>Two-step verification is on. Next time you log in, enter the code from your app.</p>
          <button className="btn ghost" onClick={cancel}>OK</button>
        </>
      )}
    </div>
  );
}
