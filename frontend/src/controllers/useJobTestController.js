import { useEffect, useRef, useState } from 'react';
import { jobTestModel } from '../models/jobTestModel';
import { useLoad } from './useLoad';

// The skill test of a job: a clock, answers that save by themselves, and a count of leaving the page.
export function useJobTestController(id) {
  const { data: test, setData: setTest, busy, err, run, setErr } = useLoad(() => jobTestModel.info(id));
  const [chosen, setChosen] = useState([]);
  const [at, setAt] = useState(0);
  const [left, setLeft] = useState(null);
  const [leaves, setLeaves] = useState(0);
  // The newest answers, for the clock and for saving in order.
  const now = useRef({ chosen: [], leaves: 0 });
  const queue = useRef(Promise.resolve());
  const ends = useRef(0);
  const running = Boolean(test?.questions) && !test.result;

  // One save at a time, so an older one never replaces a newer one.
  const save = finish => {
    const next = queue.current.then(() => jobTestModel.save(id, { ...now.current, finish }));
    queue.current = next.catch(() => {});
    return next;
  };
  const start = () => run(async () => {
    const started = await jobTestModel.start(id);
    if (started.questions) {
      now.current = { chosen: started.chosen, leaves: started.leaves };
      setChosen(started.chosen);
      setLeaves(started.leaves);
      ends.current = Date.now() + started.seconds_left * 1000;
      setLeft(started.seconds_left);
      setAt(Math.max(0, started.chosen.indexOf(null)));
    }
    setTest(started);
  });
  const finish = () => run(async () => {
    const { result } = await save(true);
    setTest(t => ({ ...t, result }));
  });
  const choose = option => {
    now.current.chosen = now.current.chosen.map((old, i) => (i === at ? option : old));
    setChosen(now.current.chosen);
    save(false).then(({ result }) => { setErr(''); if (result) setTest(t => ({ ...t, result })); }, () => setErr('Your last answer is not saved yet. Check your internet. It is sent again with the next one.'));
  };

  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => {
      const seconds = Math.max(0, Math.round((ends.current - Date.now()) / 1000));
      setLeft(seconds);
      if (!seconds) { clearInterval(timer); finish(); }
    }, 1000);
    const onHide = () => {
      if (!document.hidden) return;
      now.current.leaves += 1;
      setLeaves(now.current.leaves);
      save(false).catch(() => {});
    };
    document.addEventListener('visibilitychange', onHide);
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', onHide); };
  }, [running]);

  return {
    test, running, busy, err, start, finish, choose, at, setAt, left, leaves, chosen,
    open: chosen.filter(option => option === null).length,
  };
}
