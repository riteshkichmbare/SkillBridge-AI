import { useId, useState } from 'react';
import { builderModel, TEMPLATES } from '../../models/builderModel';
import Icon from './Icon';
import { Err, Field, Progress } from './ui';

function Area({ label, hint, ...props }) {
  const id = useId();
  return (
    <>
      <label htmlFor={id}>{label}</label>
      <textarea id={id} aria-describedby={hint ? `${id}-hint` : undefined} {...props} />
      {hint && <p id={`${id}-hint`} className="mute small rb-hint">{hint}</p>}
    </>
  );
}

/** A button that asks the AI, then shows its suggestion to take or leave. */
function Suggest({ c, id, label, disabled, onAsk, onUse }) {
  const mine = c.askedFor === id;
  const use = () => {
    onUse(c.suggestion);
    c.dismiss();
  };
  return (
    <div className="rb-ai">
      <button type="button" className="btn soft" disabled={disabled || c.asking.busy} onClick={onAsk}>
        <Icon name="spark" size={17} />{mine && c.asking.busy ? 'Writing…' : label}
      </button>
      {mine && <Progress on={c.asking.busy} />}
      {mine && <Err m={c.asking.err} />}
      {mine && c.suggestion && (
        <div className="rb-suggestion" role="status">
          <p className="rb-suggestion-title">Suggestion</p>
          <p className="rb-suggestion-text">{c.suggestion}</p>
          <p className="mute small">Use it only if every word is true.</p>
          <div className="row">
            <button type="button" className="btn" onClick={use}>Use this</button>
            <button type="button" className="btn ghost" onClick={c.dismiss}>Keep mine</button>
          </div>
        </div>
      )}
    </div>
  );
}

/** The photo for the designed templates: add, change or remove it. */
function PhotoPicker({ c }) {
  const [err, setErr] = useState('');
  const { photo } = c.content;
  const shown = TEMPLATES.find(t => t.id === c.draft.template)?.design;
  const choose = async file => {
    if (!file) return;
    setErr('');
    try {
      c.set({ photo: await builderModel.photoFromFile(file) });
    } catch (error) {
      setErr(error.message);
    }
  };
  return (
    <div className="rb-photo">
      {photo ? <img src={photo} alt="Your photo" /> : <span className="rb-photo-empty"><Icon name="user" size={26} /></span>}
      <div>
        <div className="row">
          <label className="btn ghost small-btn file-btn">
            {photo ? 'Change photo' : 'Add a photo (optional)'}
            <input className="sr-only" type="file" accept="image/png,image/jpeg,image/webp" onChange={e => { choose(e.target.files[0]); e.target.value = ''; }} />
          </label>
          {photo && <button type="button" className="link" onClick={() => c.set({ photo: '' })}>Remove</button>}
        </div>
        <p className="mute small">
          {shown || !photo
            ? 'Shown on the Designed templates. Job sites that scan resumes skip photos.'
            : 'This template leaves the photo out. Choose a Designed template to show it.'}
        </p>
        <Err m={err} />
      </div>
    </div>
  );
}

/** A list of entries, each with its own fields and buttons to move or remove it. */
function Entries({ c, section, one, max, children }) {
  const list = c.content[section];
  const what = one.toLowerCase();
  const remove = (item, i) => {
    if (builderModel.isEmptyItem(item) || window.confirm(`Remove ${what} ${i + 1}?`)) c.removeItem(section, i);
  };
  return (
    <>
      {list.map((item, i) => (
        <fieldset className="rb-entry" key={i}>
          <legend>{one} {i + 1}</legend>
          <div className="rb-entry-tools">
            <button type="button" className="icon-btn rb-up" aria-label={`Move ${what} ${i + 1} up`} title="Move up" disabled={i === 0} onClick={() => c.moveItem(section, i, -1)}><Icon name="arrow" size={17} /></button>
            <button type="button" className="icon-btn rb-down" aria-label={`Move ${what} ${i + 1} down`} title="Move down" disabled={i === list.length - 1} onClick={() => c.moveItem(section, i, 1)}><Icon name="arrow" size={17} /></button>
            <button type="button" className="icon-btn" aria-label={`Remove ${what} ${i + 1}`} title="Remove" onClick={() => remove(item, i)}><Icon name="trash" size={17} /></button>
          </div>
          {children(item, i, key => ({ value: item[key], onChange: e => c.setItem(section, i, { [key]: e.target.value }) }))}
        </fieldset>
      ))}
      {list.length < max && (
        <button type="button" className="btn ghost rb-add" onClick={() => c.addItem(section)}>
          <Icon name="plus" size={18} />{list.length ? `Add another ${what}` : `Add a ${what}`}
        </button>
      )}
    </>
  );
}

const Dates = ({ bind, start, end }) => (
  <div className="grid-2">
    <div><Field label="Start" placeholder={start} maxLength={30} {...bind('start')} /></div>
    <div><Field label="End" placeholder={end} maxLength={30} {...bind('end')} /></div>
  </div>
);

function Skills({ c }) {
  const [typed, setTyped] = useState('');
  const { skills } = c.content;
  const add = () => {
    if (!typed.trim()) return;
    c.set({ skills: builderModel.addSkills(skills, typed) });
    setTyped('');
  };
  const onKeyDown = e => {
    if (e.key !== 'Enter' && e.key !== ',') return;
    e.preventDefault();
    add();
  };
  return (
    <>
      <Field label="Add a skill" placeholder="Type a skill and press Enter" maxLength={1000} value={typed} onChange={e => setTyped(e.target.value)} onKeyDown={onKeyDown} onBlur={add} />
      <p className="mute small rb-hint">You can paste a list with commas. Add only skills you can talk about in an interview.</p>
      {!!skills.length && (
        <ul className="rb-skills" aria-label="Your skills">
          {skills.map(s => (
            <li key={s}>{s}<button type="button" aria-label={`Remove ${s}`} onClick={() => c.set({ skills: skills.filter(x => x !== s) })}><Icon name="x" size={14} /></button></li>
          ))}
        </ul>
      )}
    </>
  );
}

const TITLES = {
  contact: ['How can they reach you?', 'This goes at the top of the page.'],
  summary: ['Who are you, in two lines?', 'The first thing people read. Say what you can do and the work you want.'],
  education: ['What have you studied?', 'Put the newest course first.'],
  experience: ['Where have you worked?', 'Internships, part-time jobs and volunteering count. No experience yet? Skip this step.'],
  projects: ['What have you built?', 'For a first job, projects matter most. College projects count.'],
  skills: ['What can you do?', 'Put the skills the job asks for first.'],
  extras: ['Anything else?', 'Every part here is optional.'],
};

/* The form of one step. `c` is the editor's controller. */
export default function BuilderForm({ c }) {
  const { content, set, step } = c;
  const bind = key => ({ value: content[key], onChange: e => set({ [key]: e.target.value }) });
  const [title, sub] = TITLES[step];

  return (
    <>
      <h2>{title}</h2>
      <p className="mute rb-sub">{sub}</p>
      {step === 'contact' && (
        <>
          <PhotoPicker c={c} />
          <Field label="Full name" autoComplete="name" maxLength={100} placeholder="Asha Verma" {...bind('name')} />
          <Field label="Job title you want" maxLength={120} placeholder="Junior web developer" {...bind('headline')} />
          <div className="grid-2">
            <div><Field label="Email" type="email" autoComplete="email" maxLength={320} {...bind('email')} /></div>
            <div><Field label="Phone" type="tel" autoComplete="tel" maxLength={30} placeholder="+91 98765 43210" {...bind('phone')} /></div>
            <div><Field label="City" maxLength={100} placeholder="Nadiad, Gujarat" {...bind('city')} /></div>
            <div><Field label="LinkedIn" maxLength={300} placeholder="linkedin.com/in/your-name" {...bind('linkedin')} /></div>
            <div><Field label="GitHub" maxLength={300} placeholder="github.com/your-name" {...bind('github')} /></div>
            <div><Field label="Website" maxLength={300} placeholder="your-site.com" {...bind('portfolio')} /></div>
          </div>
        </>
      )}
      {step === 'summary' && (
        <>
          <Area label="Summary" rows={6} maxLength={1000} placeholder="BCA student who builds web apps with React and Node.js. Looking for a first developer role." {...bind('summary')} />
          <Suggest c={c} id="summary" label="Write it for me" onAsk={c.suggestSummary} onUse={summary => set({ summary })} />
          <p className="mute small">The AI uses your education, jobs, projects and skills, so fill those in first. Your name and contact details are not sent.</p>
        </>
      )}
      {step === 'education' && (
        <Entries c={c} section="education" one="Course" max={10}>
          {(item, i, b) => (
            <>
              <Field label="Degree or course" maxLength={300} placeholder="Bachelor of Computer Applications (BCA)" {...b('degree')} />
              <Field label="College or school" maxLength={200} placeholder="Dharmsinh Desai University" {...b('school')} />
              <Dates bind={b} start="2024" end="2027" />
              <Field label="Result (optional)" placeholder="CGPA 8.4" maxLength={200} {...b('note')} />
            </>
          )}
        </Entries>
      )}
      {step === 'experience' && (
        <Entries c={c} section="experience" one="Job" max={15}>
          {(item, i, b) => (
            <>
              <div className="grid-2">
                <div><Field label="Role" maxLength={150} placeholder="Web intern" {...b('role')} /></div>
                <div><Field label="Company" maxLength={150} placeholder="Example Labs" {...b('org')} /></div>
              </div>
              <Dates bind={b} start="Jun 2026" end="Aug 2026, or Present" />
              <Area label="What you did" rows={5} maxLength={2000} hint="One point per line. Start with an action, like Built or Designed." {...b('details')} />
              <Suggest c={c} id={`experience-${i}`} label="Improve the wording" disabled={!item.details.trim()} onAsk={() => c.suggestPoints('experience', i)} onUse={details => c.setItem('experience', i, { details })} />
            </>
          )}
        </Entries>
      )}
      {step === 'projects' && (
        <Entries c={c} section="projects" one="Project" max={15}>
          {(item, i, b) => (
            <>
              <Field label="Project name" maxLength={150} placeholder="Library management system" {...b('name')} />
              <Field label="Built with" maxLength={200} placeholder="React, Node.js, MySQL" {...b('tools')} />
              <Field label="Link (optional)" maxLength={300} placeholder="github.com/your-name/project" {...b('link')} />
              <Area label="What you made" rows={5} maxLength={2000} hint="One point per line. Say what it does and who used it." {...b('details')} />
              <Suggest c={c} id={`projects-${i}`} label="Improve the wording" disabled={!item.details.trim()} onAsk={() => c.suggestPoints('projects', i)} onUse={details => c.setItem('projects', i, { details })} />
            </>
          )}
        </Entries>
      )}
      {step === 'skills' && <Skills c={c} />}
      {step === 'extras' && (
        <>
          <Entries c={c} section="certificates" one="Certificate" max={15}>
            {(item, i, b) => (
              <>
                <Field label="Name of the certificate" maxLength={200} placeholder="Python for Everybody" {...b('name')} />
                <div className="grid-2">
                  <div><Field label="Given by" maxLength={150} placeholder="Coursera" {...b('issuer')} /></div>
                  <div><Field label="Year" maxLength={30} placeholder="2026" {...b('year')} /></div>
                </div>
              </>
            )}
          </Entries>
          <Area label="Achievements" rows={4} maxLength={1500} placeholder="Won 2nd place in the college hackathon" hint="One per line." {...bind('achievements')} />
          <Field label="Languages you speak" maxLength={200} placeholder="English, Hindi, Gujarati" {...bind('languages')} />
        </>
      )}
    </>
  );
}
