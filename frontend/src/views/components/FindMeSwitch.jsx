import { useVisibilityController } from '../../controllers/useOpeningsController';
import Icon from './Icon';
import { Err } from './ui';

/** Lets companies find this job seeker for jobs that fit. They see the skills, never the name. */
export default function FindMeSwitch() {
  const { open, busy, err, change } = useVisibilityController();
  if (open === null) return null;
  return (
    <>
      <label className="pub-switch find-me">
        <input type="checkbox" role="switch" checked={open} disabled={busy} onChange={e => change(e.target.checked)} />
        <span className="switch" aria-hidden="true"><i /></span>
        <span>
          <b>Let companies find me</b>
          <small>
            {open ? 'On. ' : 'Off. '}
            Companies see only how your skills fit their job: no name, contact details or resume. They can invite you, and learn who you are only if you apply.
          </small>
        </span>
      </label>
      <Err m={err} />
    </>
  );
}

/** A reminder while the switch is off. Once it is on, or not known yet, nothing shows. */
export function FindMeNote({ go }) {
  const { open } = useVisibilityController();
  if (open !== false) return null;
  return (
    <div className="find-note">
      <Icon name="bell" size={20} />
      <p><b>Companies cannot find you yet.</b> Turn on “Let companies find me” in Settings to get invitations for jobs that fit. They do not see your name.</p>
      <button className="btn ghost small-btn" onClick={() => go('settings')}>Open Settings</button>
    </div>
  );
}
