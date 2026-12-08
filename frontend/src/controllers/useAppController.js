import { useState } from 'react';
import { authModel } from '../models/authModel';

// App-wide state: the signed-in user, the current page and the selected match.
export function useAppController() {
  const [user, setUser] = useState(authModel.restoreUser);
  const [page, setPage] = useState('dashboard');
  const [openId, setOpenId] = useState(null);
  const [match, setMatch] = useState(null);

  const go = (nextPage, id = null) => {
    setOpenId(id);
    setPage(nextPage);
  };

  const logout = () => {
    authModel.logout();
    setUser(null);
  };

  return { user, setUser, page, openId, match, setMatch, go, logout };
}
