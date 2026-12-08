import { useEffect, useState } from 'react';
import { resumeModel } from '../models/resumeModel';
import { useTask } from './useTask';

export function useResumesController() {
  const [list, setList] = useState([]);
  const [editing, setEditing] = useState(null);
  const [consent, setConsent] = useState(false);
  const { busy, err, run, setErr } = useTask();

  const load = () => run(async () => setList(await resumeModel.list()));
  useEffect(() => { load(); }, []);

  const upload = file => {
    if (!file) return;
    const problem = resumeModel.validateFile(file);
    if (problem) { setErr(problem); return; }
    run(async () => {
      setEditing(await resumeModel.upload(file));
      load();
    });
  };

  const remove = id => resumeModel.remove(id).then(load);

  const closeEditor = () => {
    setEditing(null);
    load();
  };

  return { list, editing, setEditing, consent, setConsent, busy, err, upload, remove, closeEditor };
}
