import { api } from './api';

export const DEFAULT_PREFERENCES = { role: '', hours: 6 };

const isStrongPassword = p => p.length >= 8 && /\d/.test(p) && /[a-z]/i.test(p);

function checkPassword(password) {
  if (!isStrongPassword(password)) throw new Error('Password needs 8+ characters with letters and a number.');
}

// Authenticator apps show codes like "123 456".
function sixDigits(code) {
  const digits = code.replace(/\s/g, '');
  if (!/^\d{6}$/.test(digits)) throw new Error('Enter the 6-digit code from your authenticator app.');
  return digits;
}

// Better Auth sends the browser back with ?error=... when an email link or Google/GitHub login fails.
export function takeLoginError() {
  const params = new URLSearchParams(window.location.search);
  const error = params.get('error');
  if (!error) return '';
  window.history.replaceState(null, '', window.location.pathname);
  return /token/i.test(error)
    ? 'This confirmation link is not valid or has expired. Log in to get a new one.'
    : 'Could not log in with that account. Please try again.';
}

export const authModel = {
  // The login cookie keeps the user signed in after a page refresh. Returns null when logged out.
  restoreUser: async () => (await api.me()).user,

  // Returns { user } when logged in, or { twoFactor: true } when the authenticator app's code comes next.
  login: (email, password) => api.login(email, password),

  // Returns { detail } with "check your email", or { user } with the sample data.
  async signup(email, password) {
    checkPassword(password);
    return api.signup(email, password);
  },

  // The second step of logging in with 2FA. Backup codes look like "abcde-12345".
  async verifyCode(code, isBackupCode) {
    if (isBackupCode) await api.verifyBackupCode(code.trim());
    else await api.verifyCode(sixDigits(code));
    return (await api.me()).user;
  },

  // Which "Continue with ..." buttons to show.
  providers: () => api.providers().catch(() => ({ google: false, github: false })),

  async socialLogin(provider) {
    const { url } = await api.socialLogin(provider);
    window.location.assign(url);
  },

  // Turning 2FA on gives the QR code address and backup codes. It is only on once a code is confirmed.
  startTwoFactor: password => api.enableTwoFactor(password),

  confirmTwoFactor: code => api.verifyCode(sixDigits(code)),

  disableTwoFactor: password => api.disableTwoFactor(password),

  forgotPassword: email => api.forgot(email),

  async resetPassword(token, password) {
    checkPassword(password);
    await api.resetPassword(token, password);
  },

  logout: () => api.logout(),

  savePreferences: preferences => api.savePrefs(preferences),

  deleteAccount: () => api.deleteAccount(),
};
