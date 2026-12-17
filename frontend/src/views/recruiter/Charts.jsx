/* Small charts for the Recruiter portal. Every number is also written as text, so nothing is shown by colour alone. */
import { VERDICTS } from '../components/ui';

/** n as a whole percent of `of`; 0 when there is nothing to share. */
export const share = (n, of) => (of ? Math.round((n / of) * 100) : 0);
const dayName = day => new Date(`${day}T00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });

const R = 42;
const ROUND = 2 * Math.PI * R;

/** A ring that fills up to a percent, like a score. What it means is written in the middle and under it. */
export function Gauge({ percent, tone = '', size = '', children }) {
  return (
    <span className={`gauge ${tone} ${size}`}>
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <circle className="gauge-track" cx="50" cy="50" r={R} />
        {percent > 0 && <circle className="gauge-fill" cx="50" cy="50" r={R} style={{ strokeDasharray: ROUND, strokeDashoffset: ROUND * (1 - Math.min(100, percent) / 100) }} />}
      </svg>
      <span className="gauge-mid">{children}</span>
    </span>
  );
}

/** One ring split into coloured parts, one for each group, with what it counts written in the middle. Parts at zero draw nothing. */
export function SegmentRing({ parts, children }) {
  const total = parts.reduce((sum, p) => sum + p.count, 0);
  const gap = parts.filter(p => p.count).length > 1 ? 2 : 0;
  let start = 0;
  return (
    <span className="gauge seg-ring">
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <circle className="gauge-track" cx="50" cy="50" r={R} />
        {total > 0 && parts.map(({ key, count }) => {
          if (!count) return null;
          const length = (ROUND * count) / total;
          const arc = <circle key={key} className={`seg ${key}`} cx="50" cy="50" r={R} strokeDasharray={`${Math.max(0.5, length - gap)} ${ROUND}`} strokeDashoffset={-start} />;
          start += length;
          return arc;
        })}
      </svg>
      <span className="gauge-mid">{children}</span>
    </span>
  );
}

/** Applicants in the three score bands as rings, with the same words and colours as their scores. */
export function ScoreSplit({ bands }) {
  const total = bands.reduce((sum, b) => sum + b.count, 0);
  if (!total) return null;
  return (
    <ul className="gauges" role="img" aria-label={`Match scores: ${bands.map(b => `${VERDICTS[b.band]} ${b.count}`).join(', ')}`}>
      {bands.map(({ band, count }) => (
        <li key={band}>
          <Gauge percent={share(count, total)} tone={band}><b>{share(count, total)}%</b></Gauge>
          <span className="gauge-name">{VERDICTS[band]}</span>
          <small>{count} {count === 1 ? 'applicant' : 'applicants'}</small>
        </li>
      ))}
    </ul>
  );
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
