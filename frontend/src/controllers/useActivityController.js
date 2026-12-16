import { useState } from 'react';
import { activityModel } from '../models/activityModel';
import { toast } from './toast';
import { useLoad } from './useLoad';

const FIRST = 6;

// The devices that are logged in and the login history, in Settings.
export function useActivityController() {
  const { data, setData, busy, err, run } = useLoad(activityModel.load);
  const [all, setAll] = useState(false);

  const logOut = (action, done) => run(async () => {
    setData(await action());
    toast(done);
  });

  const history = data?.history ?? [];
  return {
    data, busy, err,
    history: all ? history : history.slice(0, FIRST),
    hidden: all ? 0 : Math.max(0, history.length - FIRST),
    showAll: () => setAll(true),
    logOutDevice: id => logOut(() => activityModel.logOutDevice(id), 'That device is logged out.'),
    logOutOthers: () => logOut(activityModel.logOutOthers, 'All other devices are logged out.'),
  };
}
