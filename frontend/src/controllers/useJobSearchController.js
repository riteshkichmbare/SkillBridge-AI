import { useState } from 'react';
import { jobSearchModel } from '../models/jobSearchModel';
import { useTask } from './useTask';

export function useJobSearchController({ prefs }) {
  const [role, setRole] = useState(prefs?.role || '');
  const [beginner, setBeginner] = useState(true);
  // null = not searched yet.
  const [jobs, setJobs] = useState(null);
  const { busy, err, run } = useTask();

  const search = () => run(async () => {
    setJobs(null);
    setJobs(await jobSearchModel.search(role, beginner));
  });

  return {
    role, setRole, beginner, setBeginner, jobs, busy, err, search,
    siteLinks: role.trim() ? jobSearchModel.siteLinks(role) : [],
  };
}
