import { useEffect } from 'react';
import { useInterviewController } from '../../controllers/useInterviewController';
import Icon from '../components/Icon';
import { VerifiedSkills } from '../components/SkillBadges';
import TestReport from '../components/TestReport';
import VoiceInterview from '../components/VoiceInterview';
import { Empty, Err, PageHeader, Progress } from '../components/ui';

const LETTERS = ['A', 'B', 'C', 'D'];

/* Interview (S11–S15): a multiple-choice test, with the score at the end. */
export default function InterviewView({ match, go }) {
  const c = useInterviewController({ match });

  if (c.report) {
    return (
      <>
        <PageHeader icon="trophy" title="Your score" sub="Every question with the right answer and why." />
        <TestReport report={c.report} go={go} onRetry={c.retry} />
        <div className="action-bar">
          <button className="btn" onClick={() => go('results')}>See all results</button>
          <button className="btn ghost" onClick={c.close}>Done</button>
        </div>
      </>
    );
  }
  if (c.interview) return <InterviewQuestion c={c} />;

  return (
    <>
      <PageHeader icon="chat" title="Mock interview" sub="Practise with questions written for the job you matched." />
      <div className="card">
        {match?.match_id ? (
          <div className="iv-start">
            <span className="iv-badge"><Icon name="chat" size={30} /></span>
            <p className="iv-for">Test for</p>
            <h2 className="iv-title">{match.title}</h2>
            <p>A test of multiple-choice questions about this job, with a focus on your weak and missing skills.</p>
            <ul className="facts">
              <li><Icon name="chat" size={18} />10 questions</li>
              <li><Icon name="check" size={18} />4 options each</li>
              <li><Icon name="clock" size={18} />About 10 minutes</li>
            </ul>
            <p className="mute">Each question has 4 options. You see your score after the last question.</p>
            <button className="btn big" disabled={c.busy} onClick={c.start}>Start test<Icon name="arrow" size={18} /></button>
            {c.busy && <p className="mute small">Writing your questions…</p>}
          </div>
        ) : (
          <Empty icon="target" title="No job chosen yet">
            <p>Run a job match first so the questions fit a real job.</p>
            <button className="btn" onClick={() => go('openings')}>Go to Jobs</button>
          </Empty>
        )}
        <Err m={c.err} />
        <Progress on={c.busy} />
      </div>
      <section className="card iv-verify" aria-labelledby="iv-verify-title">
        <h2 className="card-title" id="iv-verify-title"><Icon name="badge" />Verify one skill</h2>
        <p className="lede-small">A short test on a single skill. Pass it and the skill gets a badge on your profile.</p>
        <VerifiedSkills compact onStarted={c.begin} headingLevel={3} />
      </section>
      <VoiceInterview match={match} />
    </>
  );
}

function InterviewQuestion({ c }) {
  const { question } = c;

  // Keys A–D (or 1–4) pick an option; Enter goes on.
  useEffect(() => {
    const onKey = e => {
      if (e.target.closest?.('input[type=text],textarea') || e.ctrlKey || e.metaKey || e.altKey) return;
      const key = e.key.toLowerCase();
      const i = 'abcd'.indexOf(key) >= 0 ? 'abcd'.indexOf(key) : '1234'.indexOf(key);
      if (i >= 0 && key.length === 1 && !c.busy) c.setChoice(i);
      if (key === 'enter' && c.choice !== null && !c.busy && e.target.tagName !== 'BUTTON') c.next();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  return (
    <>
      <div className="iv-head">
        <h1>Question {c.idx + 1} of {c.total}</h1>
        {c.interview.skill
          ? <span className="tag tag-badge"><Icon name="badge" size={14} />{c.interview.skill} skill test · {c.interview.pass_mark}% to pass</span>
          : <span className="tag">{question.skill}</span>}
        {c.left !== null && (
          <span className={`tag iv-clock ${c.left <= 60 ? 'bad' : ''}`} role="timer" aria-label={`${Math.ceil(c.left / 60)} minutes left`}>
            <Icon name="clock" size={14} />{Math.floor(c.left / 60)}:{String(c.left % 60).padStart(2, '0')} left
          </span>
        )}
      </div>
      <div className="dots" aria-hidden="true">
        {Array.from({ length: c.total }, (_, i) => <i key={i} className={i < c.idx ? 'done' : i === c.idx ? 'now' : ''} />)}
      </div>
      <div className="card question" key={question.id}>
        <fieldset className="options">
          <legend><h2>{question.text}</h2></legend>
          {question.options.map((option, i) => (
            <label className="option" key={i}>
              <input type="radio" name={`q${question.id}`} checked={c.choice === i} disabled={c.busy} onChange={() => c.setChoice(i)} />
              <span className="letter">{LETTERS[i]}<span className="sr-only">.</span></span>
              {' '}{option}
            </label>
          ))}
        </fieldset>
        <div className="row q-nav">
          <button className="btn ghost" disabled={c.busy || c.idx === 0} onClick={c.back}><Icon name="back" size={18} />Previous</button>
          <span className="grow mute small kbd-hint">Tip: press <kbd>A</kbd>–<kbd>D</kbd>, then <kbd>Enter</kbd></span>
          <button className="btn" disabled={c.busy || c.choice === null} onClick={c.next}>{c.isLast ? 'Finish test' : 'Next'}<Icon name={c.isLast ? 'check' : 'arrow'} size={18} /></button>
        </div>
        <Err m={c.err} />
        <Progress on={c.busy} />
      </div>
    </>
  );
}
