import { useId, useState } from 'react';
import { toast } from '../../controllers/toast';
import { useTask } from '../../controllers/useTask';
import { openingModel } from '../../models/openingModel';
import { useOpeningController } from '../../controllers/useOpeningsController';
import { useResumeEditorController } from '../../controllers/useResumeEditorController';
import { hiringModel, REPORT_REASONS } from '../../models/hiringModel';
import { jobSearchModel } from '../../models/jobSearchModel';
import { safetyModel } from '../../models/safetyModel';
import { CompanyCheck, CompanyLogo, JobFacts, SkillFit, StageTracker } from '../components/Hiring';
import Icon from '../components/Icon';
import { Empty, Err, Field, Meter, Progress, SelectField, TextField, tone, VERDICTS } from '../components/ui';
import { CompanyContact, InterviewNote, TestStep } from './ApplicationsView';

/* One job on SkillSetu: the company, your match, and applying */
export default function OpeningView({ id, user, go }) {
  const c = useOpeningController({ id, user });
  const { job } = c;
  const back = <button className="link back-link" onClick={() => go('openings')}>← All jobs</button>;

  if (!job) {
    return (
      <>
        {back}
        <h1>Job</h1>
        <Err m={c.err} />
        <Progress on={c.busy} />
      </>
    );
  }
  const { company, match, application } = job;

  return (
    <>
      {back}
      <header className="job-head">
        <CompanyLogo {...company} />
        <div className="grow">
          <h1>{job.title}</h1>
          <p className="opening-co">{company.name} <CompanyCheck verified={company.verified} /></p>
        </div>
        {!application && <button className="btn" onClick={c.toForm}><Icon name="send" size={18} />Apply</button>}
      </header>
      <JobFacts job={job} more />

      {application && (
        <section className="card" aria-label="Your application">
          <h2 className="card-title"><Icon name="check" />You applied on {hiringModel.date(application.applied)}</h2>
          <StageTracker stage={application.stage} />
          <InterviewNote application={application} />
          <TestStep application={application} go={go} />
          <CompanyContact contact={application.contact} />
          <button className="btn ghost small-btn" onClick={() => go('applications')}>See my applications</button>
        </section>
      )}

      <div className="job-grid">
        <div>
          <section className="card">
            <h2 className="card-title"><Icon name="briefcase" />About the job</h2>
            <p className="keep-lines">{job.description}</p>
          </section>
          <section className="card">
            <h2 className="card-title"><Icon name="building" />About {company.name}</h2>
            <p className="keep-lines">{company.about}</p>
            <p className="mute">{company.industry} · {hiringModel.size(company.size)} · {company.city}</p>
            {company.website && <p><a href={company.website} target="_blank" rel="noreferrer">Visit the website<span className="sr-only"> (opens a new tab)</span></a></p>}
          </section>
        </div>

        <div>
          <section className="card">
            <h2 className="card-title"><Icon name="target" />{match ? 'Your match' : 'Skills for this job'}</h2>
            {match ? (
              <>
                <div className="big-row"><span className="big-num">{match.score}%</span><span className="mute">{VERDICTS[tone(match.score)]}</span></div>
                <Meter percent={match.score} label={`Match ${match.score} out of 100`} />
                <SkillFit details={match.details} />
                <p className="mute small">A guide, not a decision. A skill with proof on your resume, or a Verified badge, counts fully.</p>
              </>
            ) : (
              <p className="skill-chips">{job.skills.map(s => <span key={s.name}>{s.name}{s.importance === 'required' ? '' : ' (nice to have)'}</span>)}</p>
            )}
          </section>
          <section className="card safety">
            <p><Icon name="shield" size={18} /><span><b>Never pay to get a job.</b> A real company does not ask for money, bank passwords or OTPs.{!company.verified && ' This company has not proved who it is yet, so look it up before you share more.'}</span></p>
            <button className="link" onClick={() => { safetyModel.setPending(`${jobSearchModel.toText(job)}\n${company.about}`); go('jobcheck'); }}><Icon name="search" size={16} /> Check for warning signs</button>
            <ReportJob id={job.id} />
          </section>
        </div>
      </div>

      {!application && (c.checking ? <SkillCheck key={c.checking.id} resume={c.checking} onUse={c.useResume} onCancel={c.cancelUpload} /> : match ? <ApplyForm c={c} /> : (
        <div id="apply" className="card">
          <Empty icon="resume" title="Add a resume to apply">
            <p className="mute">Upload your resume and check its skills. Then you see your match and can apply.</p>
            <UploadButton c={c} primary />
            <Err m={c.err} />
            <Progress on={c.busy} />
          </Empty>
        </div>
      ))}
    </>
  );
}

/** Picks a PDF or Word file. The AI reads it, which takes a few seconds. */
function UploadButton({ c, primary }) {
  const off = c.busy || !c.aiConsent;
  return (
    <div className="upload-here">
      <label className={`btn file-btn ${primary ? '' : 'ghost'}`} aria-disabled={off}>
        <Icon name="upload" size={18} />{c.busy && c.aiConsent ? 'Reading your resume…' : 'Upload my resume'}
        <input className="sr-only" type="file" accept=".pdf,.docx" disabled={off} aria-label="Resume file to upload" onChange={e => { if (e.target.files[0]) c.uploadResume(e.target.files[0]); e.target.value = ''; }} />
      </label>
      <label className="inline small">
        <input type="checkbox" checked={c.aiConsent} onChange={e => c.setAiConsent(e.target.checked)} />
        I agree that an AI service reads my resume. Names and contact details are removed first.
      </label>
    </div>
  );
}

/* The skills the AI found in a resume just uploaded. Confirming them saves the resume and shows the match. */
function SkillCheck({ resume, onUse, onCancel }) {
  const e = useResumeEditorController({ resume, onDone: onCancel, go: () => onUse(resume.id) });
  return (
    <section id="apply" className="card">
      <h2 className="card-title"><Icon name="spark" />Check the skills in {resume.filename}</h2>
      <p className="mute">Fix or remove anything that is wrong, and add what is missing. Your match score uses these skills.</p>
      <ul className="skill-check">
        {e.skills.map((s, i) => (
          <li key={i}>
            <input aria-label="Skill name" value={s.name} onChange={ev => e.updateSkill(i, { name: ev.target.value })} />
            <span className="mute small">{s.evidence ? 'Shown in your resume' : 'Only listed'}</span>
            <button type="button" className="icon-btn" aria-label={`Remove ${s.name || 'this skill'}`} title="Remove" onClick={() => e.removeSkill(i)}><Icon name="trash" size={18} /></button>
          </li>
        ))}
      </ul>
      <button type="button" className="btn ghost" onClick={e.addSkill}><Icon name="plus" size={18} />Add skill</button>
      <Err m={e.err} />
      <Progress on={e.busy} />
      <div className="row action-bar">
        <button className="btn" disabled={e.busy} onClick={() => e.save(true)}><Icon name="check" size={18} />Confirm skills and see my match</button>
        <button className="btn ghost" disabled={e.busy} onClick={onCancel}>Cancel</button>
      </div>
    </section>
  );
}

function ApplyForm({ c }) {
  const { job, form, setField } = c;
  const set = name => e => setField(name, e.target.value);
  const answer = i => ({ value: form.answers[i] || '', disabled: c.busy, onChange: value => c.setAnswer(i, value) });
  return (
    <form id="apply" className="card" onSubmit={e => { e.preventDefault(); c.apply(); }}>
      <h2 className="card-title"><Icon name="send" />Apply for this job</h2>
      <div className="pf-fields">
        <div className="pf-full">
          <div className="pick-resume">
            <SelectField label="Resume" options={c.resumes.length ? c.resumes.map(r => [r.id, r.filename]) : [[job.match.resume_id, 'Your newest resume']]} value={job.match.resume_id} disabled={c.busy} onChange={e => c.chooseResume(Number(e.target.value))} />
            <UploadButton c={c} />
          </div>
          <p className="mute small">{job.company.name} can download the resume file you choose.</p>
        </div>
        <div><Field label="Full name" autoComplete="name" required maxLength={100} value={form.name} onChange={set('name')} /></div>
        <div><Field label="Phone (optional)" type="tel" autoComplete="tel" maxLength={20} value={form.phone} onChange={set('phone')} /></div>
        <div className="pf-full"><TextField label="Message to the company (optional)" rows={3} maxLength={1000} value={form.message} onChange={set('message')} placeholder="Why this job, and when you can start." /></div>
      </div>

      {!!job.questions.length && (
        <div className="ask">
          <h3>{job.company.name} asks</h3>
          {job.questions.map((q, i) => (q.type === 'yesno'
            ? <YesNo key={i} label={q.text} {...answer(i)} />
            : <TextField key={i} label={q.text} rows={2} required maxLength={500} {...answer(i)} onChange={e => c.setAnswer(i, e.target.value)} />))}
        </div>
      )}
      {job.has_test && <p className="note-soft"><Icon name="trophy" size={18} /><span><b>This job has a skill test.</b> After you apply, you answer 10 questions in 15 minutes, with one try. You can take it later from My applications.</span></p>}

      <div className="share">
        <div>
          <h3><Icon name="users" size={18} />{job.company.name} sees now</h3>
          <p>Your resume file, and your name, match score, skills, education, experience, projects, Verified badges, message and answers{job.has_test && ', and the result of this job’s skill test'}. Your email and phone number are on the resume file if you put them there.</p>
        </div>
        <div>
          <h3><Icon name="mail" size={18} />Only if they shortlist you</h3>
          <p>The email of your account and the phone number above, and a chat. You get a message when this happens.</p>
        </div>
        <div>
          <h3><Icon name="lock" size={18} />Never</h3>
          <p>Your practice test scores, other matches, roadmaps and other applications.</p>
        </div>
      </div>
      <label className="inline">
        <input type="checkbox" checked={form.agree} onChange={e => setField('agree', e.target.checked)} />
        I agree to share these details with {job.company.name}. I can withdraw at any time before they decide.
      </label>
      <Err m={c.err} />
      <Progress on={c.busy} />
      <div className="action-bar">
        <button className="btn big" disabled={c.busy}>Apply with a {job.match.score}% match</button>
      </div>
    </form>
  );
}

function YesNo({ label, value, disabled, onChange }) {
  const name = useId();
  return (
    <fieldset className="yesno">
      <legend>{label}</legend>
      {[['yes', 'Yes'], ['no', 'No']].map(([key, text]) => (
        <label key={key}><input type="radio" name={name} required checked={value === key} disabled={disabled} onChange={() => onChange(key)} />{text}</label>
      ))}
    </fieldset>
  );
}

/** Tells SkillSetu that a job looks fake. Reports from several job seekers hide it until it is checked. */
function ReportJob({ id }) {
  const [open, setOpen] = useState(false);
  const [done, setDone] = useState(false);
  const [reason, setReason] = useState(REPORT_REASONS[0][0]);
  const [note, setNote] = useState('');
  const { busy, err, run } = useTask();

  if (done) return <p className="mute small"><Icon name="check" size={16} /> Thank you. We will check this job.</p>;
  if (!open) return <button className="link" onClick={() => setOpen(true)}><Icon name="flag" size={16} /> Report this job</button>;
  const send = () => run(async () => {
    await openingModel.report(id, reason, note);
    toast('Thank you for reporting this job.');
    setDone(true);
  });
  return (
    <form className="report-form" onSubmit={e => { e.preventDefault(); send(); }}>
      <SelectField label="What is wrong?" options={REPORT_REASONS} value={reason} onChange={e => setReason(e.target.value)} />
      <TextField label={reason === 'other' ? 'Tell us more' : 'Tell us more (optional)'} rows={2} maxLength={500} required={reason === 'other'} value={note} onChange={e => setNote(e.target.value)} />
      <p className="mute small">The company does not see who reported it. If several people report a job, it is hidden until we check it.</p>
      <Err m={err} />
      <div className="row">
        <button className="btn small-btn" disabled={busy}>Send report</button>
        <button type="button" className="link" onClick={() => setOpen(false)}>Cancel</button>
      </div>
    </form>
  );
}
