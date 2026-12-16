import { useId, useState } from 'react';
import Icon from '../components/Icon';

const LEVELS = [['required', 'Must have'], ['preferred', 'Nice to have']];

/** The skills of a job: chosen from a list of common skills, or typed. */
export default function SkillPicker({ c }) {
  const { typed, setTyped, addSkill, suggestions, form } = c;
  const id = useId();
  // The marked suggestion, or -1 for the text as it was typed.
  const [at, setAt] = useState(-1);
  const [open, setOpen] = useState(false);
  const listed = open && suggestions.length > 0;

  const add = name => { addSkill(name); setAt(-1); };
  const onKeyDown = e => {
    if (e.key === 'Enter' || (e.key === ',' && typed.trim())) {
      // Enter adds the skill. It must not post the job.
      e.preventDefault();
      add(listed && at >= 0 ? suggestions[at].name : typed);
    } else if (listed && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
      e.preventDefault();
      const step = e.key === 'ArrowDown' ? 1 : -1;
      setAt((at + 1 + step + suggestions.length + 1) % (suggestions.length + 1) - 1);
    } else if (e.key === 'Escape' && listed) setOpen(false);
  };

  return (
    <>
      <label htmlFor={id}>Add a skill</label>
      <div className="picker">
        <input
          id={id} role="combobox" autoComplete="off" maxLength={100} placeholder="Type a skill, like JavaScript" value={typed}
          aria-expanded={listed} aria-controls={`${id}-list`} aria-autocomplete="list" aria-activedescendant={listed && at >= 0 ? `${id}-${at}` : undefined}
          onChange={e => { setTyped(e.target.value); setAt(-1); setOpen(true); }} onFocus={() => setOpen(true)} onBlur={() => setOpen(false)} onKeyDown={onKeyDown}
        />
        <button type="button" className="btn ghost" disabled={!typed.trim()} onClick={() => add(typed)}><Icon name="plus" size={18} />Add</button>
        {listed && (
          <ul id={`${id}-list`} role="listbox" aria-label="Common skills" className="picker-list">
            {suggestions.map((s, i) => (
              // Pressing must not move the focus out of the box, which would close the list first.
              <li key={s.name} id={`${id}-${i}`} role="option" aria-selected={i === at} onMouseDown={e => e.preventDefault()} onClick={() => add(s.name)}>
                <b>{s.name}</b>{s.also[0] && <span className="mute small">also {s.also.slice(0, 2).join(', ')}</span>}
              </li>
            ))}
          </ul>
        )}
      </div>

      {form.skills.length ? (
        <ul className="picked">
          {form.skills.map((s, i) => (
            <li key={s.name}>
              <b className="grow">{s.name}</b>
              <span className="level" role="group" aria-label={`How important is ${s.name}`}>
                {LEVELS.map(([value, text]) => (
                  <button key={value} type="button" aria-pressed={s.importance === value} onClick={() => c.changeSkill(i, { importance: value })}>{text}</button>
                ))}
              </span>
              <button type="button" className="icon-btn" aria-label={`Remove ${s.name}`} title="Remove" onClick={() => c.removeSkill(i)}><Icon name="x" size={18} /></button>
            </li>
          ))}
        </ul>
      ) : <p className="mute small">No skills yet. Add at least one that applicants must have.</p>}
    </>
  );
}
