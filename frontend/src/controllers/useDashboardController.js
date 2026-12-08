import { useEffect, useState } from 'react';
import { dashboardModel } from '../models/dashboardModel';
import { useTask } from './useTask';

export function useDashboardController() {
  const [data, setData] = useState(null);
  const { busy, err, run } = useTask();

  useEffect(() => { run(async () => setData(await dashboardModel.load())); }, []);

  return { data, busy, err };
}
