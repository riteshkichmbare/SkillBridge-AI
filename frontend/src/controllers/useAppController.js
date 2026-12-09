import { useEffect, useState } from 'react';
import { authModel } from '../models/authModel';
import { matchModel } from '../models/matchModel';

// App-wide state: the signed-in user, the current page and the selected match.
export function useAppController(splashMs) {
  // undefined = still checking, null = logged out.
  const [user, setUser] = useState(undefined);
  const [splashDone, setSplashDone] = useState(false);
  // For visitors: null = the home page, or 'login' / 'signup' for that form.
  // A login error in the address (a broken email link, a failed Google login) opens the login form to show it.
  const [authMode, setAuthModeState] = useState(() => (new URLSearchParams(window.location.search).has('error') ? 'login' : null));
  const [page, setPage] = useState('home');
  const [openId, setOpenId] = useState(null);
  const [match, setMatch] = useState(null);

  useEffect(() => { authModel.restoreUser().then(setUser, () => setUser(null)); }, []);

  // After logging in or a refresh, the roadmap and interview pages use the newest match,
  // until the user opens another one.
  const userId = user?.id;
  useEffect(() => {
    if (!userId) return;
    matchModel.latest().then(latest => setMatch(current => current ?? latest), () => {});
  }, [userId]);

  // Keep the splash screen long enough to be seen, even when the check is quick.
  useEffect(() => {
    const timer = setTimeout(() => setSplashDone(true), splashMs);
    return () => clearTimeout(timer);
  }, [splashMs]);

  const setAuthMode = mode => {
    setAuthModeState(mode);
    window.scrollTo(0, 0);
  };

  const go = (nextPage, id = null) => {
    setOpenId(id);
    setPage(nextPage);
  };

  // Forget the page and match too, so that the next user does not see them.
  const clear = () => {
    setUser(null);
    setAuthModeState(null);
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

  return { starting: !splashDone || user === undefined, user, setUser, authMode, setAuthMode, page, openId, match, setMatch, go, logout, clear };
}
