import Icon from './Icon';

const TYPES = [
  ['seeker', 'resume', "I'm looking for a job", 'Match your resume, learn and apply.'],
  ['recruiter', 'briefcase', "I'm hiring", 'Post jobs and find people by skill.'],
];

/** The choice between the two portals. One email can be used for only one of them. */
export default function AccountTypes({ value, onChange }) {
  return (
    <fieldset className="acc-types">
      <legend>What brings you here?</legend>
      {TYPES.map(([type, icon, title, text]) => (
        <label key={type} className="acc-type">
          <input type="radio" name="account-type" value={type} checked={value === type} onChange={() => onChange(type)} />
          <Icon name={icon} size={20} />
          <span><b>{title}</b><small>{text}</small></span>
        </label>
      ))}
      <p className="mute small">You cannot change this later. To do both, use a second email.</p>
    </fieldset>
  );
}
