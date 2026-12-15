import logo from '../../assets/logo-full.png';
import { Progress } from './ui';

/* Shown while the app starts: the whole logo, with the name. */
export default function Splash() {
  return (
    <div className="splash">
      <img className="splash-logo" src={logo} alt="SkillSetu" width="1000" height="434" />
      <Progress on />
    </div>
  );
}
