import { useState } from 'react';

// A made-up job and student. `has` is what the student can do already.
const SKILLS = [['HTML', true], ['CSS', true], ['JavaScript', true], ['React', false], ['Git', false], ['SQL', false]];
const MISSING = SKILLS.filter(([, has]) => !has).map(([skill]) => skill);

/** Where a plank hangs from the main cable, for a drawing that is 600 wide and 100 high. */
const cableAt = x => 2 * (x / 600) * (1 - x / 600) * 162;

/**
 * The picture at the top of the home page: "setu" means bridge, and every plank is a skill the job asks for.
 * Choosing a gap learns that skill. The score goes up, and the student walks as far as the bridge reaches.
 */
export default function SkillBridge() {
  const [learned, setLearned] = useState([]);
  const solid = SKILLS.map(([skill, has]) => has || learned.includes(skill));
  const count = solid.filter(Boolean).length;
  const gap = solid.indexOf(false);
  const at = gap === -1 ? SKILLS.length : gap;
  const done = at === SKILLS.length;
  const place = done ? 'calc(100% + 34px)' : `${((at - 0.5) / SKILLS.length) * 100}%`;
  const toggle = skill => setLearned(list => (list.includes(skill) ? list.filter(s => s !== skill) : [...list, skill]));

  return (
    <div className="bridge" role="group" aria-label="Try it: fill the skill gaps between Asha and the job">
      <div className="br-bank left" aria-hidden="true">
        <svg className="br-stay" viewBox="0 0 100 100" preserveAspectRatio="none"><path d="M100 0 0 100" /></svg>
        <College />
      </div>

      <div className="br-span">
        <i className="br-tower" aria-hidden="true" /><i className="br-tower end" aria-hidden="true" />
        <svg className="br-cables" viewBox="0 0 600 100" preserveAspectRatio="none" aria-hidden="true">
          <path className="main" d="M0 0 Q300 162 600 0" />
          {SKILLS.map(([skill], i) => <path key={skill} className={solid[i] ? '' : 'loose'} d={`M${i * 100 + 50} ${cableAt(i * 100 + 50)} V100`} />)}
        </svg>
        <p className="br-score"><b>{Math.round((count / SKILLS.length) * 100)}%</b><span>match for Junior web developer</span></p>
        <ul className="br-deck">
          {SKILLS.map(([skill, has], i) => (
            <li key={skill} style={{ '--i': i }}>
              {has ? <span className="plank">{skill}</span> : (
                <button className={`plank ${solid[i] ? 'new' : 'gap'}`} aria-pressed={solid[i]} aria-label={`Learn ${skill}`} onClick={() => toggle(skill)}>
                  {!solid[i] && <i aria-hidden="true">+</i>}{skill}
                </button>
              )}
            </li>
          ))}
        </ul>
        <div className="br-walker" style={{ left: place }} aria-hidden="true"><span>Asha</span><Walker key={at} /></div>
      </div>

      <div className="br-bank right" aria-hidden="true">
        <svg className="br-stay" viewBox="0 0 100 100" preserveAspectRatio="none"><path d="M0 0 100 100" /></svg>
        <Office />
      </div>

      <div className="br-note">
        <p role="status">{done
          ? <><b>Asha made it across.</b> Every skill this job asks for is there.</>
          : <><b>Asha has {count} of the 6 skills this job asks for.</b> Choose a gap to learn it.</>}</p>
        {done && <button className="br-again" onClick={() => setLearned(list => list.filter(s => !MISSING.includes(s)))}>Start again</button>}
      </div>
    </div>
  );
}

function Walker() {
  return (
    <svg viewBox="0 0 40 72" width="40" height="72">
      <path className="leg back" d="M20 42 16 69" /><path className="leg" d="M20 42 25 69" />
      <rect x="7" y="21" width="11" height="19" rx="5" fill="#1f4fbf" />
      <rect x="13" y="18" width="15" height="27" rx="7" fill="#f4a72c" />
      <path className="arm" d="M21 25 28 37" />
      <circle cx="21" cy="10" r="7.5" fill="#c98a5e" />
      <path d="M13 11C11 2 24-1 28 6c-5 0-8 1-9 4-1 4-3 5-5 10-4-2-3-6-1-9Z" fill="#0c1f4d" />
    </svg>
  );
}

function College() {
  return (
    <svg className="br-building" viewBox="0 0 150 120">
      <path d="M75 4v22" stroke="#0c1f4d" strokeWidth="2.5" /><path d="M76 4h20l-5 6 5 6H76Z" fill="#f4a72c" />
      <path d="M33 54 75 24l42 30Z" fill="#1f4fbf" /><rect x="8" y="54" width="134" height="66" fill="#fff" />
      <rect x="8" y="54" width="134" height="7" fill="#1f4fbf" opacity=".25" /><circle cx="75" cy="43" r="6" fill="#fff" />
      <g fill="#b9cdf6"><rect x="20" y="72" width="14" height="18" /><rect x="43" y="72" width="14" height="18" /><rect x="93" y="72" width="14" height="18" /><rect x="116" y="72" width="14" height="18" /></g>
      <path d="M65 120V90a10 10 0 0 1 20 0v30Z" fill="#0c1f4d" />
    </svg>
  );
}

function Office() {
  const rows = [0, 1, 2, 3, 4];
  return (
    <svg className="br-building office" viewBox="0 0 150 190">
      <rect x="84" y="62" width="58" height="128" fill="#5d86dd" /><rect x="10" y="14" width="86" height="176" fill="#0c1f4d" />
      {rows.map(r => [0, 1, 2].map(c => <rect key={`${r}${c}`} x={22 + c * 23} y={28 + r * 25} width="15" height="15" fill={(r * 3 + c) % 4 === 1 ? '#f4a72c' : '#b9cdf6'} />))}
      {rows.slice(1).map(r => <rect key={r} x="106" y={52 + r * 25} width="26" height="10" fill="#dbe7fd" />)}
      <rect x="41" y="158" width="24" height="32" fill="#fff" />
    </svg>
  );
}
