import { useState } from 'react';
import Icon from './Icon';

// [stage, what the applicant reads, what they can do next, what the company reads]. Keep them true to what the app does.
const STAGES = [
  ['Applied', 'Sent. Acme Software sees your name, skills, projects and answers, but cannot contact you yet.', 'Take the skill test if the job has one, or withdraw.', 'Read the application, the match and the skill test, if the job has one.'],
  ['Shortlisted', 'You are shortlisted. The company can now reach you.', 'Chat with the company and ask your questions.', 'The contact details, the resume file and the chat are open.'],
  ['Interview', 'You have an interview on Tuesday, 12 January, at 11:00 am.', 'Say that you will be there, or ask for another time.', 'You set the time. Asha has confirmed it.'],
  ['Decision', 'You are selected. If it is a no, you see the reason.', 'After a no, plan what to learn for the next job.', 'Select, or reject with a reason that Asha can read.'],
];
const CONTACT = [['mail', 'Email', 'asha@example.com'], ['phone', 'Phone', '+91 98765 43210'], ['resume', 'Resume file', 'asha-verma.pdf'], ['chat', 'Chat', 'Open']];

/** One application as both people see it, stage by stage. Contact details open only after a shortlist. */
export default function BothSides() {
  const [at, setAt] = useState(0);
  const [, seeker, next, company] = STAGES[at];
  const open = at > 0;

  return (
    <>
      <ol className="sides-steps">
        {STAGES.map(([stage], i) => (
          <li key={stage} className={i <= at ? 'on' : ''}>
            <button aria-current={i === at ? 'step' : undefined} onClick={() => setAt(i)}><i aria-hidden="true">{i + 1}</i>{stage}</button>
          </li>
        ))}
      </ol>
      <div className="sides" aria-live="polite">
        <article className="side seeker">
          <h3>Asha sees</h3>
          <div className="side-card">
            <p className="side-title"><b>Junior web developer</b><span>Acme Software, Ahmedabad</span></p>
            <p className="side-bar" aria-hidden="true">{STAGES.map(([stage], i) => <i key={stage} className={i <= at ? 'on' : ''} />)}</p>
            <p className="side-text">{seeker}</p>
            <p className="side-next"><b>What you can do now</b>{next}</p>
          </div>
        </article>
        <article className="side company">
          <h3>Acme Software sees</h3>
          <div className="side-card">
            <p className="side-title"><b>Asha Verma</b><span>92% match, best of 4 applicants</span></p>
            <ul className="side-contact">
              {CONTACT.map(([icon, label, value]) => (
                <li key={label} className={open ? 'open' : ''}><Icon name={open ? icon : 'lock'} size={16} /><span>{label}</span><b>{open ? value : 'Hidden'}</b></li>
              ))}
            </ul>
            <p className="side-text">{company}</p>
          </div>
        </article>
      </div>
    </>
  );
}
