import { api } from './api';
import { getToken, setToken } from './api/httpClient';

export const DEFAULT_PREFERENCES = { role: '', hours: 6 };

const isStrongPassword = p => p.length >= 8 && /\d/.test(p) && /[a-z]/i.test(p);

export const authModel = {
  // A saved token keeps the user signed in after a page refresh.
  restoreUser: () => (getToken() ? { email: 'you', preferences: {} } : null),

  async login(email, password) {
    const { token, user } = await api.login(email, password);
    setToken(token);
    return user;
  },

  async signup(email, password) {
    if (!isStrongPassword(password)) throw new Error('Password needs 8+ characters with letters and a number.');
    const { token, user } = await api.signup(email, password);
    setToken(token);
    return user;
  },

  forgotPassword: email => api.forgot(email),

  logout() {
    api.logout(); // the request reads the token before it is cleared below
    setToken('');
  },

  savePreferences: preferences => api.savePrefs(preferences),

  async deleteAccount() {
    await api.deleteAccount();
    setToken('');
  },
};
