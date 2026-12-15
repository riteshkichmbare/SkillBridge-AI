import { useApplicantController } from '../../controllers/useApplicantsController';
import { hiringModel } from '../../models/hiringModel';
import Drawer from '../components/Drawer';
import { SkillFit, StageTracker } from '../components/Hiring';
import Icon from '../components/Icon';
import { VerifiedTag } from '../components/SkillBadges';
import { Err, Field, Meter, Progress, TextField, tone, VERDICTS } from '../components/ui';

/* One applicant: how they fit, who they are, and the hiring stage */
export default function ApplicantView({ id, go }) {
  const c = useApplicantController(id);
  const a = c.applicant;
  if (!a) {
    return (
      <>
        <button className="link back-link" onClick={() => go('postings')}>← My jobs</button>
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
      <header className="page-head">
        <div className="grow">
          <h1>{a.name}</h1>
          <p className="mute">Applied for {a.job} on {hiringModel.date(a.applied)}</p>
        </div>
      </header>

      <Stage c={c} />

      <div className="job-grid">
        <div>
          {a.message && <section className="card"><h2 className="card-title"><Icon name="chat" />Message</h2><p className="keep-lines">{a.message}</p></section>}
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
  const ask = (text, next) => () => window.confirm(text) && move(next);

  return (
    <section className="card" aria-label="Hiring stage">
      <StageTracker stage={stage} />
      {stage === 'interview' && (
        <div className="iv-note">
          <Icon name="calendar" size={20} />
          <div><b>Interview on {hiringModel.time(a.interview_at)}</b>{a.interview_info && <p className="keep-lines">{a.interview_info}</p>}</div>
        </div>
      )}
      {contact ? (
        <ul className="contact">
          <li><Icon name="mail" size={18} /><a href={`mailto:${contact.email}`}>{contact.email}</a></li>
          <li><Icon name="phone" size={18} />{contact.phone ? <a href={`tel:${contact.phone.replace(/[^+\d]/g, '')}`}>{contact.phone}</a> : <span className="mute">No phone number given</span>}</li>
          <li><Icon name="resume" size={18} />{contact.resume_file ? <a href={c.resumeUrl} download={contact.resume_file}>Download {contact.resume_file}</a> : <span className="mute">No resume file. The details are below.</span>}</li>
        </ul>
      ) : (
        <p className="locked"><Icon name="lock" size={18} />{stage === 'rejected' ? 'Contact details are hidden again.' : `Shortlist ${a.name} to see their email, phone number and resume file.`}</p>
      )}
      <div className="row">
        {stage === 'applied' && <button className="btn" disabled={busy} onClick={() => move('shortlisted')}>Shortlist</button>}
        {stage === 'shortlisted' && <button className="btn" disabled={busy} onClick={c.openInterview}>Set an interview</button>}
        {stage === 'interview' && <button className="btn ghost" disabled={busy} onClick={c.openInterview}>Change the interview</button>}
        {['shortlisted', 'interview'].includes(stage) && <button className={`btn${stage === 'interview' ? '' : ' ghost'}`} disabled={busy} onClick={ask(`Select ${a.name} for this job? They get a message about it.`, 'selected')}>Select</button>}
        {deciding && <button className="btn text" disabled={busy} onClick={ask(`Reject ${a.name}? They get a message about it.`, 'rejected')}>Reject</button>}
        {!deciding && <button className="btn ghost" disabled={busy} onClick={() => move('shortlisted')}>Move back to Shortlisted</button>}
      </div>
      <Err m={!c.interview && c.err} />
      <Progress on={busy} />
      {stage === 'applied' && <p className="mute small">Applicants get a message each time you move them to another stage.</p>}

      {c.interview && (
        <Drawer
          title={`Interview with ${a.name}`}
          onClose={() => c.setInterview(null)}
          footer={<><button className="btn" form="interview-form" disabled={busy}>Save and tell them</button><button type="button" className="btn ghost" onClick={() => c.setInterview(null)}>Cancel</button></>}
        >
          <form id="interview-form" onSubmit={e => { e.preventDefault(); move('interview', c.interview); }}>
            <Field label="Date and time" type="datetime-local" required value={c.interview.at} onChange={e => c.setInterview({ ...c.interview, at: e.target.value })} />
            <TextField label="Where or how (optional)" rows={4} maxLength={500} placeholder="Google Meet link, or the office address and who to ask for" value={c.interview.info} onChange={e => c.setInterview({ ...c.interview, info: e.target.value })} />
            <Err m={c.err} />
          </form>
        </Drawer>
      )}
    </section>
  );
}
