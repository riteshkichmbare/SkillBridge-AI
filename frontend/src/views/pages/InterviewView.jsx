import { useInterviewController } from '../../controllers/useInterviewController';
import { Err, Progress, ProgressBar } from '../components/ui';

/* Interview (S11–S15) */
export default function InterviewView({ match, go }) {
  const c = useInterviewController({ match });

  if (c.report) return <InterviewReport c={c} go={go} />;
  if (c.interview) return <InterviewQuestion c={c} />;

  return (
    <>
      <h1>Mock interview</h1>
      <div className="card">
        {match?.match_id ? (
          <>
            <p>Questions are based on <b>{match.title}</b>, with a focus on your weak and missing skills.</p>
            <button className="btn" disabled={c.busy} onClick={c.start}>Start interview</button>
          </>
        ) : (
          <>
            <p>Run a job match first so the questions fit a real job.</p>
            <button className="btn" onClick={() => go('match')}>Go to job match</button>
          </>
        )}
        <Err m={c.err} />
        <Progress on={c.busy} />
      </div>
    </>
  );
}

function InterviewQuestion({ c }) {
  const { feedback } = c;
  return (
    <>
      <h1>Question {c.idx + 1} of {c.total}</h1>
      <ProgressBar percent={(c.idx / c.total) * 100} />
      <div className="card">
        <h2>{c.question.text}</h2>
        <textarea rows={8} aria-label="Your answer" value={c.text} disabled={!!feedback} onChange={e => c.changeAnswer(e.target.value)} />
        {feedback ? (
          <div style={{ marginTop: '.8rem' }}>
            {feedback.notAnswered ? (
              <p className="note">Not answered.</p>
            ) : (
              <>
                <p>Correctness {feedback.correctness}/5 · Depth {feedback.depth}/5 · Clarity {feedback.clarity}/5</p>
                <p className="mute">{feedback.reason}</p>
              </>
            )}
            <button className="btn" onClick={c.next}>{c.isLast ? 'Finish and see report' : 'Next question'}</button>
          </div>
        ) : (
          <div className="row" style={{ marginTop: '.8rem' }}>
            <button className="btn" disabled={c.busy} onClick={c.submit}>Submit answer</button>
          </div>
        )}
        <Err m={c.err} />
        <Progress on={c.busy} />
      </div>
    </>
  );
}

function InterviewReport({ c, go }) {
  const { report, picked, added } = c;
  return (
    <>
      <h1>Interview report</h1>
      <div className="card">
        <div className="score">{report.average}<span className="mute" style={{ fontSize: '1.2rem' }}> / 5</span></div>
        <p>Strengths: {report.strengths.join(', ') || 'none yet'}</p>
        <p>Weak topics: {report.weak.join(', ') || 'none'}</p>
      </div>
      {report.items.map((item, i) => (
        <div className="card" key={i}>
          <h2>{item.question}</h2>
          <p><b>Score:</b> {item.notAnswered ? 'Not answered' : `${item.avg} / 5`} — {item.reason}</p>
          <p><b>Better answer:</b> {item.sample}</p>
        </div>
      ))}
      {!!report.weak.length && (
        <div className="card">
          <h2>Add weak topics to your roadmap</h2>
          {report.weak.map(topic => (
            <label className="inline" key={topic}>
              <input type="checkbox" checked={picked.includes(topic)} onChange={e => c.togglePick(topic, e.target.checked)} />
              {topic}
            </label>
          ))}
          <div className="row" style={{ marginTop: '.6rem' }}>
            <button className="btn" disabled={added || !picked.length} onClick={c.addToRoadmap}>{added ? 'Added' : 'Add to roadmap'}</button>
            {added && <button className="btn ghost" onClick={() => go('roadmap')}>View roadmap</button>}
          </div>
        </div>
      )}
      <button className="btn ghost" onClick={c.close}>Done</button>
    </>
  );
}
