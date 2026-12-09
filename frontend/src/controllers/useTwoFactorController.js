import { useState } from 'react';
import { authModel } from '../models/authModel';
import { useTask } from './useTask';

// Steps: idle, password (asked before turning on or off), scan (QR code and backup codes), done.
export function useTwoFactorController({ user, setUser }) {
  const [step, setStep] = useState('idle');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [setup, setSetup] = useState(null);
  const { busy, err, run, setErr } = useTask();

  const begin = () => {
    setStep('password');
    setPassword('');
    setCode('');
    setErr('');
  };

  const cancel = () => {
    setStep('idle');
    setSetup(null);
    setErr('');
  };

  const submitPassword = () => run(async () => {
    if (user.twoFactor) {
      await authModel.disableTwoFactor(password);
      setUser({ ...user, twoFactor: false });
      setStep('idle');
    } else {
      setSetup(await authModel.startTwoFactor(password));
      setStep('scan');
    }
    setPassword('');
  });

  const confirm = () => run(async () => {
    await authModel.confirmTwoFactor(code);
    setUser({ ...user, twoFactor: true });
    setStep('done');
  });

  // The setup key, for typing into the app when the QR code cannot be scanned.
  const secret = setup ? new URL(setup.totpURI).searchParams.get('secret') : '';

  return { step, password, setPassword, code, setCode, setup, secret, busy, err, begin, cancel, submitPassword, confirm };
}
