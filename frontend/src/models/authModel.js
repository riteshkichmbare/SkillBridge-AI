import { api } from './api';

export const DEFAULT_PREFERENCES = { role: '', hours: 6 };
const PHOTO_SIZE = 256;
const TYPE_KEY = 'account-type';

/** The name to greet the user with: their own name, or the part of their email before the @. */
export const displayName = user => user?.name?.trim() || user?.email?.split('@')[0] || '';

const isStrongPassword = p => p.length >= 8 && /\d/.test(p) && /[a-z]/i.test(p);

function checkPassword(password) {
  if (!isStrongPassword(password)) throw new Error('Password needs 8+ characters with letters and a number.');
}

// Authenticator apps show codes like "123 456".
function sixDigits(code, from = 'your authenticator app') {
  const digits = code.replace(/\s/g, '');
  if (!/^\d{6}$/.test(digits)) throw new Error(`Enter the 6-digit code from ${from}.`);
  return digits;
}

// Better Auth sends the browser back with ?error=... when a Google login fails.
export function takeLoginError() {
  const params = new URLSearchParams(window.location.search);
  const error = params.get('error');
  if (!error) return '';
  window.history.replaceState(null, '', window.location.pathname);
  // Google sent the browser back with a one-time code that was already used or too old.
  if (/state/i.test(error)) return 'That login took too long or was opened twice. Please click "Continue with Google" again.';
  return 'Could not log in with that account. Please try again.';
}

export const authModel = {
  // The login cookie keeps the user signed in after a page refresh. Returns null when logged out.
  restoreUser: async () => (await api.me()).user,

  // Returns { user } when logged in, { twoFactor: true } when the authenticator app's code comes next,
  // or { confirmEmail: true } when the email is not confirmed yet. A new code was then sent to it.
  login: (email, password) => api.login(email, password),

  // Sends a code to the email. Returns { detail }, or { user } with the sample data.
  async signup(email, password, accountType) {
    checkPassword(password);
    return api.signup(email, password, accountType);
  },

  // The code from the email finishes the sign-up and logs in.
  confirmEmail: async (email, password, code) => (await api.confirmEmail(email, password, sixDigits(code, 'the email'))).user,

  // 'seeker' or 'recruiter'. It is remembered in this tab, so the choice is still there after the trip to Google.
  rememberType: type => { try { sessionStorage.setItem(TYPE_KEY, type); } catch { /* Storage is blocked: they choose again. */ } },
  rememberedType() {
    try { return sessionStorage.getItem(TYPE_KEY) === 'recruiter' ? 'recruiter' : 'seeker'; } catch { return 'seeker'; }
  },

  // For someone new from Google. It can be chosen only once.
  chooseType: async type => (await api.chooseType(type)).user,

  // The second step of logging in with 2FA. Backup codes look like "abcde-12345".
  async verifyCode(code, isBackupCode) {
    if (isBackupCode) await api.verifyBackupCode(code.trim());
    else await api.verifyCode(sixDigits(code));
    return (await api.me()).user;
  },

  // Whether to show the "Continue with Google" button.
  providers: () => api.providers().catch(() => ({ google: false })),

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

  // `image`: a data address from photoFromFile, null to remove the photo, or undefined to keep it.
  async saveProfile(name, image) {
    if (!name.trim()) throw new Error('Enter your name.');
    return (await api.saveProfile({ name: name.trim(), ...(image !== undefined && { image }) })).user;
  },

  // Crops a photo to a square and shrinks it to 256 pixels, so it is small enough to save.
  async photoFromFile(file) {
    if (!/^image\/(png|jpeg|webp)$/.test(file.type)) throw new Error('Choose a PNG, JPEG or WebP photo.');
    if (file.size > 10 * 1024 * 1024) throw new Error('That photo is over 10 MB. Choose a smaller one.');
    const picture = await createImageBitmap(file);
    const side = Math.min(picture.width, picture.height);
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = PHOTO_SIZE;
    canvas.getContext('2d').drawImage(picture, (picture.width - side) / 2, (picture.height - side) / 2, side, side, 0, 0, PHOTO_SIZE, PHOTO_SIZE);
    picture.close?.();
    return canvas.toDataURL('image/jpeg', 0.85);
  },

  /** { date, sections } of everything saved about the user: see the backend's export/service.js. */
  exportData: () => api.exportData(),
  deleteAccount: () => api.deleteAccount(),
};
