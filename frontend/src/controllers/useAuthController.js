import { useState } from 'react';
import { authModel } from '../models/authModel';
import { useTask } from './useTask';

export function useAuthController({ onIn, initialMode = 'login' }) {
  const [mode, setMode] = useState(initialMode);
  const [form, setForm] = useState({ email: '', password: '' });
  const [msg, setMsg] = useState('');
  const { busy, err, run } = useTask();

  const setField = (name, value) => setForm({ ...form, [name]: value });

  const submit = () => run(async () => {
    if (mode === 'forgot') {
      await authModel.forgotPassword(form.email);
      setMsg('If that email has an account, a reset link is on its way. It works once and expires in 30 minutes.');
      return;
    }
    const signIn = mode === 'login' ? authModel.login : authModel.signup;
    onIn(await signIn(form.email, form.password));
  });

  return { mode, setMode, form, setField, msg, busy, err, submit };
}
