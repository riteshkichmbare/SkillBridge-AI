import logo from '../../assets/logo.webp';

// Pass alt="" where the name is already written next to the logo, so screen readers say it once.
export default function Logo({ alt = 'SkillSetu' }) {
  return <img className="logo" src={logo} alt={alt} width="240" height="240" />;
}
