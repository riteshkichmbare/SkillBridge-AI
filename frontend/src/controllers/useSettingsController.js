import { useEffect, useState } from 'react';
import { authModel } from '../models/authModel';
import { notificationModel } from '../models/notificationModel';
import { toast } from './toast';
import { useTask } from './useTask';

// Settings: notification emails, job alerts and deleting the account. The career goal is edited on Your profile.
export function useSettingsController({ onOut }) {
  const [confirming, setConfirming] = useState(false);
  // null while loading, or when it could not be loaded.
  const [byEmail, setByEmail] = useState(null);
  const [jobAlerts, setJobAlerts] = useState(null);
  const { err, run } = useTask();
  const email = useTask();

  useEffect(() => {
    let live = true;
    notificationModel.load().then(
      settings => { if (live) { setByEmail(settings.byEmail); setJobAlerts(settings.jobAlerts); } },
      () => { if (live) email.setErr('Could not load this setting. Refresh the page to try again.'); },
    );
    return () => { live = false; };
  }, []);

  const changeByEmail = on => email.run(async () => {
    const saved = await notificationModel.setByEmail(on);
    setByEmail(saved.byEmail);
    toast(saved.byEmail ? 'Notifications will also come by email.' : 'Notification emails are off.');
  });

  const changeJobAlerts = on => email.run(async () => {
    const saved = await notificationModel.setJobAlerts(on);
    setJobAlerts(saved.jobAlerts);
    toast(saved.jobAlerts ? 'You will get new jobs that match your skills once a week.' : 'Weekly job alerts are off.');
  });

  const deleteAccount = () => run(async () => {
    await authModel.deleteAccount();
    onOut();
  });

  return { confirming, setConfirming, err, deleteAccount, byEmail, jobAlerts, saving: email.busy, emailErr: email.err, changeByEmail, changeJobAlerts };
}
