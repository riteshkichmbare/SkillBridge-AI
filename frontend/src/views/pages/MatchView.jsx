import { useMatchController } from '../../controllers/useMatchController';
import { useJobSearchController } from '../../controllers/useJobSearchController';
import JobSearch from '../components/JobSearch';
import { Chip, Err, Progress } from '../components/ui';

/* Match and gaps (R11–R20) */
export default function MatchView({ go, openId, setMatch, prefs }) {
  const search = useJobSearchController({ prefs });
  const c = useMatchController({ go, openId, setMatch, role: search.role });

  if (c.result) return <MatchResult c={c} />;

  if (!c.resumes.length && !c.busy) {
    return (
      <>
        <h1>Job match</h1>
        <div className="card">
          <p>Confirm a resume first.</p>
          <button className="btn" onClick={() => go('resumes')}>Go to resumes</button>
          <Err m={c.err} />
        </div>
        <JobSearch s={search} />
      </>
    );
  }

  return (
    <>
      <h1>Job match</h1>
      {!c.picked && !c.job && <JobSearch s={search} onPick={c.pickJob} />}
      <div className="card">
        <h2>{c.picked ? c.picked.title : 'Or paste a job description'}</h2>
        <label>Resume</label>
        <select value={c.resumeId} onChange={e => c.setResumeId(e.target.value)}>
          {c.resumes.map(r => <option key={r.id} value={r.id}>{r.filename}</option>)}
        </select>
        <label>Job description</label>
        <textarea rows={9} value={c.text} onChange={e => c.setText(e.target.value)} placeholder="Paste the job description here" disabled={!!c.job} />
        {!c.job && (
          <div className="row" style={{ marginTop: '.8rem' }}>
            <button className="btn" disabled={c.busy} onClick={c.extractJob}>Find job skills</button>
          </div>
        )}
        {(c.picked || c.job) && (
          <div className="row" style={{ marginTop: '.8rem' }}>
            <button className="btn ghost" disabled={c.busy} onClick={c.reset}>Choose another job</button>
          </div>
        )}
      </div>
      {c.job && <JobSkills c={c} />}
      <Err m={c.err} />
      <Progress on={c.busy} />
    </>
  );
}

function JobSkills({ c }) {
  return (
    <div className="card">
      <h2>Skills in this job</h2>
      {!c.job.skills.length && <p className="note">No skills were found. Add some below to see a score.</p>}
      {c.job.skills.map((s, i) => (
        <div className="row" key={i} style={{ marginBottom: '.4rem' }}>
          <input className="grow" aria-label="Skill" value={s.name} onChange={e => c.updateSkill(i, { name: e.target.value })} />
          <select aria-label="Importance" value={s.importance} onChange={e => c.updateSkill(i, { importance: e.target.value })}>
            <option>required</option>
            <option>preferred</option>
          </select>
          <button className="link" onClick={() => c.removeSkill(i)}>Remove</button>
        </div>
      ))}
      <div className="row">
        <button className="btn ghost" onClick={c.addSkill}>Add skill</button>
        <button className="btn" disabled={!c.canCalculate} onClick={c.calculate}>Calculate match</button>
      </div>
    </div>
  );
}

function MatchResult({ c }) {
  const { result, gaps, known } = c;
  return (
    <>
      <h1>{result.title}</h1>
      <div className="card">
        <div className="score">{result.score}%</div>
        <p className="mute">Match score. This is guidance based on skills and evidence only.</p>
      </div>
      <div className="card">
        <h2>How the score was calculated</h2>
        <div className="tbl">
          <table>
            <thead><tr><th>Skill</th><th>Weight</th><th>Match</th><th>Evidence</th></tr></thead>
            <tbody>
              {result.details.map(d => (
                <tr key={d.skill}>
                  <td>{d.skill} <span className="mute">({d.importance})</span></td>
                  <td>{d.weight}</td>
                  <td>{d.value}</td>
                  <td>{d.evidence}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
      <div className="card">
        <h2>Skill gaps, ranked</h2>
        {!gaps.length && <p>No gaps left. Nice.</p>}
        {gaps.map(g => (
          <div key={g.skill} className="row" style={{ padding: '.4rem 0', borderBottom: '1px solid var(--line)' }}>
            <b>{g.rank}. {g.skill}</b>
            <Chip s={g.status} />
            <span className="mute">{g.importance}</span>
            <span className="grow">{g.reason}</span>
            <button className="link" onClick={() => c.markKnown(g.skill)}>I already know this</button>
          </div>
        ))}
        {!!known.length && (
          <p className="mute">
            Marked as known: {known.join(', ')}. They are left out of your roadmap; the score stays the same until you update your resume.
          </p>
        )}
      </div>
      <div className="row">
        <button className="btn" onClick={c.buildRoadmap}>Build a roadmap</button>
        <button className="btn ghost" onClick={c.practiseInterview}>Practise an interview</button>
        <button className="btn ghost" onClick={c.reset}>New match</button>
      </div>
    </>
  );
}
