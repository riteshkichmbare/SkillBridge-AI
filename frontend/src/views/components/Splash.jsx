import Logo from './Logo';
import { Progress } from './ui';

/* Shown while the app starts. */
export default function Splash() {
  return (
    <div className="splash">
      <Logo />
      <Progress on />
    </div>
  );
}
