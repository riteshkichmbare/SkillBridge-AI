import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api } from "../api/client.js";
import { useAuth } from "../context/AuthContext.jsx";
import PasswordField from "../components/PasswordField.jsx";
import Alert from "../components/Alert.jsx";
import { passwordIssues, validateEmail } from "../utils/validators.js";

export default function Signup() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");

    const emailErr = validateEmail(email);
    if (emailErr) return setError(emailErr);
    if (passwordIssues(password).length) return setError("Please choose a stronger password.");

    setBusy(true);
    try {
      await api.signup(email.trim(), password);
      try {
        await login(email.trim(), password);
        navigate("/", { replace: true });
      } catch {
        navigate("/login", { replace: true, state: { notice: "Account created. Please log in." } });
      }
    } catch (err) {
      setError(
        err.status === 409
          ? "An account with this email already exists. Try logging in instead."
          : err.message
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="auth-page">
      <form className="card auth-card" onSubmit={handleSubmit} noValidate>
        <h1>Create your account</h1>
        <p className="muted">Analyse your resume, close skill gaps and practise interviews.</p>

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

        <PasswordField
          value={password}
          onChange={setPassword}
          showRules
          autoComplete="new-password"
        />

        <button className="btn btn-primary btn-block" disabled={busy}>
          {busy ? "Creating account…" : "Sign up"}
        </button>

        <p className="auth-foot">
          Already have an account? <Link to="/login">Log in</Link>
        </p>
      </form>
    </div>
  );
}
