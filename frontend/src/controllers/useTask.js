import { useState } from 'react';

// Runs an async action while tracking its busy and error state.
export function useTask() {
  const [busy, setBusy] = useState(false);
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
