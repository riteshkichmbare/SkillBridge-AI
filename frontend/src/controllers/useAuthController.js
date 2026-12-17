import { useEffect, useState } from 'react';
import { authModel, takeLoginError } from '../models/authModel';
import { useTask } from './useTask';

// Modes: login, signup, forgot (reset email), code (the authenticator app's code after the password),
// confirm (the code we emailed to a new account).
export function useAuthController({ onIn, initialMode = 'login' }) {
  const [mode, setMode] = useState(initialMode);
  const [form, setForm] = useState({ email: '', password: '', code: '' });
  const [backup, setBackup] = useState(false);
  // 'signup' or 'login': what sent the code, so a new code is asked for in the same way.
  const [codeFrom, setCodeFrom] = useState('signup');
  // 'seeker' or 'recruiter', chosen when signing up.
  const [accountType, setAccountType] = useState(authModel.rememberedType);
  const [msg, setMsg] = useState('');
  const [providers, setProviders] = useState({ google: false });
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

  // Signs up or logs in. Either one may send a code to the email, which comes next.
  const enter = async how => {
    const { user, twoFactor } = how === 'signup'
      ? await authModel.signup(form.email, form.password, accountType)
      : await authModel.login(form.email, form.password);
    if (user) return onIn(user);
    setField('code', '');
    setCodeFrom(how);
    changeMode(twoFactor ? 'code' : 'confirm');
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
    if (mode === 'confirm') {
      onIn(await authModel.confirmEmail(form.email, form.password, form.code));
      return;
    }
    await enter(mode);
  });

  const newCode = () => run(async () => {
    await enter(codeFrom);
    setMsg('We sent a new code. Only the newest one works.');
  });

  const socialLogin = provider => run(() => {
    if (mode === 'signup') authModel.rememberType(accountType);
    return authModel.socialLogin(provider);
  });

  return { accountType, setAccountType, mode, setMode: changeMode, form, setField, backup, setBackup, msg, providers, busy, err, submit, newCode, socialLogin };
}
