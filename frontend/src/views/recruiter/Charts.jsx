/* Small charts for the Recruiter portal. Every number is also written as text, so nothing is shown by colour alone. */
import { VERDICTS } from '../components/ui';

const share = (n, of) => Math.round((n / of) * 100);
const dayName = day => new Date(`${day}T00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });

/** One whole split into parts, as a tall bar. A part's share is printed inside it when it fits; the legend names the parts. */
export function SplitBar({ label, parts }) {
  const total = parts.reduce((sum, p) => sum + p.count, 0);
  if (!total) return null;
  return (
    <figure className="split">
      <div className="split-bar" role="img" aria-label={`${label}: ${parts.map(p => `${p.name} ${p.count}`).join(', ')}`}>
        {parts.filter(p => p.count).map(p => (
          <span key={p.key} className={`split-part ${p.key}`} style={{ flexGrow: p.count }} title={`${p.name}: ${p.count} (${share(p.count, total)}%)`}>
            {share(p.count, total) >= 14 && `${share(p.count, total)}%`}
          </span>
        ))}
      </div>
      <ul className="split-legend">
        {parts.map(p => <li key={p.key}><i className={`dot ${p.key}`} />{p.name} <b>{p.count}</b></li>)}
      </ul>
    </figure>
  );
}

/** Applicants in the three score bands, with the same words and colours as their scores. */
export function ScoreSplit({ bands }) {
  return <SplitBar label="Match scores" parts={bands.map(({ band, count }) => ({ key: band, name: VERDICTS[band], count }))} />;
}

/** Score bands counted from a list of applicants. */
export const bandsOf = people => [['good', 70, 101], ['warn', 40, 70], ['bad', 0, 40]]
  .map(([band, from, to]) => ({ band, count: people.filter(a => a.score >= from && a.score < to).length }));

/** Applications for each of the last 14 days, as columns. Hovering or focusing a column shows its day and number. */
export function DayColumns({ days }) {
  const most = Math.max(...days.map(d => d.count));
  const total = days.reduce((sum, d) => sum + d.count, 0);
  const peak = days.findIndex(d => d.count === most);
  return (
    <figure className="cols">
      <p className="cols-total"><b>{total}</b> {total === 1 ? 'application' : 'applications'} in 14 days</p>
      <ol className="cols-plot">
        {days.map(({ day, count }, i) => {
          const text = `${dayName(day)}: ${count} ${count === 1 ? 'application' : 'applications'}`;
          return (
            <li key={day} tabIndex={0} aria-label={text}>
              <span className="col" style={{ height: most ? `${(count / most) * 100}%` : 0 }}>
                {most > 0 && i === peak && <b className="cols-cap" aria-hidden="true">{count}</b>}
              </span>
              <span className="tip" aria-hidden="true">{text}</span>
            </li>
          );
        })}
      </ol>
      <div className="cols-axis" aria-hidden="true"><span>{dayName(days[0].day)}</span><span>Today</span></div>
    </figure>
  );
}

/** For each skill of a job, how many applicants have it: a name, a bar and a figure per row. */
export function SkillMeters({ skills, people }) {
  return (
    <ul className="bars meters">
      {skills.map(({ name, importance }) => {
        const has = people.filter(a => a.details.some(d => d.skill === name && d.value > 0)).length;
        return (
          <li key={name}>
            <span className="bar-text"><b className="grow">{name}{importance !== 'required' && <span className="mute"> nice to have</span>}</b><span className="job-count">{has} of {people.length}</span></span>
            <span className="bar" aria-hidden="true"><i style={{ width: `${share(has, people.length)}%` }} /></span>
          </li>
        );
      })}
    </ul>
  );
}
