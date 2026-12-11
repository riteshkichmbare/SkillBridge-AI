import { useTestReportController } from '../../controllers/useTestReportController';
import Icon from './Icon';
import PrintButton from './PrintButton';
import { BadgeResult } from './SkillBadges';
import { CountUp, Err, Meter, Progress, tone, VERDICTS } from './ui';

const LETTERS = ['A', 'B', 'C', 'D'];

function optionNote(item, i) {
  if (i === item.correct) return item.chosen === i ? 'Your answer, correct' : 'Correct answer';
  return item.chosen === i ? 'Your answer, wrong' : '';
}

// Right answers per skill, in the order the skills first appear.
function bySkill(items) {
  const skills = [...new Set(items.map(i => i.skill))];
  return skills.map(skill => {
    const mine = items.filter(i => i.skill === skill);
    return { skill, right: mine.filter(i => i.chosen === i.correct).length, total: mine.length };
  });
}

/* The score and every question of a finished test (S14, S15). */
export default function TestReport({ report, go, onRetry }) {
  const c = useTestReportController(report, { onRetry, go });
  const t = tone(report.percent);
  // A failed skill test is taken again whole; a job test practises its weak skills only.
  const canRetry = report.skill ? !report.passed : !!report.weak.length;
  return (
    <>
      {report.skill && <BadgeResult report={report} go={go} />}
      <div className="card score-hero">
        <div className="score-main">
          <p className="mute">{report.title} · {report.date}</p>
          <div className="score"><CountUp value={report.percent} suffix="%" /></div>
          {report.skill
            ? <span className={`verdict ${report.passed ? 'good' : 'warn'}`}><Icon name={report.passed ? 'badge' : 'spark'} size={16} />{report.passed ? 'Passed' : `Below ${report.pass_mark}%`}</span>
            : <span className={`verdict ${t}`}><Icon name={t === 'good' ? 'trophy' : t === 'warn' ? 'spark' : 'book'} size={16} />{VERDICTS[t]}</span>}
        </div>
        <div className="score-side">
          <p className="score-line"><b>{report.correct} of {report.total}</b> answers correct</p>
          <ul className="meter-list">
            {bySkill(report.items).map(s => (
              <li key={s.skill}>
                <span className="ml-name">{s.skill}</span>
                <Meter percent={Math.round((s.right / s.total) * 100)} label={`${s.skill}: ${s.right} of ${s.total} right`} />
                <span className="num">{s.right}/{s.total}</span>
              </li>
            ))}
          </ul>
          {!report.skill && (
            <>
              <p className="chips-line"><span className="mute">Strengths:</span> {report.strengths.join(', ') || 'none yet'}</p>
              <p className="chips-line"><span className="mute">Weak topics:</span> {report.weak.join(', ') || 'none'}</p>
            </>
          )}
          <div className="row report-actions no-print">
            {canRetry && (
              <button className="btn" disabled={c.busy} onClick={c.retry}><Icon name="retry" size={18} />{report.skill ? 'Take the test again' : 'Practise these again'}</button>
            )}
            <PrintButton name={`Test result, ${report.title}, ${report.date}`} />
          </div>
          {canRetry && <p className="mute small no-print">A new 10-question test on {report.skill || report.weak.join(', ')}{report.skill ? '' : ' only'}.</p>}
          {c.busy && <p className="mute small no-print">Writing your questions…</p>}
          <Err m={c.err} />
        </div>
      </div>
      {report.items.map((item, n) => {
        const right = item.chosen === item.correct;
        return (
          <div className={`card q-review ${item.chosen === null ? '' : right ? 'is-right' : 'is-wrong'}`} key={n}>
            <div className="q-review-head">
              <span className={`q-mark ${right ? 'good' : 'bad'}`} aria-hidden="true"><Icon name={right ? 'check' : 'x'} size={16} /></span>
              <p className="mute">Question {n + 1} · {item.skill}</p>
            </div>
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
            <p className="why"><b>Why:</b> {item.explanation}</p>
          </div>
        );
      })}
      {!!report.weak.length && (
        <div className="card no-print">
          <h2 className="card-title"><Icon name="map" />Add weak topics to your roadmap</h2>
          <div className="check-grid">
            {report.weak.map(topic => (
              <label className="inline check-pill" key={topic}>
                <input type="checkbox" checked={c.picked.includes(topic)} onChange={e => c.togglePick(topic, e.target.checked)} />
                {topic}
              </label>
            ))}
          </div>
          <div className="row" style={{ marginTop: '.8rem' }}>
            <button className="btn" disabled={c.busy || c.added || !c.picked.length} onClick={c.addToRoadmap}>{c.added ? 'Added' : 'Add to roadmap'}</button>
            {c.added && <button className="btn ghost" onClick={() => go('roadmap')}>View roadmap</button>}
          </div>
          <Progress on={c.busy} />
        </div>
      )}
    </>
  );
}
