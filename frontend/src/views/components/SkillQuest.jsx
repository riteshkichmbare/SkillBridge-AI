import { useGameController } from '../../controllers/useGameController';
import { LIVES, POINTS, SECONDS } from '../../models/gameModel';
import Drawer from './Drawer';
import Icon from './Icon';

const LETTERS = ['A', 'B', 'C', 'D'];

/** Skill Quest: learn a roadmap topic in two rounds, "Match it" and "Quick fire". */
export default function SkillQuest({ roadmapId, item, onClose }) {
  const g = useGameController({ roadmapId, item });
  return (
    <Drawer title={`Skill Quest: ${g.topic}`} onClose={onClose} wide>
      <div className="sq">
        {(g.phase === 'match' || g.phase === 'between' || g.phase === 'quiz') && <Hud g={g} />}
        {g.phase === 'loading' && <Loading topic={g.topic} />}
        {g.phase === 'error' && <p className="err" role="alert"><Icon name="x" size={16} />{g.error}</p>}
        {g.phase === 'match' && <MatchRound g={g} />}
        {g.phase === 'between' && <Between g={g} />}
        {g.phase === 'quiz' && <QuizRound g={g} />}
        {g.phase === 'done' && <Done g={g} onClose={onClose} />}
      </div>
    </Drawer>
  );
}

function Loading({ topic }) {
  return (
    <div className="sq-loading" role="status">
      <span className="sq-spinner" aria-hidden="true" />
      <p>Making a game about <b>{topic}</b>…</p>
      <p className="mute small">Round 1: match key terms with their meanings. Round 2: quick-fire questions with {LIVES} lives.</p>
    </div>
  );
}

function Hud({ g }) {
  const quiz = g.phase === 'quiz';
  return (
    <div className="sq-hud" aria-live="polite">
      <span className="sq-round">{quiz ? 'Round 2 · Quick fire' : 'Round 1 · Match it'}</span>
      <span className="sq-score"><Icon name="spark" size={15} />{g.score} points</span>
      {quiz && (
        <span className="sq-lives" aria-label={`${g.lives} of ${LIVES} lives left`}>
          {Array.from({ length: LIVES }, (_, i) => <span key={i} className={i < g.lives ? 'on' : ''} aria-hidden="true">♥</span>)}
        </span>
      )}
      {quiz && g.streak > 1 && <span className="sq-streak">{g.streak} in a row!</span>}
    </div>
  );
}

function MatchRound({ g }) {
  const { terms, meanings } = g.board;
  const done = id => g.matched.includes(id);
  return (
    <>
      <p className="sq-help">Choose a term, then the meaning that fits it. +{POINTS.match} for a right pair, {POINTS.miss} for a wrong one.</p>
      <p className="sq-progress">{g.matched.length} of {terms.length} matched</p>
      <div className="sq-match">
        <ul className="sq-col" aria-label="Terms">
          {terms.map(t => (
            <li key={t.id}>
              <button
                className={`sq-card term${done(t.id) ? ' ok' : ''}${g.term === t.id ? ' picked' : ''}${g.miss?.term === t.id ? ' bad' : ''}`}
                aria-pressed={g.term === t.id}
                disabled={done(t.id)}
                onClick={() => g.pickTerm(t.id)}
              >
                {done(t.id) && <Icon name="check" size={15} />}{t.text}
              </button>
            </li>
          ))}
        </ul>
        <ul className="sq-col" aria-label="Meanings">
          {meanings.map(m => (
            <li key={m.id}>
              <button
                className={`sq-card meaning${done(m.id) ? ' ok' : ''}${g.miss?.meaning === m.id ? ' bad' : ''}`}
                disabled={done(m.id) || g.term === null}
                onClick={() => g.pickMeaning(m.id)}
              >
                {m.text}
              </button>
            </li>
          ))}
        </ul>
      </div>
    </>
  );
}

function Between({ g }) {
  return (
    <div className="sq-between">
      <span className="sq-badge"><Icon name="check" size={26} /></span>
      <h3>All {g.matched.length} terms matched!</h3>
      <p>{g.misses === 0 ? 'Not a single wrong pair. ' : `${g.misses} wrong ${g.misses === 1 ? 'try' : 'tries'} on the way. `}
        Now use what you learned: {g.total} questions, {SECONDS} seconds each, {LIVES} lives, and a bonus for every right answer in a row.</p>
      <button className="btn" onClick={g.startQuiz}><Icon name="bolt" size={18} />Start quick fire</button>
    </div>
  );
}

function QuizRound({ g }) {
  const q = g.question;
  const answered = g.chosen !== null;
  const gotIt = g.chosen === q.answer;
  const last = g.lives <= 0 || g.at + 1 >= g.total;
  return (
    <>
      <div className="sq-qhead">
        <span>Question {g.at + 1} of {g.total}</span>
        <span className={`sq-clock${g.timeLeft <= 5 && !answered ? ' low' : ''}`} aria-label={`${g.timeLeft} seconds left`}>
          <Icon name="clock" size={15} />{g.timeLeft}s
        </span>
      </div>
      <div className="sq-timebar" aria-hidden="true"><span style={{ width: `${(g.timeLeft / SECONDS) * 100}%` }} /></div>
      <h3 className="sq-q">{q.question}</h3>
      <div className="sq-options">
        {q.options.map((option, i) => {
          const state = !answered ? '' : i === q.answer ? ' ok' : i === g.chosen ? ' bad' : ' dim';
          return (
            <button key={i} className={`sq-option${state}`} disabled={answered} onClick={() => g.answer(i)}>
              <span className="sq-letter" aria-hidden="true">{LETTERS[i]}</span>{option}
            </button>
          );
        })}
      </div>
      {answered && (
        <div className={`sq-explain ${gotIt ? 'ok' : 'bad'}`} role="status">
          <b>{gotIt ? `Right! +${POINTS.answer + POINTS.streak * Math.max(0, g.streak - 1)}` : g.chosen === 'timeout' ? 'Time is up.' : 'Not quite.'}</b>
          <p>{q.explanation}</p>
          <button className="btn" onClick={g.next}>{last ? 'See my score' : 'Next question'}<Icon name="arrow" size={18} /></button>
        </div>
      )}
    </>
  );
}

function Done({ g, onClose }) {
  const { stars, newBest, best } = g.result;
  const out = g.lives <= 0;
  return (
    <div className="sq-done">
      <div className="sq-stars" aria-label={`${stars} of 3 stars`}>
        {[1, 2, 3].map(n => <span key={n} className={n <= stars ? 'on' : ''} aria-hidden="true">★</span>)}
      </div>
      <h3>{out ? 'Out of lives, but you learned something!' : stars === 3 ? `You know ${g.topic}!` : 'Quest complete!'}</h3>
      <p className="sq-final"><b>{g.score}</b> points</p>
      <p className="mute">{g.matched.length} terms matched · {g.right} of {g.total} questions right</p>
      <p className="sq-best">{newBest ? <><Icon name="trophy" size={16} />New best score for {g.topic}!</> : `Your best: ${best} points`}</p>
      <div className="row sq-end">
        <button className="btn" onClick={g.playAgain}><Icon name="retry" size={18} />Play again</button>
        <button className="btn ghost" onClick={onClose}>Back to my roadmap</button>
      </div>
    </div>
  );
}
