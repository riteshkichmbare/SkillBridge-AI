import logo from '../../assets/logo-full.webp';
import { Progress } from './ui';

/* Shown while the app starts: the whole logo, with the name. */
export default function Splash() {
  return (
    <div className="splash">
      <img className="splash-logo" src={logo} alt="SkillSetu" width="880" height="382" />
      <Progress on />
    </div>
  );
}
