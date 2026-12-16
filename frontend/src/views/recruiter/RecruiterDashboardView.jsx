import { useLoad } from '../../controllers/useLoad';
import { hiringModel } from '../../models/hiringModel';
import { recruiterModel } from '../../models/recruiterModel';
import { ReplyTag } from '../components/Hiring';
import Icon from '../components/Icon';
import HiringCharts from './HiringCharts';
import { Empty, Err, PageHeader, Progress, StatTile, tone } from '../components/ui';

/* Dashboard of the Recruiter portal */
export default function RecruiterDashboardView({ user, company, go }) {
  const { data, busy, err } = useLoad(recruiterModel.dashboard);

  return (
    <>
      <p className="hello">{user.name}, {company.name}</p>
      <PageHeader icon="dashboard" title="Dashboard" sub="Your jobs and the people who applied.">
        <button className="btn" onClick={() => go('postjob')}><Icon name="plus" size={18} />Post a job</button>
      </PageHeader>
      <Err m={err} />
      <Progress on={busy} />
      {data && !data.jobs && (
        <div className="card">
          <Empty icon="briefcase" title="Post your first job">
            <p className="mute">Describe the work and the AI picks out the skills. Applicants are then sorted by how well they fit.</p>
            <button className="btn big" onClick={() => go('postjob')}>Post a job</button>
          </Empty>
        </div>
      )}
      {data && !!data.jobs && (
        <>
          <div className="stats">
            <StatTile icon="briefcase" label="Open jobs" value={data.open_jobs} note={`${data.jobs} posted in all`} />
            <StatTile icon="users" label="New applicants" value={data.stages.applied} note="Waiting for you" />
            <StatTile icon="calendar" label="Interviews" value={data.stages.interview} note={`${data.stages.shortlisted} shortlisted`} />
            <StatTile icon="trophy" label="Selected" value={data.stages.selected} note="Across all jobs" />
          </div>
          <div className="grid-2">
            <section className="card">
              <h2 className="card-title"><Icon name="users" />New applicants</h2>
              {data.new_applicants.length ? (
                <ul className="people">
                  {data.new_applicants.map(a => (
                    <li key={a.id}>
                      <button onClick={() => go('applicants', a.id)}>
                        <span className="grow"><b>{a.name}</b><small>{a.job} · {hiringModel.date(a.applied)}</small></span>
                        <span className={`pill ${tone(a.score)}`}>{a.score}%</span>
                      </button>
                    </li>
                  ))}
                </ul>
              ) : <p className="mute">Nobody is waiting. New applicants show up here.</p>}
              <button className="btn ghost" onClick={() => go('postings')}>See my jobs</button>
            </section>
            <section className="card">
              <h2 className="card-title"><Icon name="calendar" />Next interviews</h2>
              {data.interviews.length ? (
                <ul className="people">
                  {data.interviews.map(a => (
                    <li key={a.id}>
                      <button onClick={() => go('applicants', a.id)}>
                        <span className="grow"><b>{a.name}</b><small>{a.job}</small>{a.interview_reply && <ReplyTag reply={a.interview_reply} />}</span>
                        <span className="people-time">{hiringModel.time(a.interview_at)}</span>
                      </button>
                    </li>
                  ))}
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
