import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { api } from "../api/client.js";
import PasswordField from "../components/PasswordField.jsx";
import Alert from "../components/Alert.jsx";
import { passwordIssues } from "../utils/validators.js";

export default function ResetPassword() {
  const [params] = useSearchParams();
  const token = params.get("token") || "";
  const navigate = useNavigate();

  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [linkProblem, setLinkProblem] = useState(!token);
  const [busy, setBusy] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    if (passwordIssues(password).length) return setError("Please choose a stronger password.");
    if (password !== confirm) return setError("Passwords do not match.");

    setBusy(true);
    try {
      await api.resetPassword(token, password);
      navigate("/login", {
        replace: true,
        state: { notice: "Password updated. Please log in with your new password." },
      });
    } catch (err) {
      if (err.status === 400 || err.status === 410 || err.status === 404) setLinkProblem(true);
      else setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  if (linkProblem) {
    return (
      <div className="auth-page">
        <div className="card auth-card">
          <h1>Link not valid</h1>
          <Alert>
            This reset link is invalid, has already been used, or has expired (links last 30
            minutes).
          </Alert>
          <Link className="btn btn-primary btn-block" to="/forgot-password">
            Request a new link
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="auth-page">
      <form className="card auth-card" onSubmit={handleSubmit} noValidate>
        <h1>Choose a new password</h1>
        <Alert>{error}</Alert>

        <PasswordField
          id="new-password"
          label="New password"
          value={password}
          onChange={setPassword}
          showRules
          autoComplete="new-password"
        />
        <PasswordField
          id="confirm-password"
          label="Confirm new password"
          value={confirm}
          onChange={setConfirm}
          autoComplete="new-password"
        />

        <button className="btn btn-primary btn-block" disabled={busy}>
          {busy ? "Saving…" : "Update password"}
        </button>
      </form>
    </div>
  );
}
