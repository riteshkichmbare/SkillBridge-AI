import { useEffect, useState } from 'react';
import { authModel, takeLoginError } from '../models/authModel';
import { useTask } from './useTask';

// Modes: login, signup, forgot (reset email), code (the authenticator app's code after the password).
export function useAuthController({ onIn, initialMode = 'login' }) {
  const [mode, setMode] = useState(initialMode);
  const [form, setForm] = useState({ email: '', password: '', code: '' });
  const [backup, setBackup] = useState(false);
  const [msg, setMsg] = useState('');
  const [providers, setProviders] = useState({ google: false, github: false });
  const { busy, err, run, setErr } = useTask();

  useEffect(() => {
    setErr(takeLoginError());
    authModel.providers().then(setProviders);
  }, [setErr]);

  const setField = (name, value) => setForm({ ...form, [name]: value });

  const changeMode = next => {
    setMode(next);
    setMsg('');
    setErr('');
  };

  const submit = () => run(async () => {
    if (mode === 'forgot') {
      await authModel.forgotPassword(form.email);
      setMsg('If that email has an account, a reset link is on its way. It works once and expires in 30 minutes.');
      return;
    }
    if (mode === 'code') {
      onIn(await authModel.verifyCode(form.code, backup));
      return;
    }
    if (mode === 'signup') {
      const { user, detail } = await authModel.signup(form.email, form.password);
      if (user) return onIn(user);
      changeMode('login');
      setMsg(detail);
      return;
    }
    const { user, twoFactor } = await authModel.login(form.email, form.password);
    if (twoFactor) {
      changeMode('code');
      return;
    }
    onIn(user);
  });

  const socialLogin = provider => run(() => authModel.socialLogin(provider));

  return { mode, setMode: changeMode, form, setField, backup, setBackup, msg, providers, busy, err, submit, socialLogin };
}
