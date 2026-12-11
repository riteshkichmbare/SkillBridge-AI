import { useEffect, useState } from 'react';
import { publicProfileModel } from '../models/publicProfileModel';
import { useTask } from './useTask';

// The public page at /u/<slug>, which anyone can open without logging in.
export function usePublicProfileController(slug) {
  const [page, setPage] = useState(null);
  const { busy, err, run } = useTask();

  useEffect(() => {
    run(async () => {
      const found = await publicProfileModel.get(slug);
      setPage(found);
      document.title = `${found.name} · SkillBridge AI`;
    });
  }, [slug]);

  return { page, loading: busy || (!page && !err), err };
}
