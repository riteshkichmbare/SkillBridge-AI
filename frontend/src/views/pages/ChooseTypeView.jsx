import { useState } from 'react';
import { useTask } from '../../controllers/useTask';
import { authModel } from '../../models/authModel';
import AccountTypes from '../components/AccountTypes';
import Logo from '../components/Logo';
import { Err, Progress } from '../components/ui';

/** For someone new from Google or GitHub: are they looking for a job, or hiring? */
export default function ChooseTypeView({ user, onChosen, onLogout }) {
  const [type, setType] = useState(authModel.rememberedType);
  const { busy, err, run } = useTask();
  const save = e => {
    e.preventDefault();
    run(async () => onChosen(await authModel.chooseType(type)));
  };

  return (
    <main className="auth choose-type">
      <Logo />
      <h1>Welcome to SkillSetu</h1>
      <p className="mute">You are logged in as {user.email}.</p>
      <form className="card auth-card" onSubmit={save}>
        <AccountTypes value={type} onChange={setType} />
        <Err m={err} />
        <Progress on={busy} />
        <button className="btn wide" disabled={busy}>Continue</button>
        <p className="auth-links"><button type="button" className="link" onClick={onLogout}>Log out</button></p>
      </form>
    </main>
  );
}
