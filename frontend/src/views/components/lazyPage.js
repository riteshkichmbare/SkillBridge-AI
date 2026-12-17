import { lazy } from 'react';

const RELOADED = 'skillsetu-reloaded';

/**
 * A page whose code is downloaded the first time it is opened, so the first visit loads less.
 * After an update the old files are gone from the server: then reload once, to get the new ones.
 */
export const lazyPage = load => lazy(() => load().then(
  page => { sessionStorage.removeItem(RELOADED); return page; },
  error => {
    if (sessionStorage.getItem(RELOADED)) throw error;
    sessionStorage.setItem(RELOADED, '1');
    window.location.reload();
    return new Promise(() => {});
  },
));
