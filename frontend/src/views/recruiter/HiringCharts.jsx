import { hiringModel } from '../../models/hiringModel';
import Icon from '../components/Icon';
import { DayColumns, ScoreSplit } from './Charts';

// With fewer applicants, percentages say little.
const FEW = 5;
const width = (n, of) => `${of ? Math.max(n ? 2 : 0, (n / of) * 100) : 0}%`;

/** How many applicants reached each stage, also if they were rejected later. Each bar is as long as its share of all applicants. */
export function Pipeline({ reached }) {
  const all = reached[0].count;
  return (
    <section className="pipeline" aria-labelledby="pipe-title">
      <h2 id="pipe-title">Where applicants got to</h2>
      <ol>
        {reached.map(({ stage, count }) => (
          <li key={stage} className={stage}>
            <span className="pipe-label"><b>{count}</b><span>{hiringModel.stage(stage)}</span>{all >= FEW && <small>{Math.round((count / all) * 100)}%</small>}</span>
            <span className="pipe-bar" aria-hidden="true"><i style={{ width: width(count, all) }} /></span>
          </li>
        ))}
      </ol>
      {!all && <p className="pipe-none">Nobody has applied yet. Your applicants show up here.</p>}
    </section>
  );
}

/** Which jobs bring applicants, and the skills they lack. The numbers are always written next to the bars. */
export default function HiringCharts({ charts: { reached, jobs, gaps, days, scores }, go }) {
  if (!reached[0].count) return null;
  const most = Math.max(...jobs.map(j => j.applicants));

  return (
    <section className="desk-grid numbers" aria-labelledby="numbers-title">
      <h2 className="sr-only" id="numbers-title">Hiring in numbers</h2>
      <section className="card">
        <h3 className="card-title"><Icon name="trend" />Applications in the last 14 days</h3>
        <DayColumns days={days} />
      </section>
      <section className="card">
        <h3 className="card-title"><Icon name="chart" />Match scores</h3>
        <p className="mute small">How well the skills of everyone who applied fit their job.</p>
        <ScoreSplit bands={scores} />
      </section>
      <section className="card">
        <h3 className="card-title"><Icon name="briefcase" />Applicants for each job</h3>
        <ul className="bars">
          {jobs.map(job => (
            <li key={job.id}>
              <button onClick={() => go('postings', job.id)}>
                <span className="bar-text"><span className="grow">{job.title}</span><span className="job-count"><b>{job.applicants}</b> {job.applicants === 1 ? 'applicant' : 'applicants'}</span></span>
                <span className="bar" aria-hidden="true"><i style={{ width: width(job.applicants, most) }} /></span>
              </button>
            </li>
          ))}
        </ul>
      </section>
      <section className="card">
        <h3 className="card-title"><Icon name="target" />Skills applicants lack most</h3>
        {gaps.length ? (
          <>
            <ul className="bars lack-bars">
              {gaps.map(({ skill, missing, asked }) => (
                <li key={skill}>
                  <span className="bar-text"><b className="grow">{skill}</b> <span className="job-count">{missing} of {asked}</span></span>
                  <span className="bar" aria-hidden="true"><i style={{ width: width(missing, asked) }} /></span>
                </li>
              ))}
            </ul>
            <p className="mute small">“3 of 4” means 3 of the 4 people who applied to a job asking for it don't have it. If nearly everyone lacks a skill, think about making it “nice to have”.</p>
          </>
        ) : <p className="mute">No gaps: every applicant has the skills you asked for.</p>}
      </section>
    </section>
  );
}
