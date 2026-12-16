import { Chip } from './ui';

const WIDTH = 400;
const HEIGHT = 300;
const RADIUS = 105;
const LONGEST = 15;

const STATUS = { 0: 'missing', 0.5: 'weak', 1: 'strong' };
const short = name => (name.length > LONGEST ? `${name.slice(0, LONGEST - 1).trim()}…` : name);

/**
 * A spider chart of the user's skills against a job's. Each corner is a skill: the outer line is what the
 * job needs, a skill the resume proves. `skills` is [{ skill, level, required }], with level 0, 0.5 or 1.
 * It needs at least 3 skills to have a shape. The list beside it says the same in words.
 */
export default function SkillRadar({ skills }) {
  // Where a level of a skill is drawn. The first skill is at the top, and the rest go clockwise.
  const at = (i, level) => {
    const angle = (i / skills.length) * 2 * Math.PI - Math.PI / 2;
    return { x: WIDTH / 2 + Math.cos(angle) * RADIUS * level, y: HEIGHT / 2 + Math.sin(angle) * RADIUS * level };
  };
  const shape = levelOf => skills.map((s, i) => { const { x, y } = at(i, levelOf(s)); return `${x.toFixed(1)},${y.toFixed(1)}`; }).join(' ');

  return (
    <div className="radar">
      <figure>
        <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} role="img" aria-label="Your skills compared with what the job needs. The list has the same details.">
          <polygon className="radar-grid" points={shape(() => 0.5)} />
          {skills.map(({ skill }, i) => <line key={skill} className="radar-grid" x1={WIDTH / 2} y1={HEIGHT / 2} x2={at(i, 1).x} y2={at(i, 1).y} />)}
          <polygon className="radar-need" points={shape(() => 1)} />
          <polygon className="radar-you" points={shape(s => s.level)} />
          {skills.map((s, i) => {
            const dot = at(i, s.level);
            const label = at(i, 1.14);
            const side = Math.round(label.x - WIDTH / 2);
            return (
              <g key={s.skill}>
                <circle className="radar-dot" cx={dot.x} cy={dot.y} r="5" />
                <text x={label.x} y={label.y} dy=".35em" textAnchor={side > 5 ? 'start' : side < -5 ? 'end' : 'middle'}>{short(s.skill)}</text>
              </g>
            );
          })}
        </svg>
        <figcaption><span className="radar-key you" />You <span className="radar-key need" />What the job needs</figcaption>
      </figure>
      <ul>
        {skills.map(s => (
          <li key={s.skill}>
            <span><b>{s.skill}</b> <span className="mute small">{s.required ? 'Must have' : 'Nice to have'}</span></span>
            <Chip s={STATUS[s.level]} />
          </li>
        ))}
      </ul>
    </div>
  );
}
