import { resumeModel } from '../../models/resumeModel';
import Icon from './Icon';
import ScoreRing from './ScoreRing';

/**
 * The resume strength score as a ring, what each part earned, and how to raise it.
 * `before` is the score when the page opened, to show how much the edits improved it.
 */
export default function ResumeStrength({ parsed, before }) {
  const { percent, parts } = resumeModel.strength(parsed);
  const todo = parts.filter(p => p.got < p.max);
  const change = before === undefined ? 0 : percent - before;
  return (
    <section className="card strength" aria-label="Resume strength">
      <h2 className="card-title"><Icon name="bolt" />Resume strength</h2>
      <div className="strength-body">
        <div className="strength-ring">
          <ScoreRing percent={percent} label="Resume strength" />
          {change !== 0 && (
            <p className={`delta ${change > 0 ? 'up' : 'down'}`}>
              <Icon name="trend" size={16} />{change > 0 ? '+' : ''}{change} points since you opened it
            </p>
          )}
          <p className="mute small">Updates as you edit.</p>
        </div>
        <ul className="strength-parts">
          {parts.map(p => (
            <li key={p.label}>
              <span>{p.label}</span>
              <span className="strength-bar" aria-hidden="true"><i style={{ width: `${(p.got / p.max) * 100}%` }} /></span>
              <span className="num ta-right">{p.got}<span className="mute">/{p.max}</span></span>
            </li>
          ))}
        </ul>
      </div>
      {todo.length > 0 && (
        <div className="strength-tips">
          <h3>To raise your score</h3>
          <ul>{todo.map(p => <li key={p.label}><b>+{p.max - p.got}</b> {p.tip}</li>)}</ul>
        </div>
      )}
    </section>
  );
}
