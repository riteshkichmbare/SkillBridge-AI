import { useResetPasswordController } from '../../controllers/useResetPasswordController';
import Logo from '../components/Logo';
import { Err, PasswordField, Progress } from '../components/ui';

/* New password (S3) */
export default function ResetPasswordView() {
  const { password, setPassword, done, busy, err, submit } = useResetPasswordController();

  return (
    <div className="auth">
      <h1><Logo /></h1>
      <form className="card" onSubmit={e => { e.preventDefault(); submit(); }}>
        <h2>Choose a new password</h2>
        {done ? (
          <p>Your password has been changed. <a href="/">Log in</a></p>
        ) : (
          <>
            <PasswordField label="New password" autoComplete="new-password" required value={password} onChange={e => setPassword(e.target.value)} />
            <Err m={err} />
            <Progress on={busy} />
            <div className="row" style={{ marginTop: '1rem' }}>
              <button className="btn" disabled={busy}>Change password</button>
              <a href="/">Back to log in</a>
            </div>
          </>
        )}
      </form>
    </div>
  );
}
