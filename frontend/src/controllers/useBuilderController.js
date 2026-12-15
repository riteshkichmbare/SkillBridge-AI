import { useEffect, useState } from 'react';
import { builderModel } from '../models/builderModel';
import { toast } from './toast';
import { useTask } from './useTask';

// The list of resumes made in the builder.
export function useBuilderController({ go }) {
  const [drafts, setDrafts] = useState([]);
  const { busy, err, run } = useTask(true);

  useEffect(() => { run(async () => setDrafts(await builderModel.list())); }, []);

  const create = (from, id) => run(async () => go('builder', (await builderModel.create(from, id)).id));

  const remove = draft => run(async () => {
    await builderModel.remove(draft.id);
    setDrafts(list => list.filter(d => d.id !== draft.id));
    toast(`“${draft.name}” deleted.`);
  });

  return { drafts, busy, err, create, remove };
}
