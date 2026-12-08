import { api } from './api';

export const DEFAULT_PREFERENCES = { role: '', hours: 6 };

const isStrongPassword = p => p.length >= 8 && /\d/.test(p) && /[a-z]/i.test(p);

function checkPassword(password) {
  if (!isStrongPassword(password)) throw new Error('Password needs 8+ characters with letters and a number.');
}

export const authModel = {
  // The login cookie keeps the user signed in after a page refresh. Returns null when logged out.
  restoreUser: async () => (await api.me()).user,

  login: async (email, password) => (await api.login(email, password)).user,

  async signup(email, password) {
    checkPassword(password);
    return (await api.signup(email, password)).user;
  },

  forgotPassword: email => api.forgot(email),

  async resetPassword(token, password) {
    checkPassword(password);
    await api.resetPassword(token, password);
  },

  logout: () => api.logout(),

  savePreferences: preferences => api.savePrefs(preferences),

  deleteAccount: () => api.deleteAccount(),
};
