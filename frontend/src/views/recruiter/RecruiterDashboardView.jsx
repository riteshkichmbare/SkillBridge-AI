import { useLoad } from '../../controllers/useLoad';
import { hiringModel } from '../../models/hiringModel';
import { recruiterModel } from '../../models/recruiterModel';
import { CompanyLogo, ReplyTag } from '../components/Hiring';
import Icon from '../components/Icon';
import HiringCharts, { Pipeline } from './HiringCharts';
import { Err, Progress, ScoreRing } from '../components/ui';

const greeting = () => { const h = new Date().getHours(); return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'; };
const initials = name => name.split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0].toUpperCase()).join('');
const people = n => (n === 1 ? '1 person is' : `${n} people are`);

/* Dashboard of the Recruiter portal: the day at a glance in a dark band, then who is waiting and what is next. */
export default function RecruiterDashboardView({ user, company, go }) {
  const { data, busy, err } = useLoad(recruiterModel.dashboard);
  const next = data?.interviews[0];

  return (
    <>
      <section className="desk" aria-labelledby="desk-title">
        <div className="desk-main">
          <p className="desk-co"><CompanyLogo name={company.name} logo={company.logo} />{company.name}</p>
          <h1 id="desk-title">{greeting()}, {(user.name || company.contact_name || '').split(' ')[0] || 'there'}</h1>
          {data && (
            <p className="desk-agenda">
              {!data.jobs ? 'Post your first job. Applicants are then sorted by how well their skills fit.'
                : <>{data.stages.applied ? `${people(data.stages.applied)} waiting for your reply.` : 'Nobody is waiting for a reply.'}
                  {next && <> Next interview: <b>{next.name}</b>, {hiringModel.time(next.interview_at)}.</>}</>}
            </p>
          )}
          <div className="row">
            <button className="btn desk-btn" onClick={() => go('postjob')}><Icon name="plus" size={18} />Post a job</button>
            {!!data?.jobs && <button className="btn desk-ghost" onClick={() => go('postings')}>Manage jobs<span className="desk-count">{data.open_jobs} open</span></button>}
          </div>
        </div>
        {!!data?.jobs && <Pipeline reached={data.charts.reached} />}
      </section>

      <Err m={err} />
      <Progress on={busy} />

      {!!data?.jobs && (
        <>
          <div className="desk-grid">
            <section className="card" aria-labelledby="new-title">
              <h2 className="card-title" id="new-title"><Icon name="users" />New applicants</h2>
              {data.new_applicants.length ? (
                <ul className="people faces">
                  {data.new_applicants.map(a => (
                    <li key={a.id}>
                      <button onClick={() => go('applicants', a.id)}>
                        <span className="face" aria-hidden="true">{initials(a.name)}</span>
                        <span className="grow"><b>{a.name}</b><small>{a.job}, applied {hiringModel.date(a.applied)}</small></span>
                        <ScoreRing score={a.score} size="sm" />
                      </button>
                    </li>
                  ))}
                </ul>
              ) : <p className="mute">Nobody is waiting. New applicants show up here.</p>}
            </section>
            <section className="card" aria-labelledby="iv-title">
              <h2 className="card-title" id="iv-title"><Icon name="calendar" />Next interviews</h2>
              {data.interviews.length ? (
                <ul className="people">
                  {data.interviews.map(a => {
                    const at = new Date(a.interview_at);
                    return (
                      <li key={a.id}>
                        <button onClick={() => go('applicants', a.id)}>
                          <span className="day" aria-hidden="true">
                            <small>{at.toLocaleDateString('en-IN', { weekday: 'short' })}</small>
                            <b>{at.getDate()}</b>
                            <small>{at.toLocaleDateString('en-IN', { month: 'short' })}</small>
                          </span>
                          <span className="grow">
                            <b>{a.name}</b>
                            <small>{a.job}</small>
                            <span className="sr-only">{hiringModel.time(a.interview_at)}</span>
                            {a.interview_reply && <ReplyTag reply={a.interview_reply} />}
                          </span>
                          <span className="people-time" aria-hidden="true">{at.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}</span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              ) : <p className="mute">No interviews planned. Open an applicant to set one.</p>}
            </section>
          </div>
          <HiringCharts charts={data.charts} go={go} />
        </>
      )}
    </>
  );
}
