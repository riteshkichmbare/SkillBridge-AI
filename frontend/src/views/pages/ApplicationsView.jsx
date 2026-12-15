import { useApplicationsController } from '../../controllers/useOpeningsController';
import { hiringModel } from '../../models/hiringModel';
import { CompanyLogo, StageTracker } from '../components/Hiring';
import Icon from '../components/Icon';
import JobTabs from '../components/JobTabs';
import { Empty, Err, PageHeader, Progress, tone } from '../components/ui';

/** The interview's time and details. They are hidden after the decision. */
export function InterviewNote({ application: { stage, interview_at: at, interview_info: info } }) {
  if (stage !== 'interview' || !at) return null;
  return (
    <div className="iv-note">
      <Icon name="calendar" size={20} />
      <div>
        <b>Interview on {hiringModel.time(at)}</b>
        {info && <p className="keep-lines">{info}</p>}
      </div>
    </div>
  );
}

export const CompanyContact = ({ contact }) => contact && (
  <p className="co-contact"><Icon name="mail" size={16} /><span>{contact.name}, {contact.title}: <a href={`mailto:${contact.email}`}>{contact.email}</a></span></p>
);

/* My applications */
export default function ApplicationsView({ go }) {
  const { applications, busy, err, withdraw } = useApplicationsController();

  return (
    <>
      <PageHeader icon="briefcase" title="My applications" sub="Where each of your applications is now." />
      <JobTabs page="applications" go={go} />
      <Err m={err} />
      <Progress on={busy} />
      {applications && !applications.length && (
        <div className="card">
          <Empty icon="briefcase" title="No applications yet">
            <p className="mute">When you apply for a job on SkillSetu, you can follow it here.</p>
            <button className="btn" onClick={() => go('openings')}>Find jobs</button>
          </Empty>
        </div>
      )}
      {applications?.map(a => (
        <article key={a.id} className="card app-card">
          <div className="app-top">
            <CompanyLogo name={a.company} logo={a.logo} />
            <div className="grow">
              <h2>{a.title}</h2>
              <p className="mute">{a.company} · Applied on {hiringModel.date(a.applied)}</p>
            </div>
            <span className={`pill ${tone(a.score)}`}>{a.score}% match</span>
          </div>
          <StageTracker stage={a.stage} />
          <InterviewNote application={a} />
          <CompanyContact contact={a.contact} />
          {a.stage === 'rejected' && <p className="mute">See which skills this job asked for, and plan what to learn next.</p>}
          <div className="row">
            <button className="btn ghost small-btn" onClick={() => go('openings', a.post_id)}>Open the job<span className="sr-only">: {a.title}</span></button>
            {a.stage !== 'rejected' && (
              <button className="btn text small-btn" disabled={busy} onClick={() => window.confirm(`Withdraw from “${a.title}”? ${a.company} will no longer see your application.`) && withdraw(a)}>
                Withdraw<span className="sr-only">: {a.title}</span>
              </button>
            )}
          </div>
        </article>
      ))}
    </>
  );
}
