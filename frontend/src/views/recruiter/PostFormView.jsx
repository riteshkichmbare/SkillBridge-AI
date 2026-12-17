import { usePostFormController } from '../../controllers/usePostingsController';
import { EXPERIENCE } from '../../models/hiringModel';
import Icon from '../components/Icon';
import QuestionsEditor from './QuestionsEditor';
import { JobPreview } from './Previews';
import SkillPicker from './SkillPicker';
import { DateField, Err, Field, FieldError, PageHeader, Progress, SelectField, TextField } from '../components/ui';

// The AI needs a few sentences to find the skills; the server asks for the same.
const MIN_TEXT = 80;
const TYPE_TILES = [['job', 'Job', 'briefcase', 'A paid role with a salary'], ['internship', 'Internship', 'clock', 'Learning on the job, with a stipend']];
const PLACE_TILES = [['office', 'At the office', 'building', 'Every day on site'], ['hybrid', 'Hybrid', 'home', 'Some days from home'], ['remote', 'Remote', 'monitor', 'From anywhere']];

/** A choice of a few options as large tiles. They are radio buttons, so arrow keys move between them. */
function Tiles({ legend, name, options, value, onChange }) {
  return (
    <fieldset className="tiles">
      <legend>{legend}</legend>
      <div className="tile-row">
        {options.map(([option, text, icon, note]) => (
          <label key={option} className="tile">
            <input type="radio" name={name} value={option} checked={value === option} onChange={() => onChange(option)} />
            <Icon name={icon} size={22} />
            <b>{text}</b>
            <small>{note}</small>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** A numbered section of the form. The number turns into a tick once the section has what it needs. */
function Step({ n, id, title, done, optional, children }) {
  return (
    <section className={`card pf-step ${done ? 'done' : ''}`} id={id} aria-labelledby={`${id}-title`}>
      <h2 className="card-title" id={`${id}-title`}>
        <span className="step-num" aria-hidden="true">{done ? <Icon name="check" size={16} /> : n}</span>
        {title}
        {optional && <span className="tag">Optional</span>}
      </h2>
      {children}
    </section>
  );
}

/* Post a job, or edit one */
export default function PostFormView({ id, company, go }) {
  const c = usePostFormController({ id, go });
  const { form } = c;
  const header = <PageHeader icon="briefcase" title={id ? 'Edit job' : 'Post a job'} sub="Five short steps. The preview shows what job seekers will see." />;
  if (!form) return <>{header}<Err m={c.err} /><Progress on={c.busy} /></>;

  const p = c.problems;
  const field = name => ({ value: form[name], onChange: e => c.setField(name, e.target.value), error: p[name] });
  const wrong = Object.keys(p).length;
  // Puts the cursor in the first field that needs fixing.
  const submit = e => {
    e.preventDefault();
    const first = c.save();
    if (!first) return;
    const box = document.querySelector(`[data-problem="${first}"]`);
    box?.scrollIntoView?.({ behavior: 'smooth', block: 'center' });
    box?.querySelector('input, textarea, select')?.focus({ preventScroll: true });
  };
  const pay = form.type === 'internship' ? 'stipend' : 'salary';
  const length = form.description.trim().length;
  const steps = [
    ['pf-job', 'Title and description', Boolean(form.title.trim()) && length >= MIN_TEXT],
    ['pf-skills', 'At least one skill', form.skills.length > 0],
    ['pf-place', form.workplace === 'remote' ? 'Workplace' : 'The city', form.workplace === 'remote' || Boolean(form.city.trim())],
    ['pf-who', 'Openings and last date', Number(form.openings) >= 1 && Boolean(form.last_date)],
  ];
  const done = steps.filter(s => s[2]).length;
  const isDone = key => steps.find(s => s[0] === key)[2];
  // Scrolls to a section that still needs something, and puts the cursor in its first field.
  const goTo = key => { const section = document.getElementById(key); section.scrollIntoView({ behavior: 'smooth', block: 'start' }); section.querySelector('input, textarea, select')?.focus({ preventScroll: true }); };

  return (
    <form noValidate onSubmit={submit}>
      {header}
      {c.copied && <p className="note-soft"><Icon name="check" size={18} /><span>This is a copy with a new last date. Change what is different, then post it.</span></p>}
      <div className="pf-layout">
        <div>
          <Step n={1} id="pf-job" title="The job" done={isDone('pf-job')}>
            <div className="pf-fields">
              <div className="pf-full" data-problem="title"><Field label="Job title" required maxLength={200} placeholder="Junior web developer" {...field('title')} /></div>
              <div className="pf-full"><Tiles legend="Type" name="type" options={TYPE_TILES} value={form.type} onChange={v => c.setField('type', v)} /></div>
              <div className="pf-full" data-problem="description">
                <TextField label="Description" rows={9} required minLength={MIN_TEXT} maxLength={15000} hint="What the person will do, who they work with, and what you look for." {...field('description')} />
                <p className={`desc-meter ${length >= MIN_TEXT ? 'ok' : ''}`} aria-live="polite">
                  <span className="desc-bar" aria-hidden="true"><i style={{ width: `${Math.min(100, (length / MIN_TEXT) * 100)}%` }} /></span>
                  {length >= MIN_TEXT ? 'Long enough for the AI to find the skills.' : `${MIN_TEXT - length} more characters, then the AI can find the skills.`}
                </p>
              </div>
            </div>
          </Step>

          <Step n={2} id="pf-skills" title="Skills" done={isDone('pf-skills')}>
            <p className="mute">Applicants are scored on these. A must-have counts double.</p>
            <button type="button" className="btn find-btn" disabled={c.busy || length < MIN_TEXT} onClick={c.findSkills}><Icon name="spark" size={18} />Find skills in the description</button>
            {length < MIN_TEXT && <p className="mute small">Write the description first: a few sentences are enough.</p>}
            <p role="status" className="found">{c.found}</p>
            <div data-problem="skills">
              <SkillPicker c={c} />
              <FieldError m={p.skills} />
            </div>
          </Step>

          <Step n={3} id="pf-place" title="Place and pay" done={isDone('pf-place')}>
            <Tiles legend="Workplace" name="workplace" options={PLACE_TILES} value={form.workplace} onChange={v => c.setField('workplace', v)} />
            <div className="pf-fields">
              {form.workplace !== 'remote' && <div data-problem="city"><Field label="City" required maxLength={100} {...field('city')} /></div>}
              <div className="pf-full pay-row" data-problem="pay">
                <div><Field label={`Lowest ${pay} in ₹ (optional)`} type="number" min="0" step="1" {...field('pay_min')} /></div>
                <div><Field label="Highest in ₹ (optional)" type="number" min="0" step="1" {...field('pay_max')} /></div>
                <div><SelectField label="Paid" options={[['month', 'A month'], ['year', 'A year']]} {...field('pay_period')} /></div>
              </div>
            </div>
            <FieldError m={p.pay} />
            <p className="mute small">Leave both empty to show “Pay not given”, or enter 0 for unpaid work.</p>
          </Step>

          <Step n={4} id="pf-who" title="Who can apply" done={isDone('pf-who')}>
            <div className="pf-fields">
              <div><SelectField label="Experience" options={EXPERIENCE} {...field('experience')} /></div>
              <div><Field label="Education (optional)" maxLength={200} placeholder="BCA, BSc IT or similar" {...field('education')} /></div>
              <div data-problem="openings"><Field label="Number of openings" type="number" min="1" max="1000" step="1" required {...field('openings')} /></div>
              <div data-problem="last_date"><DateField label="Last date to apply" required {...field('last_date')} /></div>
            </div>
          </Step>

          <Step n={5} id="pf-questions" title="Questions and test" optional>
            <p className="mute">Ask up to five things that a resume does not say. Applicants answer them when they apply.</p>
            <div data-problem="questions">
              <QuestionsEditor questions={form.questions} onChange={list => c.setField('questions', list)} />
              <FieldError m={p.questions} />
            </div>
            <label className="pub-switch test-switch">
              <input type="checkbox" role="switch" checked={form.has_test} onChange={e => c.setField('has_test', e.target.checked)} />
              <span className="switch" aria-hidden="true"><i /></span>
              <span>
                <b>Ask applicants to take a skill test</b>
                <small>Ten questions on the must-have skills, 15 minutes, one try. They take it after applying, and you see the result and how often they left the page.</small>
              </span>
            </label>
          </Step>

          {!!wrong && <p className="form-alert" role="alert"><Icon name="flag" size={18} />{wrong === 1 ? 'Fix the problem marked in red, then post the job.' : `Fix the ${wrong} problems marked in red, then post the job.`}</p>}
          <Err m={c.err} />
          <Progress on={c.busy} />
          <div className="action-bar">
            <button className="btn big" disabled={c.busy}>{id ? 'Save changes' : 'Post this job'}</button>
            <button type="button" className="btn ghost big" onClick={() => go('postings', id)}>Cancel</button>
          </div>
          {id && <p className="mute small">If you change the skills, every applicant gets a new score.</p>}
        </div>

        <div className="pf-side">
          <section className="ready" aria-labelledby="ready-title">
            <h2 id="ready-title">{done === steps.length ? 'Ready to post' : `${done} of ${steps.length} done`}</h2>
            <span className="ready-bar" aria-hidden="true"><i style={{ width: `${(done / steps.length) * 100}%` }} /></span>
            <ul>
              {steps.map(([key, text, ok]) => (
                <li key={key} className={ok ? 'ok' : ''}>
                  <Icon name={ok ? 'check' : 'clock'} size={16} />
                  {ok ? <span>{text}<span className="sr-only">: done</span></span> : <button type="button" className="link" onClick={() => goTo(key)}>{text}</button>}
                </li>
              ))}
            </ul>
          </section>
          <JobPreview form={form} company={company} />
        </div>
      </div>
    </form>
  );
}
