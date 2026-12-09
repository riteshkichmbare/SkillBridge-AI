import { useDashboardController } from '../../controllers/useDashboardController';
import { Chip, Err, Progress, ProgressBar } from '../components/ui';

/* Dashboard (S16–S20) */
export default function DashboardView({ go }) {
  const { data, busy, err } = useDashboardController();

  if (!data) return <><h1>Dashboard</h1><Err m={err} /><Progress on={busy} /></>;

  if (!data.resumes) {
    return (
      <>
        <h1>Dashboard</h1>
        <div className="card">
          <h2>Start here</h2>
          <p>Upload your resume to see how well you fit a job.</p>
          <button className="btn" onClick={() => go('resumes')}>Upload your resume</button>
        </div>
      </>
    );
  }

  return (
    <>
      <h1>Dashboard</h1>
      <p className="mute">Scores are guidance, not a hiring decision.</p>
      <MatchHistory history={data.history} go={go} />
      {data.skills && <SkillSummary skills={data.skills} />}
      <RoadmapProgress progress={data.progress} go={go} />
      <InterviewScores interviews={data.interviews} go={go} />
    </>
  );
}

function MatchHistory({ history, go }) {
  return (
    <div className="card">
      <h2>Match history</h2>
      {history.length ? (
        <div className="tbl">
          <table>
            <thead><tr><th>Job</th><th>Score</th><th>Date</th><th /></tr></thead>
            <tbody>
              {history.map(h => (
                <tr key={h.id}>
                  <td>{h.title}</td>
                  <td>{h.score}%</td>
                  <td>{h.date}</td>
                  <td><button className="link" onClick={() => go('match', h.id)}>Open result</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <>
          <p>No matches yet.</p>
          <button className="btn" onClick={() => go('match')}>Paste a job description</button>
        </>
      )}
    </div>
  );
}

function SkillSummary({ skills: { title, strong, weak, missing } }) {
  return (
    <div className="card">
      <h2>Skills for {title}</h2>
      <div className="stack" role="img" aria-label={`${strong} strong, ${weak} weak, ${missing} missing`}>
        <span style={{ flex: strong, background: 'var(--ok)' }} />
        <span style={{ flex: weak, background: 'var(--warn)' }} />
        <span style={{ flex: missing, background: 'var(--bad)' }} />
      </div>
      <p>
        <Chip s="strong" /> {strong} &nbsp;<Chip s="weak" /> {weak} &nbsp;<Chip s="missing" /> {missing} &nbsp;
        <span className="mute">of {strong + weak + missing}</span>
      </p>
    </div>
  );
}

function RoadmapProgress({ progress, go }) {
  return (
    <div className="card">
      <h2>Roadmap progress</h2>
      {progress.next || progress.percent ? (
        <>
          <ProgressBar percent={progress.percent} />
          <p>{progress.percent}% done{progress.next && <> — next: {progress.next}</>}</p>
        </>
      ) : (
        <>
          <p>No roadmap yet.</p>
          <button className="btn ghost" onClick={() => go('roadmap')}>Build a roadmap</button>
        </>
      )}
    </div>
  );
}

function InterviewScores({ interviews, go }) {
  return (
    <div className="card">
      <h2>Interview scores</h2>
      {interviews.length ? (
        <>
          <ul>{interviews.map(i => <li key={i.id}>{i.title}: {i.percent}%</li>)}</ul>
          <button className="btn ghost" onClick={() => go('results')}>See all results</button>
        </>
      ) : (
        <>
          <p>No finished tests.</p>
          <button className="btn ghost" onClick={() => go('interview')}>Practise an interview</button>
        </>
      )}
    </div>
  );
}
