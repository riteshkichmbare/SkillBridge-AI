import { useEffect, useState } from "react";
import { api } from "../api/client.js";
import Alert from "../components/Alert.jsx";
import { validateHours } from "../utils/validators.js";

// Demo data until the Gap analysis module (Module 4) saves real gaps through PUT /gaps.
const SAMPLE_GAPS = [
  { skill_key: "sql", skill_name: "SQL", rank: 1, est_hours: 12 },
  { skill_key: "pandas", skill_name: "pandas", rank: 2, est_hours: 15 },
  { skill_key: "statistics", skill_name: "Statistics", rank: 3, est_hours: 15 },
  { skill_key: "data-visualization", skill_name: "Data visualisation", rank: 4, est_hours: 10 },
  { skill_key: "power-bi", skill_name: "Power BI", rank: 5, est_hours: 12 },
];

function isoDateInDays(days) {
  return new Date(Date.now() + days * 86400000).toISOString().slice(0, 10);
}

function formatDate(iso) {
  return new Date(iso + "T00:00:00").toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export default function Roadmap() {
  const [loading, setLoading] = useState(true);
  const [roadmap, setRoadmap] = useState(null);
  const [gaps, setGaps] = useState([]);
  const [prefs, setPrefs] = useState({});
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    Promise.all([
      api.getRoadmap(),
      api.getGaps().catch(() => []),
      api.getPreferences().catch(() => ({})),
    ])
      .then(([r, g, p]) => {
        if (!active) return;
        setRoadmap(r);
        setGaps(g || []);
        setPrefs(p || {});
      })
      .catch((err) => active && setError(err.message))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, []);

  async function loadSampleGaps() {
    setError("");
    try {
      setGaps(await api.saveGaps(SAMPLE_GAPS));
    } catch (err) {
      setError(err.message);
    }
  }

  // S9: tick or untick, saved on the server, progress comes back from the server.
  async function toggleItem(item) {
    setError("");
    try {
      const result = await api.setItemDone(item.id, !item.completed);
      setRoadmap((current) => ({
        ...current,
        progress: result.progress,
        weeks: current.weeks.map((week) => ({
          ...week,
          topics: week.topics.map((t) =>
            t.id === item.id ? { ...t, completed: result.item.completed } : t
          ),
          practice:
            week.practice && week.practice.id === item.id
              ? { ...week.practice, completed: result.item.completed }
              : week.practice,
        })),
      }));
    } catch (err) {
      setError(err.message);
    }
  }

  async function deleteRoadmap() {
    if (!window.confirm("Delete this roadmap and all your progress on it?")) return;
    setError("");
    try {
      await api.deleteRoadmap();
      setRoadmap(null);
    } catch (err) {
      setError(err.message);
    }
  }

  if (loading) return <p className="muted">Loading…</p>;

  return (
    <>
      <h1>Learning roadmap</h1>
      <Alert>{error}</Alert>

      {!roadmap && gaps.length === 0 && (
        <div className="card form-card">
          <h2>No skill gaps yet</h2>
          <p className="muted">
            The roadmap is built from your ranked skill gaps, which come from comparing your resume
            with a job. That step is not connected yet, so you can load sample gaps to try the
            roadmap.
          </p>
          <button className="btn btn-primary" onClick={loadSampleGaps}>
            Load sample gaps
          </button>
        </div>
      )}

      {!roadmap && gaps.length > 0 && (
        <CreateForm gaps={gaps} prefs={prefs} onCreated={setRoadmap} />
      )}

      {roadmap && (
        <RoadmapView
          roadmap={roadmap}
          onToggle={toggleItem}
          onRebuilt={setRoadmap}
          onDelete={deleteRoadmap}
        />
      )}
    </>
  );
}

// ---------- S6: create ----------
function CreateForm({ gaps, prefs, onCreated }) {
  const [role, setRole] = useState(prefs.target_role || "");
  const [hours, setHours] = useState(prefs.weekly_study_hours != null ? String(prefs.weekly_study_hours) : "");
  const [date, setDate] = useState(isoDateInDays(84));
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    const hoursErr = validateHours(hours, 2);
    if (hoursErr) return setError(hoursErr);
    if (!date) return setError("Choose a target date.");

    setBusy(true);
    try {
      onCreated(
        await api.createRoadmap({
          weekly_study_hours: Number(hours),
          target_date: date,
          target_role: role.trim() || null,
        })
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="card form-card" onSubmit={handleSubmit} noValidate>
      <h2>Build your plan</h2>
      <p className="muted">
        {gaps.length} skill gap{gaps.length !== 1 ? "s" : ""} will be planned, highest rank first:{" "}
        {gaps.map((g) => g.skill_name).join(", ")}.
      </p>
      <Alert>{error}</Alert>

      <div className="field">
        <label htmlFor="role">Target role (optional)</label>
        <input id="role" value={role} onChange={(e) => setRole(e.target.value)} placeholder="e.g. Data Analyst" />
      </div>
      <div className="field">
        <label htmlFor="hours">Study hours per week</label>
        <input id="hours" type="number" min="2" max="60" value={hours} onChange={(e) => setHours(e.target.value)} />
      </div>
      <div className="field">
        <label htmlFor="date">Target date</label>
        <input id="date" type="date" min={isoDateInDays(1)} max={isoDateInDays(365)} value={date} onChange={(e) => setDate(e.target.value)} />
      </div>

      <button className="btn btn-primary" disabled={busy}>
        {busy ? "Building…" : "Generate roadmap"}
      </button>
    </form>
  );
}

// ---------- S7 + S9 + S10: view, tick, rebuild ----------
function RoadmapView({ roadmap, onToggle, onRebuilt, onDelete }) {
  const { progress, summary } = roadmap;
  const [showRebuild, setShowRebuild] = useState(false);

  return (
    <>
      <section className="card summary">
        <div className="row-between">
          <div>
            <h2>{roadmap.target_role ? `Plan for ${roadmap.target_role}` : "Your plan"}</h2>
            <p className="muted">
              {roadmap.weekly_study_hours} hours a week, target {formatDate(roadmap.target_date)}
            </p>
          </div>
          <div className="progress-number">{progress.percent}%</div>
        </div>

        <div
          className="progress-bar"
          role="progressbar"
          aria-valuenow={progress.percent}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Roadmap progress"
        >
          <span style={{ width: `${progress.percent}%` }} />
        </div>
        <p className="muted small">
          {progress.completed_hours} of {progress.total_hours} hours done · {progress.completed_items} of{" "}
          {progress.total_items} items ticked
        </p>

        <Alert type={summary.fits ? "success" : "warning"}>{summary.message}</Alert>

        {!summary.fits && summary.not_covered?.length > 0 && (
          <ul className="left-out">
            {summary.not_covered.map((n) => (
              <li key={n.skill_key}>
                Not planned: {n.skill_name} (rank {n.rank}, {n.hours_needed} h)
              </li>
            ))}
          </ul>
        )}

        <div className="row-gap">
          <button className="btn btn-ghost" onClick={() => setShowRebuild((v) => !v)}>
            {showRebuild ? "Close" : "Change hours or date"}
          </button>
          <button className="btn btn-ghost" onClick={onDelete}>Delete roadmap</button>
        </div>

        {showRebuild && (
          <RebuildForm
            roadmap={roadmap}
            onRebuilt={(r) => {
              onRebuilt(r);
              setShowRebuild(false);
            }}
          />
        )}
      </section>

      <section className="weeks">
        {roadmap.weeks.length === 0 && <p className="muted">Nothing left to plan. Well done!</p>}
        {roadmap.weeks.map((week) => (
          <WeekCard key={week.week} week={week} onToggle={onToggle} />
        ))}
      </section>
    </>
  );
}

function WeekCard({ week, onToggle }) {
  return (
    <article className="card week">
      <header className="row-between">
        <h3>Week {week.week}</h3>
        <span className="muted small">
          from {formatDate(week.starts_on)} · {week.hours} h
        </span>
      </header>

      <ul className="items">
        {week.topics.map((t) => (
          <li key={t.id} className={t.completed ? "done" : ""}>
            <label className="check">
              <input type="checkbox" checked={t.completed} onChange={() => onToggle(t)} />
              <span className="item-title">{t.title}</span>
              <span className="hours">{t.hours} h</span>
            </label>
            {t.resources.length > 0 ? (
              <ul className="resources">
                {t.resources.map((r) => (
                  <li key={r.id}>
                    {r.url.startsWith("https://") ? (
                      <a href={r.url} target="_blank" rel="noopener noreferrer">{r.title}</a>
                    ) : (
                      r.title
                    )}
                    <span className="muted small"> · {r.type}, {r.level}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="muted small resources">No curated resources for this skill yet.</p>
            )}
          </li>
        ))}

        {week.practice && (
          <li className={`practice ${week.practice.completed ? "done" : ""}`}>
            <label className="check">
              <input type="checkbox" checked={week.practice.completed} onChange={() => onToggle(week.practice)} />
              <span className="item-title">
                <strong>Practice:</strong> {week.practice.title}
              </span>
              <span className="hours">{week.practice.hours} h</span>
            </label>
          </li>
        )}
      </ul>
    </article>
  );
}

// ---------- S10: rebuild ----------
function RebuildForm({ roadmap, onRebuilt }) {
  const [hours, setHours] = useState(String(roadmap.weekly_study_hours));
  const [date, setDate] = useState(roadmap.target_date);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    const hoursErr = validateHours(hours, 2);
    if (hoursErr) return setError(hoursErr);

    setBusy(true);
    try {
      onRebuilt(await api.rebuildRoadmap({ weekly_study_hours: Number(hours), target_date: date }));
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="rebuild" onSubmit={handleSubmit} noValidate>
      <p className="muted small">Items you have already completed are kept. Only the rest is re-planned.</p>
      <Alert>{error}</Alert>
      <div className="row-gap">
        <div className="field grow">
          <label htmlFor="rb-hours">Study hours per week</label>
          <input id="rb-hours" type="number" min="2" max="60" value={hours} onChange={(e) => setHours(e.target.value)} />
        </div>
        <div className="field grow">
          <label htmlFor="rb-date">Target date</label>
          <input id="rb-date" type="date" min={isoDateInDays(1)} max={isoDateInDays(365)} value={date} onChange={(e) => setDate(e.target.value)} />
        </div>
      </div>
      <button className="btn btn-primary" disabled={busy}>
        {busy ? "Rebuilding…" : "Rebuild plan"}
      </button>
    </form>
  );
}
