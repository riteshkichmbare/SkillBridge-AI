import { useState } from 'react';
import { displayName } from '../../models/authModel';

/**
 * The user's photo, or the first letter of their name on a blue circle.
 * Google refuses profile photos when the browser says which site asks for them, so no referrer is sent.
 * If the photo still fails to load, the letter is shown instead of a broken image.
 */
export default function Avatar({ user, className = '' }) {
  const name = displayName(user);
  const [failed, setFailed] = useState(null);
  const image = user?.image;
  return image && failed !== image
    ? <img className={`avatar-img ${className}`} src={image} alt="" referrerPolicy="no-referrer" onError={() => setFailed(image)} />
    : <span className={`avatar-letter ${className}`} aria-hidden="true">{(name[0] || '?').toUpperCase()}</span>;
}
