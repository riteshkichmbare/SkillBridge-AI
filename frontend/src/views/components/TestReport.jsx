import { useTestReportController } from '../../controllers/useTestReportController';
import { Err, Progress } from './ui';

const LETTERS = ['A', 'B', 'C', 'D'];

function optionNote(item, i) {
  if (i === item.correct) return item.chosen === i ? 'Your answer, correct' : 'Correct answer';
  return item.chosen === i ? 'Your answer, wrong' : '';
}

/* The score and every question of a finished test (S14, S15). */
export default function TestReport({ report, go }) {
  const c = useTestReportController(report);
  return (
    <>
      <div className="card">
        <p className="mute">{report.title} · {report.date}</p>
        <div className="score">{report.percent}%</div>
        <p><b>{report.correct} of {report.total}</b> answers correct</p>
        <p>Strengths: {report.strengths.join(', ') || 'none yet'}</p>
        <p>Weak topics: {report.weak.join(', ') || 'none'}</p>
      </div>
      {report.items.map((item, n) => (
        <div className="card" key={n}>
          <p className="mute">Question {n + 1} · {item.skill}</p>
          <h2>{item.question}</h2>
          <ol className="answers">
            {item.options.map((option, i) => {
              const note = optionNote(item, i);
              return (
                <li key={i} className={i === item.correct ? 'right' : item.chosen === i ? 'wrong' : ''}>
                  <b>{LETTERS[i]}.</b> {option}
                  {note && <span className="note-tag">{i === item.correct ? '✓' : '✗'} {note}</span>}
                </li>
              );
            })}
          </ol>
          {item.chosen === null && <p className="note">Not answered.</p>}
          <p><b>Why:</b> {item.explanation}</p>
        </div>
      ))}
      {!!report.weak.length && (
        <div className="card">
          <h2>Add weak topics to your roadmap</h2>
          {report.weak.map(topic => (
            <label className="inline" key={topic}>
              <input type="checkbox" checked={c.picked.includes(topic)} onChange={e => c.togglePick(topic, e.target.checked)} />
              {topic}
            </label>
          ))}
          <div className="row" style={{ marginTop: '.6rem' }}>
            <button className="btn" disabled={c.busy || c.added || !c.picked.length} onClick={c.addToRoadmap}>{c.added ? 'Added' : 'Add to roadmap'}</button>
            {c.added && <button className="btn ghost" onClick={() => go('roadmap')}>View roadmap</button>}
          </div>
          <Err m={c.err} />
          <Progress on={c.busy} />
        </div>
      )}
    </>
  );
}
