import { api } from './api';

// What each kind of entry says, with its icon. `warn` marks the ones worth a second look.
const KINDS = {
  login_password: { text: 'Logged in with your password', icon: 'check' },
  login_code: { text: 'Logged in with a code from your app', icon: 'check' },
  login_backup: { text: 'Logged in with a backup code', icon: 'check' },
  login_google: { text: 'Logged in with Google', icon: 'check' },
  login_link: { text: 'Logged in with the confirmation link', icon: 'check' },
  code_needed: { text: 'Right password, asked for the code', icon: 'lock' },
  wrong_password: { text: 'Wrong password', icon: 'x', warn: true },
  '2fa_on': { text: 'Two-step verification turned on', icon: 'shield' },
  '2fa_off': { text: 'Two-step verification turned off', icon: 'shield', warn: true },
  password_changed: { text: 'Password changed', icon: 'lock', warn: true },
  device_out: { text: 'Logged out other devices', icon: 'logout' },
  data_copy: { text: 'Opened a copy of all your data', icon: 'download', warn: true },
  logout: { text: 'Logged out', icon: 'logout' },
};

export const activityModel = {
  /** { devices: [{ id, device, ip, date, current }], history: [{ id, kind, device, ip, date }] }, newest first. */
  load: () => api.activity(),
  /** Both log out other devices and return the new lists. */
  logOutDevice: id => api.logOutDevice(id),
  logOutOthers: () => api.logOutOtherDevices(),

  describe: kind => KINDS[kind] || { text: 'Account activity', icon: 'clock' },
  isPhone: device => /iPhone|iPad|Android/.test(device),
  /** "16 Dec 2026, 3:42 pm" */
  time: iso => new Date(iso).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }),
};
