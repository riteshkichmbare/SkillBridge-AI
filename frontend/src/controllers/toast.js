// Short messages that pop up in the corner. Any part of the app can call toast().
const listeners = new Set();

export function toast(text, kind = 'ok') {
  listeners.forEach(listener => listener({ id: Date.now() + Math.random(), text, kind }));
}

export function onToast(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
