import Icon from './Icon';
import ScoreRing from './ScoreRing';
import './progress-cards.css';

const dayName = date => new Date(`${date}T12:00:00`).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });

/** How many days in a row the user practised, and the last four weeks as dots. */
export function StreakCard({ streak }) {
  const { current, best, days } = streak;
  return (
    <section className="card streak-card" aria-labelledby="streak-title">
      <h2 className="card-title" id="streak-title"><Icon name="flame" />Practice streak</h2>
      <div className="streak-top">
        <span className={`streak-flame ${current ? 'on' : ''}`} aria-hidden="true"><Icon name="flame" size={30} /></span>
        <p><b className="streak-num">{current}</b> {current === 1 ? 'day' : 'days'} in a row<span className="mute small">Best: {best} {best === 1 ? 'day' : 'days'}</span></p>
      </div>
      <ol className="streak-days" aria-label="The last 4 weeks">
        {days.map(d => <li key={d.date} className={d.practised ? 'on' : ''} title={dayName(d.date)}><span className="sr-only">{dayName(d.date)}: {d.practised ? 'practised' : 'no practice'}</span></li>)}
      </ol>
      <p className="mute small">{current ? 'Practise today to keep it going.' : 'Take a test, tick a roadmap task or run a match to start a streak.'}</p>
    </section>
  );
}

/** One score for how ready the user is for jobs, from four parts, each with what to do next. */
export function ReadinessCard({ readiness, go }) {
  const pages = { resume: 'resumes', skills: 'openings', practice: 'interview', roadmap: 'roadmap' };
  return (
    <section className="card readiness-card" aria-labelledby="readiness-title">
      <h2 className="card-title" id="readiness-title"><Icon name="target" />Job readiness</h2>
      <div className="readiness-body">
        <ScoreRing percent={readiness.score} label={`Job readiness ${readiness.score} out of 100`} size={128} stroke={11} />
        <ul className="readiness-parts">
          {readiness.parts.map(p => (
            <li key={p.key}>
              <div className="readiness-row"><b>{p.label}</b><span>{p.got}/{p.max}</span></div>
              <div className="readiness-bar" aria-hidden="true"><i style={{ width: `${(p.got / p.max) * 100}%` }} /></div>
              {p.got < p.max && <button className="link small" onClick={() => go(pages[p.key])}>{p.tip}</button>}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
