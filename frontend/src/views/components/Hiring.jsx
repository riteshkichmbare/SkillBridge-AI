// Pieces that the job pages of both portals share.
import { hiringModel } from '../../models/hiringModel';
import Icon from './Icon';
import { VerifiedTag } from './SkillBadges';

const count = (n, one, many) => `${n} ${n === 1 ? one : many}`;

/** The company's logo, or the first letter of its name. */
export function CompanyLogo({ name, logo }) {
  return logo
    ? <img className="job-logo co-logo" src={logo} alt="" />
    : <span className="job-logo" aria-hidden="true">{(name?.[0] || '?').toUpperCase()}</span>;
}

/** Says if the SkillSetu team has checked the company. */
export const CompanyCheck = ({ verified }) => (verified
  ? <span className="tag co-ok"><Icon name="shield" size={14} />Verified company</span>
  : <span className="tag co-new" title="The SkillSetu team has not checked this company yet">Not verified</span>);

export const StageChip = ({ stage, text }) => <span className={`tag st ${hiringModel.stageTone(stage)}`}>{text || hiringModel.stage(stage)}</span>;

/** Place, pay, last date and so on, in one line. */
export function JobFacts({ job, more = false }) {
  const facts = [
    ['briefcase', hiringModel.type(job.type)],
    ['pin', hiringModel.place(job)],
    ['rupee', hiringModel.pay(job)],
    ['trend', hiringModel.experience(job.experience)],
    more && job.education && ['book', job.education],
    more && ['users', count(job.openings, 'opening', 'openings')],
    ['calendar', `Apply by ${hiringModel.date(job.last_date)}`],
  ].filter(Boolean);
  return <ul className="job-facts">{facts.map(([icon, text]) => <li key={icon}><Icon name={icon} size={16} />{text}</li>)}</ul>;
}

/** Each skill of the job, with how it is covered and the proof for it. */
export function SkillFit({ details }) {
  return (
    <ul className="fit">
      {details.map(d => {
        const [tone, text] = hiringModel.skillState(d);
        return (
          <li key={d.skill}>
            <span className={`fit-mark ${tone}`} aria-hidden="true"><Icon name={tone === 'bad' ? 'x' : 'check'} size={14} /></span>
            <span className="grow">
              <b>{d.skill}</b> <span className="mute small">{d.importance === 'required' ? 'must have' : 'nice to have'}</span>
              {d.verified && <> <VerifiedTag percent={d.verified} /></>}
              {d.value === 1 && d.evidence && <span className="fit-proof">{d.evidence}</span>}
            </span>
            <span className={`fit-state ${tone}`}>{text}</span>
          </li>
        );
      })}
    </ul>
  );
}

const STEPS = ['applied', 'shortlisted', 'interview', 'selected'];

/** How far an application is. After a "no" it shows only that. */
export function StageTracker({ stage }) {
  if (stage === 'rejected') return <p className="st-no"><Icon name="x" size={16} />Not selected this time</p>;
  const at = STEPS.indexOf(stage);
  return (
    <ol className="stepper st-steps" aria-label="Stage">
      {STEPS.map((step, i) => (
        <li key={step} className={i < at || stage === 'selected' ? 'done' : i === at ? 'now' : ''} aria-current={i === at ? 'step' : undefined}>
          <span className="dot">{i < at || stage === 'selected' ? <Icon name="check" size={14} /> : i + 1}</span>{hiringModel.stage(step)}
        </li>
      ))}
    </ol>
  );
}
