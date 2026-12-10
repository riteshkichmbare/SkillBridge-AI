import logo from '../../assets/logo.png';

// Pass alt="" where the name is already written next to the logo, so screen readers say it once.
export default function Logo({ alt = 'SkillBridge AI' }) {
  return <img className="logo" src={logo} alt={alt} width="400" height="400" />;
}
