import { useState } from 'react';

// Runs an async action while tracking its busy and error state.
// `startBusy` is for pages that load something as soon as they open, so their buttons wait from the first moment.
export function useTask(startBusy = false) {
  const [busy, setBusy] = useState(startBusy);
  const [err, setErr] = useState('');

  const run = async action => {
    setBusy(true);
    setErr('');
    try {
      return await action();
    } catch (e) {
      setErr(e.message || 'Something went wrong. Try again.');
    } finally {
      setBusy(false);
    }
  };

  return { busy, err, run, setErr };
}
