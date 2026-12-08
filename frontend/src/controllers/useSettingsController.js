import { useState } from 'react';
import { authModel, DEFAULT_PREFERENCES } from '../models/authModel';
import { useTask } from './useTask';

export function useSettingsController({ user, setUser, onOut }) {
  const [prefs, setPrefs] = useState(user.preferences || DEFAULT_PREFERENCES);
  const [msg, setMsg] = useState('');
  const [confirming, setConfirming] = useState(false);
  const { err, run } = useTask();

  const setPref = (name, value) => setPrefs({ ...prefs, [name]: value });

  const save = () => run(async () => {
    await authModel.savePreferences(prefs);
    setUser({ ...user, preferences: prefs });
    setMsg('Saved.');
  });

  const deleteAccount = () => run(async () => {
    await authModel.deleteAccount();
    onOut();
  });

  return { prefs, setPref, msg, confirming, setConfirming, err, save, deleteAccount };
}
