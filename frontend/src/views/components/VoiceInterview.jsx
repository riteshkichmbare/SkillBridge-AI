import { useVoiceController } from '../../controllers/useVoiceController';
import { voiceModel } from '../../models/voiceModel';
import Icon from './Icon';
import { Err, Field, Progress } from './ui';
import './voice.css';

/* The voice mock interview: the AI asks out loud, you answer by speaking or typing, and each answer gets a score. */
export default function VoiceInterview({ match }) {
  const c = useVoiceController({ match });
  const { interview } = c;

  return (
    <section className="card voice" aria-labelledby="voice-title">
      <h2 className="card-title" id="voice-title"><Icon name="mic" />Voice interview</h2>
      {!interview ? <Start c={c} match={match} />
        : c.index >= interview.questions.length ? <Summary c={c} />
          : <Question c={c} />}
      <Err m={c.err} />
      <Progress on={c.busy} />
    </section>
  );
}

function Start({ c, match }) {
  return (
    <>
      <p className="lede-small">Five open questions, asked out loud. Answer by speaking, like in a real interview, or by typing. Each answer gets a score out of 10, a tip and a stronger sample answer.</p>
      {!c.canListen && <p className="mute small">Your browser cannot listen to speech, so type your answers. Chrome and Edge can listen.</p>}
      <div className="voice-start">
        {match?.match_id && (
          <button className="btn" disabled={c.busy} onClick={() => c.start(true)}>
            <Icon name="target" size={18} />For my match: {match.title}
          </button>
        )}
        <form className="voice-role" onSubmit={e => { e.preventDefault(); c.start(false); }}>
          <Field label={match?.match_id ? 'Or for a job role' : 'Job role'} placeholder="Frontend developer" maxLength={100} required minLength={2} value={c.role} onChange={e => c.setRole(e.target.value)} />
          <button className={`btn ${match?.match_id ? 'ghost' : ''}`} disabled={c.busy}>Start</button>
        </form>
      </div>
      {c.busy && <p className="mute small">Writing your questions…</p>}
    </>
  );
}

function Question({ c }) {
  const { interview, question, index, result } = c;
  const last = index + 1 >= interview.questions.length;
  return (
    <>
      <div className="voice-head">
        <span className="mute small">Question {index + 1} of {interview.questions.length} · {interview.title}</span>
        <span className="tag">{question.skill}</span>
      </div>
      <div className="voice-dots" aria-hidden="true">
        {interview.questions.map((_, i) => <i key={i} className={i < interview.answers.length ? 'done' : i === index ? 'now' : ''} />)}
      </div>
      <p className="voice-q">{question.text}</p>
      {c.canSpeak && (
        <button type="button" className="btn ghost small-btn" onClick={() => c.read()} aria-pressed={c.speaking}>
          <Icon name="volume" size={16} />{c.speaking ? 'Reading…' : 'Read it aloud'}
        </button>
      )}

      {!result ? (
        <form className="voice-answer" onSubmit={e => { e.preventDefault(); c.submit(); }}>
          <label htmlFor="voice-text">Your answer</label>
          <textarea id="voice-text" rows={5} maxLength={3000} placeholder={c.listening ? 'Listening… speak now' : c.canListen ? 'Press Speak and answer out loud, or type here' : 'Type your answer'} value={c.text} onChange={e => c.setText(e.target.value)} />
          {c.micErr && <p className="field-err" role="alert">{c.micErr}</p>}
          <div className="row">
            {c.canListen && (
              <button type="button" className={`btn ghost voice-mic ${c.listening ? 'on' : ''}`} disabled={c.busy} onClick={c.listen} aria-pressed={c.listening}>
                <Icon name={c.listening ? 'stop' : 'mic'} size={18} />{c.listening ? 'Stop' : 'Speak'}
              </button>
            )}
            <button className="btn" disabled={c.busy || c.text.trim().length < 2}>{c.busy ? 'Scoring…' : 'Submit answer'}</button>
          </div>
          <p className="mute small">You can answer each question once.</p>
        </form>
      ) : (
        <div className="voice-result" aria-live="polite">
          <p className={`voice-score ${voiceModel.tone(result.score)}`}><b>{result.score}</b>/10</p>
          <div>
            <p><b>Feedback:</b> {result.feedback}</p>
            <details>
              <summary>A stronger answer</summary>
              <p className="keep-lines">{result.better}</p>
            </details>
            <details>
              <summary>What you said</summary>
              <p className="keep-lines mute">{result.answer}</p>
            </details>
          </div>
          <button className="btn" onClick={c.next}>{last ? 'See your score' : 'Next question'}<Icon name="arrow" size={18} /></button>
        </div>
      )}
    </>
  );
}

function Summary({ c }) {
  const { interview } = c;
  return (
    <div aria-live="polite">
      <div className="voice-total">
        <p className={`voice-score big ${voiceModel.tone(interview.score / 10)}`}><b>{interview.score}</b>%</p>
        <p>Your voice interview score for <b>{interview.title}</b>.</p>
      </div>
      <ol className="voice-list">
        {interview.questions.map((q, i) => (
          <li key={i}>
            <span>{q.text}</span>
            <b className={voiceModel.tone(interview.answers[i]?.score ?? 0)}>{interview.answers[i]?.score ?? 0}/10</b>
          </li>
        ))}
      </ol>
      <button className="btn" onClick={c.reset}>Practise again</button>
    </div>
  );
}
