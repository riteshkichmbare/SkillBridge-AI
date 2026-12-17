/* Live previews beside the forms: what job seekers will see, updated while the recruiter types. */
import { hiringModel } from '../../models/hiringModel';
import { CompanyLogo } from '../components/Hiring';
import Icon from '../components/Icon';

const number = value => (value === '' || value === null || value === undefined ? null : Number(value));
const excerpt = (text, size) => (text.length > size ? `${text.slice(0, size).trimEnd()}…` : text);

/** A job as it shows up in the job list of a job seeker. */
export function JobPreview({ form, company }) {
  const facts = [
    ['briefcase', hiringModel.type(form.type)],
    ['pin', hiringModel.place(form)],
    ['rupee', hiringModel.pay({ ...form, pay_min: number(form.pay_min), pay_max: number(form.pay_max) })],
    ['trend', hiringModel.experience(form.experience)],
    form.last_date && ['calendar', `Apply by ${hiringModel.date(form.last_date)}`],
  ].filter(Boolean);
  return (
    <aside className="preview" aria-label="Preview for job seekers">
      <p className="preview-note"><Icon name="search" size={16} />How job seekers see it</p>
      <div className="preview-card">
        <div className="preview-top">
          <CompanyLogo name={company.name} logo={company.logo} />
          <div><b className="preview-title">{form.title.trim() || 'Job title'}</b><span>{company.name}</span></div>
        </div>
        <ul className="job-facts">{facts.map(([icon, text]) => <li key={icon}><Icon name={icon} size={16} />{text}</li>)}</ul>
        {!!form.skills.length && (
          <p className="preview-skills">{form.skills.map(s => <span key={s.name} className={`tag ${s.importance === 'required' ? 'must' : ''}`}>{s.name}</span>)}</p>
        )}
        <p className="preview-text">{excerpt(form.description.trim(), 170) || 'The first lines of the description show here.'}</p>
      </div>
      <p className="mute small">Skills in dark blue are must-haves. Job seekers see their match score for this job before they apply.</p>
    </aside>
  );
}

/** The company box that job seekers see on each job. */
export function CompanyPreview({ form }) {
  const line = [form.industry.trim(), hiringModel.size(form.size), form.city.trim()].filter(Boolean).join(', ');
  return (
    <aside className="preview" aria-label="Preview for job seekers">
      <p className="preview-note"><Icon name="search" size={16} />How job seekers see it</p>
      <div className="preview-card">
        <div className="preview-top">
          <CompanyLogo name={form.name} logo={form.logo} />
          <div><b className="preview-title">{form.name.trim() || 'Company name'}</b><span>{line || 'Industry, size and city'}</span></div>
        </div>
        <p className="preview-text">{excerpt(form.about.trim(), 260) || 'What you do and who you work with shows here.'}</p>
        {form.website.trim() && <p className="preview-link"><Icon name="link" size={16} />{form.website.trim().replace(/^https?:\/\//, '')}</p>}
      </div>
      <p className="mute small">Your name, job title and work email show only to applicants you shortlist.</p>
    </aside>
  );
}
