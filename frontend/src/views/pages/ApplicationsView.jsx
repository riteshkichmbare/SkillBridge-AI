import { useApplicationsController, useInvitationsController } from '../../controllers/useOpeningsController';
import { hiringModel } from '../../models/hiringModel';
import ChatDrawer, { ChatButton } from '../components/ChatDrawer';
import Drawer from '../components/Drawer';
import { FindMeNote } from '../components/FindMeSwitch';
import { CompanyLogo, JobFacts, ReplyTag, StageTracker, TestTag, Told } from '../components/Hiring';
import Icon from '../components/Icon';
import JobTabs from '../components/JobTabs';
import { Empty, Err, PageHeader, Progress, TextField, tone } from '../components/ui';

/** The interview's time and details. They are hidden after the decision. `children` are the buttons to reply. */
export function InterviewNote({ application: { stage, interview_at: at, interview_info: info, interview_reply: reply }, children }) {
  if (stage !== 'interview' || !at) return null;
  return (
    <div className="iv-note">
      <Icon name="calendar" size={20} />
      <div>
        <b>Interview on {hiringModel.time(at)}</b>
        {info && <p className="keep-lines">{info}</p>}
        {reply && <p><ReplyTag reply={reply} /></p>}
        {children}
      </div>
    </div>
  );
}

export const CompanyContact = ({ contact }) => contact && (
  <p className="co-contact"><Icon name="mail" size={16} /><span>{contact.name}, {contact.title}: <a href={`mailto:${contact.email}`}>{contact.email}</a></span></p>
);

/** The skill test of the job: a button while it can be taken, then the result. */
export const TestStep = ({ application: { id, title, test }, go }) => (!test ? null : test.state === 'done' ? <TestTag test={test} /> : (
  <div className="next-do">
    <Icon name="trophy" size={20} />
    <p className="grow"><b>{test.state === 'started' ? 'Your skill test is running' : 'Next: take the skill test'}</b> The company asks for it. 10 questions, 15 minutes, one try.</p>
    <button className="btn small-btn" onClick={() => go('jobtest', id)}>{test.state === 'started' ? 'Go on' : 'Take the test'}<span className="sr-only">: {title}</span></button>
  </div>
));

function Invitations({ go }) {
  const { invitations, busy, err, decline } = useInvitationsController();
  if (!invitations.length) return null;
  return (
    <section aria-labelledby="invites">
      <h2 className="part-title" id="invites">Invitations for you</h2>
      {invitations.map(({ id, job, message, date }) => (
        <article key={id} className="card app-card invite">
          <div className="app-top">
            <CompanyLogo {...job.company} />
            <div className="grow">
              <h3>{job.title}</h3>
              <p className="mute">{job.company.name} invited you on {hiringModel.date(date)}</p>
            </div>
          </div>
          {message && <p className="keep-lines">“{message}”</p>}
          <JobFacts job={job} />
          <p className="mute small">{job.company.name} does not know who you are. It learns your name only if you apply.</p>
          <div className="row">
            <button className="btn small-btn" onClick={() => go('openings', job.id)}>See the job and apply<span className="sr-only">: {job.title}</span></button>
            <button className="btn text small-btn" disabled={busy} onClick={() => decline({ id })}>Not interested<span className="sr-only">: {job.title}</span></button>
          </div>
        </article>
      ))}
      <Err m={err} />
    </section>
  );
}

/* My applications */
export default function ApplicationsView({ go }) {
  const c = useApplicationsController({ go });
  const { applications, busy, err, withdraw } = c;

  return (
    <>
      <PageHeader icon="briefcase" title="My applications" sub="Where each of your applications is now." />
      <JobTabs page="applications" go={go} />
      <FindMeNote go={go} />
      <Invitations go={go} />
      <Err m={!c.changing && err} />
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
          <InterviewNote application={a}>
            {new Date(a.interview_at) > new Date() && (
              <div className="row">
                {a.interview_reply !== 'accept' && <button className="btn small-btn" disabled={busy} onClick={() => c.reply(a, 'accept')}>I will be there<span className="sr-only">: {a.title}</span></button>}
                <button className="btn ghost small-btn" disabled={busy} onClick={() => c.setChanging({ application: a, note: a.interview_reply_note || '' })}>Ask for another time<span className="sr-only">: {a.title}</span></button>
              </div>
            )}
          </InterviewNote>
          <TestStep application={a} go={go} />
          {(a.decision.reason || a.decision.message) && <Told decision={a.decision} title={`From ${a.company}`} />}
          <CompanyContact contact={a.contact} />
          {a.stage === 'rejected' && (
            <div className="learn">
              <p>{a.missing.length ? <>Skills to work on for a job like this: <b>{a.missing.join(', ')}</b>.</> : 'Your skills fit this job. Keep applying to similar ones.'}</p>
              {!!a.missing.length && <button className="btn small-btn" disabled={busy} onClick={() => c.learn(a)}><Icon name="map" size={18} />Plan what to learn<span className="sr-only"> for {a.title}</span></button>}
            </div>
          )}
          <div className="row app-acts">
            {a.chat && <ChatButton unread={a.unread} onClick={() => c.openChat(a)} label={`with ${a.company} about ${a.title}`} />}
            <button className="btn ghost small-btn" onClick={() => go('openings', a.post_id)}>Open the job<span className="sr-only">: {a.title}</span></button>
            {a.stage !== 'rejected' && (
              <button className="btn text small-btn" disabled={busy} onClick={() => window.confirm(`Withdraw from “${a.title}”? ${a.company} will no longer see your application.`) && withdraw(a)}>
                Withdraw<span className="sr-only">: {a.title}</span>
              </button>
            )}
          </div>
        </article>
      ))}

      {c.chatting && <ChatDrawer side="applications" id={c.chatting.id} name={c.chatting.contact?.name || c.chatting.company} about={`${c.chatting.title} at ${c.chatting.company}. Never send money, passwords or OTPs.`} onClose={c.closeChat} />}
      {c.changing && (
        <Drawer
          title="Ask for another time"
          onClose={() => c.setChanging(null)}
          footer={<><button className="btn" form="time-form" disabled={busy}>Send</button><button type="button" className="btn ghost" onClick={() => c.setChanging(null)}>Cancel</button></>}
        >
          <form id="time-form" onSubmit={e => { e.preventDefault(); c.reply(c.changing.application, 'change', c.changing.note); }}>
            <p>The interview now is on {hiringModel.time(c.changing.application.interview_at)}.</p>
            <TextField label="Which days and times suit you?" rows={4} required maxLength={500} placeholder="I have an exam that day. Any day from Thursday, after 2 pm, is fine." value={c.changing.note} onChange={e => c.setChanging({ ...c.changing, note: e.target.value })} />
            <Err m={err} />
          </form>
        </Drawer>
      )}
    </>
  );
}
