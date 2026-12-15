import { useEffect, useLayoutEffect, useState } from 'react';
import { authModel } from '../models/authModel';
import { matchModel } from '../models/matchModel';
import { AUTH_PATHS, LEGAL_PAGES, PATHS, pageOf, parsePath, pathFor, showPath } from '../models/routes';

// The page in the address the app was opened with. An unknown address opens the home page.
function startFromAddress() {
  const route = parsePath(window.location.pathname) || { page: 'home', id: null };
  let authMode = null;
  // A login error in the address (a broken email link, a failed Google login) opens the login form to show it.
  if (new URLSearchParams(window.location.search).has('error')) authMode = 'login';
  else if (route.auth) authMode = route.auth;
  // A visitor who opens a page like /dashboard logs in first, then sees that page.
  else if (route.page !== 'home' && !LEGAL_PAGES.includes(route.page)) authMode = 'login';
  const legal = !authMode && LEGAL_PAGES.includes(route.page) ? route.page : null;
  return { page: route.page || 'home', id: route.id ?? null, authMode, legal };
}

// The address that shows the current state.
function addressFor({ user, authMode, page, openId, legal }) {
  if (user) return pathFor(page, openId);
  if (legal) return PATHS[legal];
  if (!authMode) return '/';
  return page !== 'home' ? pathFor(page, openId) : AUTH_PATHS[authMode];
}

// App-wide state: the signed-in user, the current page and the selected match.
// The page is kept in step with the address, so every page has its own URL.
export function useAppController(splashMs) {
  const [start] = useState(startFromAddress);
  // undefined = still checking, null = logged out.
  const [user, setUser] = useState(undefined);
  const [splashDone, setSplashDone] = useState(false);
  // For visitors: null = the home page, or 'login' / 'signup' for that form.
  const [authMode, setAuthModeState] = useState(start.authMode);
  const [openPage, setPage] = useState(start.page);
  const [openId, setOpenId] = useState(start.id);
  const [match, setMatch] = useState(null);
  // For visitors: 'terms' or 'privacy' while reading that page, over the home page or a form.
  const [legal, setLegalState] = useState(start.legal);
  // Counts uses of Back and Forward, so the address is checked after each one.
  const [moves, setMoves] = useState(0);
  // The home page is for visitors. A logged-in user gets the Dashboard instead.
  // Recruiters and job seekers each have their own pages.
  const page = user ? pageOf(user, openPage, openId) : openPage;

  // The browser's Back and Forward buttons.
  useEffect(() => {
    const onPop = () => {
      const route = parsePath(window.location.pathname) || { page: 'home', id: null };
      setPage(route.page || 'home');
      setOpenId(route.id ?? null);
      setMoves(n => n + 1);
      const isLegal = LEGAL_PAGES.includes(route.page);
      setLegalState(isLegal ? route.page : null);
      setAuthModeState(route.auth || (route.page && route.page !== 'home' && !isLegal ? 'login' : null));
    };
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  // Correct the address when it does not show the current state: after logging in from /login,
  // for an unknown address, or for / once logged in. The password reset page keeps its own address, and a ?error=...
  // stays until the login form has read it.
  useEffect(() => {
    if (user === undefined || window.location.pathname === '/reset-password') return;
    const path = addressFor({ user, authMode, page, openId, legal });
    if (window.location.pathname !== path) window.history.replaceState(null, '', path + window.location.search);
  }, [user, authMode, page, openId, legal, moves]);

  useEffect(() => { authModel.restoreUser().then(setUser, () => setUser(null)); }, []);

  // After logging in or a refresh, the roadmap and interview pages use the newest match,
  // until the user opens another one.
  const userId = user?.id;
  const isSeeker = user?.accountType !== 'recruiter' && user?.accountType !== null;
  useEffect(() => {
    if (!userId || !isSeeker) return;
    matchModel.latest().then(latest => setMatch(current => current ?? latest), () => {});
  }, [userId, isSeeker]);

  // Keep the splash screen long enough to be seen, even when the check is quick.
  useEffect(() => {
    const timer = setTimeout(() => setSplashDone(true), splashMs);
    return () => clearTimeout(timer);
  }, [splashMs]);

  // Opens the login or signup form for a visitor, or the home page with null.
  const setAuthMode = mode => {
    setAuthModeState(mode);
    if (!mode) {
      setPage('home');
      setOpenId(null);
    }
    showPath(mode ? AUTH_PATHS[mode] : '/');
  };

  // Shows a visitor the Terms or the Privacy Policy, or with null takes them back to where they were.
  const setLegal = doc => {
    setLegalState(doc);
    if (!doc && LEGAL_PAGES.includes(page)) setPage('home');
    showPath(doc ? PATHS[doc] : authMode ? AUTH_PATHS[authMode] : '/');
  };

  // Every new page starts at the top, the header, never where the last page was scrolled to.
  // It runs once the new page is on screen, and jumps (no smooth scrolling), so it is never cut short.
  useLayoutEffect(() => { window.scrollTo({ top: 0, left: 0, behavior: 'instant' }); }, [page, openId, authMode, legal]);

  const go = (nextPage, id = null) => {
    setOpenId(id);
    setPage(nextPage);
    showPath(pathFor(nextPage, id));
  };

  // Forget the page and match too, so that the next user does not see them.
  const clear = () => {
    setUser(null);
    setAuthModeState(null);
    setLegalState(null);
    setMatch(null);
    go('home');
  };

  const logout = async () => {
    try {
      await authModel.logout();
      clear();
    } catch (e) {
      window.alert(`Could not log out. ${e.message}`);
    }
  };

  return { starting: !splashDone || user === undefined, user, setUser, authMode, setAuthMode, legal, setLegal, page, openId, match, setMatch, go, logout, clear };
}
