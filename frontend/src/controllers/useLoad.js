import { useEffect, useState } from 'react';
import { useTask } from './useTask';

/** Loads the data of a page once, when it opens. `data` is null until then; `run` is for the page's other actions. */
export function useLoad(load) {
  const [data, setData] = useState(null);
  const task = useTask(true);
  useEffect(() => {
    let live = true;
    task.run(async () => {
      const loaded = await load();
      if (live) setData(loaded);
    });
    return () => { live = false; };
    // Once per page: a page for another item is a new component, with its own key.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return { data, setData, ...task };
}
