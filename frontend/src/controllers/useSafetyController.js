import { useEffect, useState } from 'react';
import { safetyModel } from '../models/safetyModel';
import { useTask } from './useTask';

/** The fake job detector. */
export function useSafetyController() {
  const [text, setText] = useState('');
  const [result, setResult] = useState(null);
  const { busy, err, run } = useTask();

  const check = (jobText = text) => run(async () => {
    setResult(null);
    setResult(await safetyModel.check(jobText));
  });

  // Opened from a job's page: that job is checked straight away.
  useEffect(() => {
    const pending = safetyModel.takePending();
    if (!pending) return;
    setText(pending);
    check(pending);
  }, []);

  // A result belongs to the text it was made from.
  const change = value => { setText(value); setResult(null); };

  return { text, change, result, check: () => check(), clear: () => change(''), busy, err };
}
