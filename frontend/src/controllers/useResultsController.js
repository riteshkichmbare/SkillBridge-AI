import { useEffect, useState } from 'react';
import { interviewModel } from '../models/interviewModel';
import { useTask } from './useTask';

export function useResultsController() {
  const [results, setResults] = useState(null);
  const [open, setOpen] = useState(null);
  const { busy, err, run } = useTask();

  useEffect(() => { run(async () => setResults(await interviewModel.listResults())); }, []);

  const view = id => run(async () => {
    setOpen(await interviewModel.getReport(id));
    window.scrollTo(0, 0);
  });

  return { results, open, busy, err, view, close: () => setOpen(null) };
}
