import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../api/client.js";
import { useAuth } from "../context/AuthContext.jsx";
import Alert from "../components/Alert.jsx";
import { validateHours } from "../utils/validators.js";

const LEVELS = ["", "Student", "Fresher", "1-3 years", "3-5 years", "5+ years"];

export default function Settings() {
  return (
    <>
      <h1>Settings</h1>
      <PreferencesForm />
      <DeleteAccount />
    </>
  );
}

// ---------- S5: save profile preferences ----------
function PreferencesForm() {
  const [targetRole, setTargetRole] = useState("");
  const [hours, setHours] = useState("");
  const [level, setLevel] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    let active = true;
    api
      .getPreferences()
      .then((p) => {
        if (!active || !p) return;
        setTargetRole(p.target_role || "");
        setHours(p.weekly_study_hours != null ? String(p.weekly_study_hours) : "");
        setLevel(p.experience_level || "");
      })
      .catch(() => {})
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, []);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setSaved(false);
    const hoursErr = validateHours(hours);
    if (hoursErr) return setError(hoursErr);

    setBusy(true);
    try {
      await api.savePreferences({
        target_role: targetRole.trim(),
        weekly_study_hours: Number(hours),
        experience_level: level || null,
      });
      setSaved(true);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="card form-card" onSubmit={handleSubmit} noValidate>
      <h2>Profile preferences</h2>
      <p className="muted">These pre-fill your roadmap form.</p>

      <Alert>{error}</Alert>
      <Alert type="success">{saved ? "Preferences saved." : ""}</Alert>

      <div className="field">
        <label htmlFor="pref-role">Target role</label>
        <input
          id="pref-role"
          value={targetRole}
          onChange={(e) => setTargetRole(e.target.value)}
          placeholder="e.g. Data Analyst"
          disabled={loading}
        />
      </div>

      <div className="field">
        <label htmlFor="pref-hours">Study hours per week</label>
        <input
          id="pref-hours"
          type="number"
          min="1"
          max="60"
          value={hours}
          onChange={(e) => setHours(e.target.value)}
          disabled={loading}
        />
      </div>

      <div className="field">
        <label htmlFor="pref-level">Experience level</label>
        <select
          id="pref-level"
          value={level}
          onChange={(e) => setLevel(e.target.value)}
          disabled={loading}
        >
          {LEVELS.map((l) => (
            <option key={l} value={l}>{l || "Select…"}</option>
          ))}
        </select>
      </div>

      <button className="btn btn-primary" disabled={busy || loading}>
        {busy ? "Saving…" : "Save preferences"}
      </button>
    </form>
  );
}

// ---------- S4: delete the account ----------
function DeleteAccount() {
  const { setUser } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const [phrase, setPhrase] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const canDelete = phrase === "DELETE" && password.length > 0 && !busy;

  async function handleDelete(e) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      await api.deleteAccount(password);
      setUser(null);
      navigate("/signup", { replace: true });
    } catch (err) {
      setError(err.status === 401 || err.status === 403 ? "Incorrect password." : err.message);
      setBusy(false);
    }
  }

  return (
    <section className="card danger-zone">
      <h2>Delete account</h2>
      <p>
        This permanently removes your account, uploaded resumes, analyses, roadmaps and interview
        history. It cannot be undone.
      </p>

      {!open ? (
        <button className="btn btn-danger" onClick={() => setOpen(true)}>
          Delete my account…
        </button>
      ) : (
        <form onSubmit={handleDelete}>
          <Alert>{error}</Alert>

          <div className="field">
            <label htmlFor="del-phrase">Type DELETE to confirm</label>
            <input
              id="del-phrase"
              value={phrase}
              onChange={(e) => setPhrase(e.target.value)}
              autoComplete="off"
            />
          </div>

          <div className="field">
            <label htmlFor="del-password">Your password</label>
            <input
              id="del-password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
            />
          </div>

          <div className="row-gap">
            <button className="btn btn-danger" disabled={!canDelete}>
              {busy ? "Deleting…" : "Permanently delete"}
            </button>
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => {
                setOpen(false);
                setPhrase("");
                setPassword("");
                setError("");
              }}
            >
              Cancel
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
