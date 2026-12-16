import { hiringModel } from '../../models/hiringModel';
import Icon from '../components/Icon';

// With fewer applicants, percentages say little.
const FEW = 5;

/** Where applicants get to, which jobs bring them, and the skills they lack. */
export default function HiringCharts({ charts: { reached, jobs, gaps }, go }) {
  const all = reached[0].count;
  if (!all) return null;

  return (
    <section className="card numbers" aria-labelledby="numbers-title">
      <h2 className="card-title" id="numbers-title"><Icon name="chart" />Hiring in numbers</h2>
      <p className="mute small">How many applicants reached each stage, also if they were rejected later.</p>
      <ol className="steps-row">
        {reached.map(({ stage, count }) => (
          <li key={stage} className={count ? 'on' : ''}>
            <b>{count}</b>
            <span>{hiringModel.stage(stage)}</span>
            {all >= FEW && <small>{Math.round((count / all) * 100)}%</small>}
          </li>
        ))}
      </ol>
      <div className="numbers-more">
        <section>
          <h3>Applicants for each job</h3>
          <ul className="people">
            {jobs.map(job => (
              <li key={job.id}>
                <button onClick={() => go('postings', job.id)}>
                  <span className="grow">{job.title}</span>
                  <span className="job-count"><b>{job.applicants}</b> {job.applicants === 1 ? 'applicant' : 'applicants'}</span>
                  <Icon name="arrow" size={16} />
                </button>
              </li>
            ))}
          </ul>
        </section>
        <section>
          <h3>Skills applicants lack most</h3>
          {gaps.length ? (
            <>
              <ul className="lacking">
                {gaps.map(({ skill, missing, asked }) => <li key={skill}><b>{skill}</b> <span>{missing} of {asked}</span></li>)}
              </ul>
              <p className="mute small">If nearly everyone lacks a skill, think about making it “nice to have”.</p>
            </>
          ) : <p className="mute">No gaps: every applicant has the skills you asked for.</p>}
        </section>
      </div>
    </section>
  );
}
