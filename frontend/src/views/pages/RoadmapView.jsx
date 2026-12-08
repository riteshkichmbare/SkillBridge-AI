import { useRoadmapController } from '../../controllers/useRoadmapController';
import { Err, Progress, ProgressBar } from '../components/ui';

/* Roadmap (S6–S10) */
export default function RoadmapView({ match, go, prefs }) {
  const { hours, setHours, date, setDate, roadmaps, busy, err, generate, toggleItem } = useRoadmapController({ match, prefs });

  return (
    <>
      <h1>Learning roadmap</h1>
      <div className="card">
        {match?.match_id ? (
          <>
            <p>For <b>{match.title}</b></p>
            <div className="row">
              <div>
                <label>Hours per week</label>
                <input type="number" min="1" max="60" value={hours} onChange={e => setHours(e.target.value)} />
              </div>
              <div>
                <label>Target date</label>
                <input type="date" value={date} onChange={e => setDate(e.target.value)} />
              </div>
            </div>
            <div className="row" style={{ marginTop: '.8rem' }}>
              <button className="btn" disabled={busy || !date} onClick={generate}>Generate roadmap</button>
            </div>
          </>
        ) : (
          <>
            <p>Run a job match first, then build a roadmap from its gaps.</p>
            <button className="btn" onClick={() => go('match')}>Go to job match</button>
          </>
        )}
        <Err m={err} />
        <Progress on={busy} />
      </div>
      {roadmaps.map(r => <RoadmapCard key={r.id} roadmap={r} onToggle={item => toggleItem(r.id, item)} />)}
    </>
  );
}

function RoadmapCard({ roadmap, onToggle }) {
  return (
    <div className="card">
      <h2>{roadmap.title}</h2>
      {roadmap.note && <p className="note">{roadmap.note}</p>}
      <ProgressBar percent={roadmap.percent} />
      <p>{roadmap.percent}% complete</p>
      {roadmap.weeks.map(({ week, items }) => (
        <div key={week}>
          <h2 style={{ marginTop: '1rem' }}>Week {week}</h2>
          {items.map(item => (
            <label className="inline" key={item.id}>
              <input type="checkbox" checked={item.done} onChange={() => onToggle(item)} />
              <span>
                <b>{item.topic}</b> ({item.hours} h) — {item.task}
                {item.resource && <> · <a href={item.resource} target="_blank" rel="noreferrer">Learning resource</a></>}
              </span>
            </label>
          ))}
        </div>
      ))}
    </div>
  );
}
