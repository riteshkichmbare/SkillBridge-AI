import { useEffect, useState } from 'react';
import { badgeModel } from '../models/badgeModel';
import { useTask } from './useTask';

// The user's badges and the skills worth verifying. `onStarted` gets a new skill test.
export function useBadgesController({ onStarted }) {
  const [data, setData] = useState(null);
  const [other, setOther] = useState('');
  // The skill whose test is being written, to show "Writing…" on its button only.
  const [starting, setStarting] = useState('');
  const load = useTask();
  const start = useTask();

  useEffect(() => { load.run(async () => setData(await badgeModel.load())); }, []);

  const begin = skill => {
    const name = skill.trim();
    if (!name) { start.setErr('Type a skill, like SQL.'); return; }
    setStarting(name);
    start.run(async () => {
      try {
        onStarted(await badgeModel.startTest(name));
      } finally {
        setStarting('');
      }
    });
  };

  return {
    data, loading: load.busy, loadErr: load.err,
    other, setOther, starting, busy: start.busy, err: start.err,
    begin, beginOther: () => begin(other),
  };
}
