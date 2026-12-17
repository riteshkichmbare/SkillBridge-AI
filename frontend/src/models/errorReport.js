// Tells the server when something breaks in a visitor's browser, so it shows in the server's log.
// Only what went wrong and where in the code: no form contents or personal details.
const sent = new Set();
const off = import.meta.env.MODE === 'test' || import.meta.env.VITE_USE_MOCK === 'true';
const cut = (text, n) => String(text ?? '').slice(0, n);

export function reportError(error, where) {
  const message = cut(error?.message ?? error, 300) || 'Unknown error';
  // The same problem once, and at most 10 a visit, so one broken page cannot flood the log.
  if (off || sent.has(message) || sent.size >= 10) return;
  sent.add(message);
  const body = JSON.stringify({ message, where, page: cut(window.location.pathname, 200), stack: cut(error?.stack, 2000) });
  // sendBeacon still arrives when the page is closing.
  try {
    if (!navigator.sendBeacon?.('/api/errors', new Blob([body], { type: 'application/json' }))) {
      fetch('/api/errors', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body, keepalive: true }).catch(() => {});
    }
  } catch { /* Reporting must never break the page itself. */ }
}

/** Reports errors that nothing else caught. Errors from browser extensions and other sites are left out. */
export function watchErrors() {
  window.addEventListener('error', e => {
    if (e.filename && !e.filename.startsWith(window.location.origin)) return;
    reportError(e.error ?? e.message, 'page');
  });
  window.addEventListener('unhandledrejection', e => reportError(e.reason, 'promise'));
}
