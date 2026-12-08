import { useState } from 'react';
import { authModel } from '../models/authModel';
import { useTask } from './useTask';

export function useResetPasswordController() {
  const [password, setPassword] = useState('');
  const [done, setDone] = useState(false);
  const { busy, err, run } = useTask();

  const submit = () => run(async () => {
    const token = new URLSearchParams(window.location.search).get('token') || '';
    await authModel.resetPassword(token, password);
    setDone(true);
  });

  return { password, setPassword, done, busy, err, submit };
}
