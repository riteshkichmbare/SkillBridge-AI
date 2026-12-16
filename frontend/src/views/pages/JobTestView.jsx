import { useJobTestController } from '../../controllers/useJobTestController';
import { jobTestModel } from '../../models/jobTestModel';
import Icon from '../components/Icon';
import ScoreRing from '../components/ScoreRing';
import { Err, PageHeader, Progress } from '../components/ui';

const LETTERS = ['A', 'B', 'C', 'D'];

/* The skill test of a job the user applied to */
export default function JobTestView({ id, go }) {
  const c = useJobTestController(id);
  const { test } = c;
  const back = <button className="link back-link" onClick={() => go('applications')}>← My applications</button>;

  if (c.running) return <Question c={c} />;
  return (
    <>
      {back}
      <PageHeader icon="chat" title="Skill test" sub={test ? `For ${test.title}` : ''} />
      {test && (
        <div className="card">
          {test.result ? (
            <div className="iv-start">
              <ScoreRing percent={test.result.percent} label="Skill test" />
              <h2 className="iv-title">{test.result.correct} of {test.result.total} right</h2>
              <p>The company sees this result with your application. The right answers stay secret, so the test is fair for everyone.</p>
              <button className="btn big" onClick={() => go('applications')}>Back to my applications</button>
            </div>
          ) : (
            <div className="iv-start">
              <span className="iv-badge"><Icon name="chat" size={30} /></span>
              <h2 className="iv-title">{test.started ? 'Your test is running' : 'Show what you know'}</h2>
              <p>Questions about the skills this job needs most. The company sees your result.</p>
              <ul className="facts">
                <li><Icon name="chat" size={18} />10 questions</li>
                <li><Icon name="clock" size={18} />{test.minutes} minutes</li>
                <li><Icon name="check" size={18} />One try</li>
              </ul>
              <ul className="rules">
                <li>The clock keeps running if you close or refresh the page.</li>
                <li>Stay on this page. The company sees how often you left it.</li>
                <li>Your answers save by themselves. When the time is over, the test ends with the answers you gave.</li>
              </ul>
              <button className="btn big" disabled={c.busy} onClick={c.start}>{test.started ? 'Go on with the test' : 'Start the test'}<Icon name="arrow" size={18} /></button>
              {c.busy && <p className="mute small">Writing your questions…</p>}
            </div>
          )}
        </div>
      )}
      <Err m={c.err} />
      <Progress on={c.busy} />
    </>
  );
}

function Question({ c }) {
  const { test: { questions }, at, setAt, chosen, left, open } = c;
  const question = questions[at];
  const last = at === questions.length - 1;
  const finish = () => (!open || window.confirm(`${open} ${open === 1 ? 'question has' : 'questions have'} no answer. Finish anyway?`)) && c.finish();

  return (
    <>
      <div className="iv-head">
        <h1>Question {at + 1} of {questions.length}</h1>
        <span className={`timer${left <= 60 ? ' low' : ''}`} role="timer" aria-label={`Time left: ${jobTestModel.clock(left)}`}><Icon name="clock" size={18} />{jobTestModel.clock(left)}</span>
      </div>
      <p className="sr-only" role="status">{left <= 60 ? 'Less than one minute left.' : ''}</p>
      <nav className="q-jump" aria-label="Questions">
        {questions.map((_, i) => (
          <button key={i} className={chosen[i] === null ? '' : 'done'} aria-current={i === at ? 'step' : undefined} aria-label={`Question ${i + 1}, ${chosen[i] === null ? 'no answer yet' : 'answered'}`} onClick={() => setAt(i)}>{i + 1}</button>
        ))}
      </nav>
      <div className="card question" key={at}>
        <fieldset className="options">
          <legend><span className="tag">{question.skill}</span><h2>{question.text}</h2></legend>
          {question.options.map((option, i) => (
            <label className="option" key={i}>
              <input type="radio" name={`q${at}`} checked={chosen[at] === i} disabled={c.busy} onChange={() => c.choose(i)} />
              <span className="letter">{LETTERS[i]}<span className="sr-only">.</span></span>
              {' '}{option}
            </label>
          ))}
        </fieldset>
        <div className="row q-nav">
          <button className="btn ghost" disabled={!at} onClick={() => setAt(at - 1)}><Icon name="back" size={18} />Previous</button>
          <span className="grow mute small">{c.leaves > 0 && `You left this page ${c.leaves === 1 ? 'once' : `${c.leaves} times`}.`}</span>
          {!last && <button className="btn" onClick={() => setAt(at + 1)}>Next<Icon name="arrow" size={18} /></button>}
          {(last || !open) && <button className="btn" disabled={c.busy} onClick={finish}>Finish the test<Icon name="check" size={18} /></button>}
        </div>
        <Err m={c.err} />
        <Progress on={c.busy} />
      </div>
    </>
  );
}
