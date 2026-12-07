import { useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api/client.js";
import Alert from "../components/Alert.jsx";
import { validateEmail } from "../utils/validators.js";

export default function ForgotPassword() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    const emailErr = validateEmail(email);
    if (emailErr) return setError(emailErr);

    setBusy(true);
    try {
      await api.forgotPassword(email.trim());
      setSent(true);
    } catch (err) {
      // Rate limit or network problems. Never reveal whether the email exists.
      if (err.status === 429) setError("Too many requests. Please wait a few minutes and try again.");
      else if (err.status === 0) setError(err.message);
      else setSent(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="auth-page">
      <form className="card auth-card" onSubmit={handleSubmit} noValidate>
        <h1>Reset your password</h1>

        {sent ? (
          <>
            <Alert type="success">
              If an account exists for that email, we have sent a reset link. It works once and
              expires after 30 minutes.
            </Alert>
            <p className="auth-foot"><Link to="/login">Back to log in</Link></p>
          </>
        ) : (
          <>
            <p className="muted">Enter your email and we will send you a reset link.</p>
            <Alert>{error}</Alert>
            <div className="field">
              <label htmlFor="email">Email</label>
              <input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
                required
              />
            </div>
            <button className="btn btn-primary btn-block" disabled={busy}>
              {busy ? "Sending…" : "Send reset link"}
            </button>
            <p className="auth-foot"><Link to="/login">Back to log in</Link></p>
          </>
        )}
      </form>
    </div>
  );
}
