import { useInterviewController } from '../../controllers/useInterviewController';
import TestReport from '../components/TestReport';
import { Err, Progress, ProgressBar } from '../components/ui';

const LETTERS = ['A', 'B', 'C', 'D'];

/* Interview (S11–S15): a multiple-choice test, with the score at the end. */
export default function InterviewView({ match, go }) {
  const c = useInterviewController({ match });

  if (c.report) {
    return (
      <>
        <h1>Your score</h1>
        <TestReport report={c.report} go={go} />
        <div className="row">
          <button className="btn" onClick={() => go('results')}>See all results</button>
          <button className="btn ghost" onClick={c.close}>Done</button>
        </div>
      </>
    );
  }
  if (c.interview) return <InterviewQuestion c={c} />;

  return (
    <>
      <h1>Mock interview</h1>
      <div className="card">
        {match?.match_id ? (
          <>
            <p>A test of multiple-choice questions about <b>{match.title}</b>, with a focus on your weak and missing skills.</p>
            <p className="mute">Each question has 4 options. You see your score after the last question.</p>
            <button className="btn" disabled={c.busy} onClick={c.start}>Start test</button>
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
  const { question } = c;
  return (
    <>
      <h1>Question {c.idx + 1} of {c.total}</h1>
      <ProgressBar percent={(c.idx / c.total) * 100} />
      <div className="card">
        <p className="mute">{question.skill}</p>
        <fieldset className="options">
          <legend><h2>{question.text}</h2></legend>
          {question.options.map((option, i) => (
            <label className="option" key={i}>
              <input type="radio" name={`q${question.id}`} checked={c.choice === i} disabled={c.busy} onChange={() => c.setChoice(i)} />
              <span><b>{LETTERS[i]}.</b> {option}</span>
            </label>
          ))}
        </fieldset>
        <div className="row" style={{ marginTop: '.8rem' }}>
          <button className="btn ghost" disabled={c.busy || c.idx === 0} onClick={c.back}>Previous</button>
          <button className="btn" disabled={c.busy || c.choice === null} onClick={c.next}>{c.isLast ? 'Finish test' : 'Next'}</button>
        </div>
        <Err m={c.err} />
        <Progress on={c.busy} />
      </div>
    </>
  );
}
