import { useEffect, useState } from "react";
import { api } from "../api/client.js";
import Alert from "../components/Alert.jsx";
import { validateHours } from "../utils/validators.js";

// S5: target role and weekly study hours are pre-filled from saved preferences.
// The user can still change them for this run without saving.
export default function Roadmap() {
  const [targetRole, setTargetRole] = useState("");
  const [hours, setHours] = useState("");
  const [loadingPrefs, setLoadingPrefs] = useState(true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [roadmap, setRoadmap] = useState(null);

  useEffect(() => {
    let active = true;
    api
      .getPreferences()
      .then((p) => {
        if (!active || !p) return;
        setTargetRole(p.target_role || "");
        setHours(p.weekly_study_hours != null ? String(p.weekly_study_hours) : "");
      })
      .catch(() => {
        /* no saved preferences yet: leave the form empty */
      })
      .finally(() => active && setLoadingPrefs(false));
    return () => {
      active = false;
    };
  }, []);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setRoadmap(null);
    if (!targetRole.trim()) return setError("Enter a target role.");
    const hoursErr = validateHours(hours);
    if (hoursErr) return setError(hoursErr);

    setBusy(true);
    try {
      const result = await api.generateRoadmap({
        target_role: targetRole.trim(),
        weekly_study_hours: Number(hours),
      });
      setRoadmap(result);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  const weeks = Array.isArray(roadmap?.weeks) ? roadmap.weeks : [];

  return (
    <>
      <h1>Learning roadmap</h1>
      <p className="muted">Your saved preferences are filled in. Change them here for this run only.</p>

      <form className="card form-card" onSubmit={handleSubmit} noValidate>
        <Alert>{error}</Alert>

        <div className="field">
          <label htmlFor="role">Target role</label>
          <input
            id="role"
            value={targetRole}
            onChange={(e) => setTargetRole(e.target.value)}
            placeholder={loadingPrefs ? "Loading…" : "e.g. Data Analyst"}
          />
        </div>

        <div className="field">
          <label htmlFor="hours">Study hours per week</label>
          <input
            id="hours"
            type="number"
            min="1"
            max="60"
            value={hours}
            onChange={(e) => setHours(e.target.value)}
            placeholder={loadingPrefs ? "Loading…" : "e.g. 8"}
          />
        </div>

        <button className="btn btn-primary" disabled={busy || loadingPrefs}>
          {busy ? "Generating…" : "Generate roadmap"}
        </button>
      </form>

      {weeks.length > 0 && (
        <section className="roadmap">
          {weeks.map((w, i) => (
            <div className="card" key={w.week ?? i}>
              <h3>Week {w.week ?? i + 1}{w.title ? `: ${w.title}` : ""}</h3>
              <ul>
                {(w.topics || []).map((t, j) => (
                  <li key={j}>{typeof t === "string" ? t : t.name}</li>
                ))}
              </ul>
            </div>
          ))}
        </section>
      )}
    </>
  );
}
