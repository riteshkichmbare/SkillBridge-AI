import { useEffect, useState } from 'react';
import { authModel } from '../models/authModel';
import { notificationModel } from '../models/notificationModel';
import { toast } from './toast';
import { useTask } from './useTask';

// Settings: notification emails and deleting the account. The career goal is edited on Your profile.
export function useSettingsController({ onOut }) {
  const [confirming, setConfirming] = useState(false);
  // null while loading, or when it could not be loaded.
  const [byEmail, setByEmail] = useState(null);
  const { err, run } = useTask();
  const email = useTask();

  useEffect(() => {
    let live = true;
    notificationModel.load().then(
      ({ byEmail: on }) => { if (live) setByEmail(on); },
      () => { if (live) email.setErr('Could not load this setting. Refresh the page to try again.'); },
    );
    return () => { live = false; };
  }, []);

  const changeByEmail = on => email.run(async () => {
    const saved = await notificationModel.setByEmail(on);
    setByEmail(saved.byEmail);
    toast(saved.byEmail ? 'Notifications will also come by email.' : 'Notification emails are off.');
  });

  const deleteAccount = () => run(async () => {
    await authModel.deleteAccount();
    onOut();
  });

  return { confirming, setConfirming, err, deleteAccount, byEmail, saving: email.busy, emailErr: email.err, changeByEmail };
}
