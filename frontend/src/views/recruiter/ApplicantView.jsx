import { useApplicantController } from '../../controllers/useApplicantsController';
import { hiringModel } from '../../models/hiringModel';
import ChatDrawer, { ChatButton } from '../components/ChatDrawer';
import { Answer, ReplyTag, Told, SkillFit, StageTracker } from '../components/Hiring';
import Icon from '../components/Icon';
import { VerifiedTag } from '../components/SkillBadges';
import { Err, Meter, Progress, ScoreRing, TextField, tone, VERDICTS } from '../components/ui';
import StageDrawer from './StageDrawer';

/* One applicant: how they fit, who they are, and the hiring stage */
export default function ApplicantView({ id, company, onTemplates, go }) {
  const c = useApplicantController({ id, company, onTemplates });
  const a = c.applicant;
  if (!a) {
    return (
      <>
        <button className="link back-link" onClick={() => go('postings')}>← Manage jobs</button>
        <h1>Applicant</h1>
        <Err m={c.err} />
        <Progress on={c.busy} />
      </>
    );
  }

  const extra = a.skills.filter(name => !a.details.some(d => d.skill.toLowerCase() === name.toLowerCase()));

  return (
    <>
      <button className="link back-link" onClick={() => go('postings', a.post_id)}>← {a.job}</button>
      <header className="page-head person-head">
        <span className="face" aria-hidden="true">{a.name.split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0].toUpperCase()).join('')}</span>
        <div className="grow">
          <h1>{a.name}</h1>
          <p className="mute">Applied for {a.job} on {hiringModel.date(a.applied)}{a.invited && ', after your invitation'}</p>
        </div>
        <ScoreRing score={a.score} size="lg" />
      </header>

      <Stage c={c} />

      <div className="job-grid">
        <div>
          {a.message && <section className="card"><h2 className="card-title"><Icon name="chat" />Message</h2><p className="keep-lines">{a.message}</p></section>}
          {!!a.answers.length && (
            <section className="card">
              <h2 className="card-title"><Icon name="check" />Answers to your questions</h2>
              <dl className="answers">{a.answers.map((x, i) => <div key={i}><dt>{x.question}</dt><dd><Answer {...x} /></dd></div>)}</dl>
            </section>
          )}
          <section className="card">
            <h2 className="card-title"><Icon name="resume" />From the resume</h2>
            <Part title="Experience" items={a.experience} />
            <Part title="Projects" items={a.projects} />
            <Part title="Education" items={a.education} hint={a.required_education && `You asked for: ${a.required_education}`} />
            {!!extra.length && <><h3>Other skills</h3><p className="skill-chips">{extra.map(s => <span key={s}>{s}</span>)}</p></>}
          </section>
        </div>
        <div>
          <section className="card">
            <h2 className="card-title"><Icon name="target" />Fit for this job</h2>
            <div className="big-row"><span className="big-num">{a.score}%</span><span className="mute">{VERDICTS[tone(a.score)]}</span></div>
            <Meter percent={a.score} label={`Match ${a.score} out of 100`} />
            <SkillFit details={a.details} />
            <p className="mute small">Must-haves count double. A skill that is only listed counts half.</p>
          </section>
          {(a.test || a.has_test) && (
            <section className="card">
              <h2 className="card-title"><Icon name="trophy" />Skill test</h2>
              {a.test ? (
                <>
                  <div className="big-row"><span className="big-num">{a.test.percent}%</span><span className="mute">{a.test.correct} of {a.test.total} right</span></div>
                  <Meter percent={a.test.percent} label={`Skill test ${a.test.percent} out of 100`} />
                  <p className={a.test.leaves ? 'left-page' : 'mute small'}>{a.test.leaves ? `Left the page ${a.test.leaves === 1 ? 'once' : `${a.test.leaves} times`} during the test. Ask about it in the interview.` : 'Stayed on the page during the test.'}</p>
                </>
              ) : <p className="mute">Not finished yet. You see the result here.</p>}
            </section>
          )}
          {!!a.badges.length && (
            <section className="card">
              <h2 className="card-title"><Icon name="badge" />Verified skills</h2>
              <p className="mute small">Passed with 80% or more in a ten-question test on SkillSetu.</p>
              <ul className="badge-list">{a.badges.map(b => <li key={b.skill}>{b.skill} <VerifiedTag percent={b.percent} /></li>)}</ul>
            </section>
          )}
          <section className="card">
            <h2 className="card-title"><Icon name="pen" />Private note</h2>
            <TextField label="Your note" rows={4} maxLength={2000} value={c.note} onChange={e => c.setNote(e.target.value)} hint="Only you can read this." />
            <button className="btn ghost small-btn" disabled={c.busy || !c.noteChanged} onClick={c.saveNote}>Save note</button>
          </section>
        </div>
      </div>
    </>
  );
}

function Part({ title, items, hint }) {
  return (
    <>
      <h3>{title}</h3>
      {hint && <p className="mute small">{hint}</p>}
      {items.length ? <ul className="plain-list">{items.map((text, i) => <li key={i}>{text}</li>)}</ul> : <p className="mute">Nothing added.</p>}
    </>
  );
}

/** Where the applicant is, the next steps, and the contact details once they are shortlisted. */
function Stage({ c }) {
  const { applicant: a, busy, move } = c;
  const { stage, contact } = a;
  const deciding = ['applied', 'shortlisted', 'interview'].includes(stage);

  return (
    <section className="card" aria-label="Hiring stage">
      <StageTracker stage={stage} />
      {stage === 'interview' && (
        <div className="iv-note">
          <Icon name="calendar" size={20} />
          <div><b>Interview on {hiringModel.time(a.interview_at)}</b>{a.interview_info && <p className="keep-lines">{a.interview_info}</p>}
            <p>{a.interview_reply ? <ReplyTag reply={a.interview_reply} /> : <span className="mute small">No reply from them yet.</span>}</p>
            {a.interview_reply_note && <p className="keep-lines">“{a.interview_reply_note}”</p>}
          </div>
        </div>
      )}
      {contact ? (
        <ul className="contact">
          <li><Icon name="mail" size={18} /><a href={`mailto:${contact.email}`}>{contact.email}</a></li>
          <li><Icon name="phone" size={18} />{contact.phone ? <a href={`tel:${contact.phone.replace(/[^+\d]/g, '')}`}>{contact.phone}</a> : <span className="mute">No phone number given</span>}</li>
        </ul>
      ) : (
        <p className="locked"><Icon name="lock" size={18} />{stage === 'rejected' ? 'Contact details are hidden again.' : `Shortlist ${a.name} to see their email and phone number.`}</p>
      )}
      <p className="resume-file"><Icon name="resume" size={18} />{a.resume_file ? <a href={c.resumeUrl} download={a.resume_file}>Download {a.resume_file}</a> : <span className="mute">No resume file. The details are below.</span>}</p>
      {(a.decision.reason || a.decision.message) && <Told decision={a.decision} title={`What ${a.name} was told`} />}
      <div className="row">
        {stage === 'applied' && <button className="btn" disabled={busy} onClick={() => move('shortlisted')}>Shortlist</button>}
        {stage === 'shortlisted' && <button className="btn" disabled={busy} onClick={() => c.openStep('interview')}>Set an interview</button>}
        {stage === 'interview' && <button className="btn ghost" disabled={busy} onClick={() => c.openStep('interview')}>Change the interview</button>}
        {['shortlisted', 'interview'].includes(stage) && <button className={`btn${stage === 'interview' ? '' : ' ghost'}`} disabled={busy} onClick={() => c.openStep('selected')}>Select</button>}
        {deciding && <button className="btn text" disabled={busy} onClick={() => c.openStep('rejected')}>Reject</button>}
        {contact && <ChatButton small={false} unread={a.unread} onClick={c.openChat} />}
        {!deciding && <button className="btn ghost" disabled={busy} onClick={() => move('shortlisted')}>Move back to Shortlisted</button>}
      </div>
      <Err m={!c.step && c.err} />
      <Progress on={busy} />
      {stage === 'applied' && <p className="mute small">Applicants get a message each time you move them to another stage.</p>}

      {c.step && <StageDrawer c={c} />}
      {c.chatting && <ChatDrawer side="applicants" id={a.id} name={a.name} about={`About ${a.job}. They get a notification about new messages.`} onClose={c.closeChat} />}
    </section>
  );
}
