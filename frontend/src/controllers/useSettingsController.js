import { useState } from 'react';
import { authModel } from '../models/authModel';
import { useTask } from './useTask';

// Settings: deleting the account. The career goal is edited on Your profile.
export function useSettingsController({ onOut }) {
  const [confirming, setConfirming] = useState(false);
  const { err, run } = useTask();

  const deleteAccount = () => run(async () => {
    await authModel.deleteAccount();
    onOut();
  });

  return { confirming, setConfirming, err, deleteAccount };
}
