// Pieces that the job pages of both portals share.
import { hiringModel, REPLIES } from '../../models/hiringModel';
import Icon from './Icon';
import { VerifiedTag } from './SkillBadges';
import { count, tone as toneOf } from './ui';

/** The first letters of an applicant's name in a circle, like "AV" for Asha Verma. */
export const Face = ({ name }) => (
  <span className="face" aria-hidden="true">{name.split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0].toUpperCase()).join('')}</span>
);

/** The company's logo, or the first letter of its name. */
export function CompanyLogo({ name, logo }) {
  return logo
    ? <img className="job-logo co-logo" src={logo} alt="" />
    : <span className="job-logo" aria-hidden="true">{(name?.[0] || '?').toUpperCase()}</span>;
}

/** Says if the company has proved who it is, with a work email on its own website. */
export const CompanyCheck = ({ verified }) => (verified
  ? <span className="tag co-ok" title="The recruiter confirmed a work email on the company website"><Icon name="shield" size={14} />Verified company</span>
  : <span className="tag co-new" title="This company has not proved who it is yet">Not verified</span>);

export const StageChip = ({ stage, text }) => <span className={`tag st ${hiringModel.stageTone(stage)}`}>{text || hiringModel.stage(stage)}</span>;

/** The applicant's reply to an interview. */
export const ReplyTag = ({ reply }) => <span className={`tag st ${REPLIES[reply][0]}`}>{REPLIES[reply][1]}</span>;

export const TestTag = ({ test }) => test && <span className={`tag st ${toneOf(test.percent)}`}>Skill test {test.percent}%</span>;

/** An answer to a question of the recruiter. One they did not hope for is marked. */
export const Answer = ({ type, answer, fits }) => (
  <span className="answer">{type === 'yesno' ? (answer === 'yes' ? 'Yes' : 'No') : answer}{fits !== null && <span className={`fit-state ${fits ? 'good' : 'warn'}`}>{fits ? 'As hoped' : 'Not as hoped'}</span>}</span>
);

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

/** The recruiter's reason and message about the decision. */
export const Told = ({ decision: { reason, message }, title }) => (
  <div className="told">
    <p className="told-title">{title}</p>
    {reason && <p><b>{reason}</b></p>}
    {message && <p className="keep-lines">{message}</p>}
  </div>
);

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
