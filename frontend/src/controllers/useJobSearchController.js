import { useEffect, useState } from 'react';
import { jobSearchModel } from '../models/jobSearchModel';
import { useTask } from './useTask';

export function useJobSearchController({ prefs }) {
  // A search from the footer or a notification fills in the role and runs straight away.
  const [started] = useState(() => jobSearchModel.takePending());
  const [role, setRole] = useState(started || prefs?.role || '');
  const [beginner, setBeginner] = useState(true);
  const [place, setPlace] = useState('');
  // null = not searched yet.
  const [jobs, setJobs] = useState(null);
  const { busy, err, run } = useTask();

  const search = () => run(async () => {
    setJobs(null);
    setJobs(await jobSearchModel.search(role, beginner));
  });

  useEffect(() => {
    if (started) search();
  }, []);

  return {
    role, setRole, beginner, setBeginner, place, setPlace, jobs, busy, err, search,
    // A city or state: the jobs found here are still remote, so say so and point to sites that search there.
    city: place.trim() && !jobSearchModel.isRemote(place) ? place.trim() : '',
    siteLinks: role.trim() ? jobSearchModel.siteLinks(role, place) : [],
  };
}
