import { usePostFormController } from '../../controllers/usePostingsController';
import { EXPERIENCE, TYPES, WORKPLACES } from '../../models/hiringModel';
import Icon from '../components/Icon';
import QuestionsEditor from './QuestionsEditor';
import SkillPicker from './SkillPicker';
import { DateField, Err, Field, PageHeader, Progress, SelectField, TextField } from '../components/ui';

/* Post a job, or edit one */
export default function PostFormView({ id, go }) {
  const c = usePostFormController({ id, go });
  const { form } = c;
  const header = <PageHeader icon="briefcase" title={id ? 'Edit job' : 'Post a job'} sub="Clear details bring applicants who fit." />;
  if (!form) return <>{header}<Err m={c.err} /><Progress on={c.busy} /></>;

  const field = name => ({ value: form[name], onChange: e => c.setField(name, e.target.value) });
  const pay = form.type === 'internship' ? 'stipend' : 'salary';

  return (
    <form onSubmit={e => { e.preventDefault(); c.save(); }}>
      {header}
      {c.copied && <p className="note-soft"><Icon name="check" size={18} /><span>This is a copy with a new last date. Change what is different, then post it.</span></p>}
      <div className="card">
        <h2 className="card-title"><Icon name="briefcase" />The job</h2>
        <div className="pf-fields">
          <div><Field label="Job title" required maxLength={200} placeholder="Junior web developer" {...field('title')} /></div>
          <div><SelectField label="Type" options={TYPES} {...field('type')} /></div>
          <div className="pf-full">
            <TextField label="Description" rows={9} required minLength={80} maxLength={15000} hint="What the person will do, who they work with, and what you look for." {...field('description')} />
          </div>
        </div>
      </div>

      <div className="card">
        <h2 className="card-title"><Icon name="spark" />Skills</h2>
        <p className="mute">Applicants are scored on these. A must-have counts double.</p>
        <button type="button" className="btn ghost" disabled={c.busy || form.description.trim().length < 80} onClick={c.findSkills}><Icon name="spark" size={18} />Find skills in the description</button>
        {form.description.trim().length < 80 && <p className="mute small">Write the description first: a few sentences are enough.</p>}
        <p role="status" className="found">{c.found}</p>
        <SkillPicker c={c} />
      </div>

      <div className="card">
        <h2 className="card-title"><Icon name="pin" />Place and pay</h2>
        <div className="pf-fields">
          <div><SelectField label="Workplace" options={WORKPLACES} {...field('workplace')} /></div>
          {form.workplace !== 'remote' && <div><Field label="City" required maxLength={100} {...field('city')} /></div>}
          <div className="pf-full pay-row">
            <div><Field label={`Lowest ${pay} in ₹ (optional)`} type="number" min="0" step="1" {...field('pay_min')} /></div>
            <div><Field label="Highest in ₹ (optional)" type="number" min="0" step="1" {...field('pay_max')} /></div>
            <div><SelectField label="Paid" options={[['month', 'A month'], ['year', 'A year']]} {...field('pay_period')} /></div>
          </div>
        </div>
        <p className="mute small">Leave both empty to show “Pay not given”, or enter 0 for unpaid work.</p>
      </div>

      <div className="card">
        <h2 className="card-title"><Icon name="users" />Who can apply</h2>
        <div className="pf-fields">
          <div><SelectField label="Experience" options={EXPERIENCE} {...field('experience')} /></div>
          <div><Field label="Education (optional)" maxLength={200} placeholder="BCA, BSc IT or similar" {...field('education')} /></div>
          <div><Field label="Number of openings" type="number" min="1" max="1000" step="1" required {...field('openings')} /></div>
          <div><DateField label="Last date to apply" required {...field('last_date')} /></div>
        </div>
      </div>

      <div className="card">
        <h2 className="card-title"><Icon name="chat" />Questions and test <span className="tag">Optional</span></h2>
        <p className="mute">Ask up to five things that a resume does not say. Applicants answer them when they apply.</p>
        <QuestionsEditor questions={form.questions} onChange={list => c.setField('questions', list)} />
        <label className="pub-switch test-switch">
          <input type="checkbox" role="switch" checked={form.has_test} onChange={e => c.setField('has_test', e.target.checked)} />
          <span className="switch" aria-hidden="true"><i /></span>
          <span>
            <b>Ask applicants to take a skill test</b>
            <small>Ten questions on the must-have skills, 15 minutes, one try. They take it after applying, and you see the result and how often they left the page.</small>
          </span>
        </label>
      </div>

      <Err m={c.err} />
      <Progress on={c.busy} />
      <div className="action-bar">
        <button className="btn big" disabled={c.busy}>{id ? 'Save changes' : 'Post this job'}</button>
        <button type="button" className="btn ghost big" onClick={() => go('postings', id)}>Cancel</button>
      </div>
      {id && <p className="mute small">If you change the skills, every applicant gets a new score.</p>}
    </form>
  );
}
