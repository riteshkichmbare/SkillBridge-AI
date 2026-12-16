import { useState } from 'react';
import Icon from './Icon';

// Made-up applicants: [name, match, skills, skills with a Verified badge].
const PEOPLE = [
  ['Asha Verma', 92, ['React', 'SQL', 'Git'], ['React']],
  ['Rohan Mehta', 81, ['React', 'Git'], []],
  ['Fatima Khan', 76, ['React', 'SQL'], ['SQL']],
  ['Karan Patel', 58, ['SQL', 'Git'], []],
];
const FILTERS = ['React', 'SQL', 'Git', 'Verified'];

/** A small working example of a job's applicant list: choosing a filter leaves only the people who have it. */
export default function HiringDemo() {
  const [on, setOn] = useState([]);
  const fits = ([, , skills, verified]) => on.every(f => (f === 'Verified' ? verified.length : skills.includes(f)));
  const shown = PEOPLE.filter(fits);

  return (
    <div className="demo" role="group" aria-label="Try it: filter the applicants of an example job">
      <div className="demo-head">
        <div><h3>Junior web developer</h3><p>Best match first</p></div>
        <p className="demo-count" role="status"><b>{shown.length}</b> of {PEOPLE.length} applicants</p>
      </div>
      <div className="demo-filters">
        <span>Show people with</span>
        {FILTERS.map(f => (
          <button key={f} aria-pressed={on.includes(f)} onClick={() => setOn(list => (list.includes(f) ? list.filter(x => x !== f) : [...list, f]))}>
            {f === 'Verified' ? 'a Verified skill' : f}
          </button>
        ))}
      </div>
      <ul className="demo-list">
        {shown.map(([name, score, skills, verified]) => (
          <li key={name}>
            <span className="demo-who"><b>{name}</b>
              <span className="demo-skills">{skills.map(s => <span key={s} className={verified.includes(s) ? 'ok' : ''}>{verified.includes(s) && <Icon name="badge" size={13} />}{s}</span>)}</span>
            </span>
            <span className="demo-score"><b>{score}%</b><i aria-hidden="true"><i style={{ width: `${score}%` }} /></i></span>
          </li>
        ))}
        {!shown.length && <li className="demo-none">Nobody has all of these. Try one skill fewer.</li>}
      </ul>
    </div>
  );
}
