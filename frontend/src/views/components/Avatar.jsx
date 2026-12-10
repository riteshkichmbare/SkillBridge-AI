import { displayName } from '../../models/authModel';

/** The user's photo, or the first letter of their name on a blue circle. */
export default function Avatar({ user, className = '' }) {
  const name = displayName(user);
  return user?.image
    ? <img className={`avatar-img ${className}`} src={user.image} alt="" />
    : <span className={`avatar-letter ${className}`} aria-hidden="true">{(name[0] || '?').toUpperCase()}</span>;
}
