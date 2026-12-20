// The address of every page, so a page can be opened, bookmarked or shared from the URL,
// and the browser's Back and Forward buttons work.
export const PATHS = {
  home: '/',
  dashboard: '/dashboard',
  resumes: '/resumes',
  match: '/match',
  roadmap: '/roadmap',
  interview: '/interview',
  results: '/results',
  settings: '/settings',
  mydata: '/my-data',
  profile: '/profile',
  improve: '/improve',
  letter: '/cover-letter',
  builder: '/builder',
  openings: '/openings',
  applications: '/applications',
  jobtest: '/jobtest',
  jobcheck: '/job-check',
  postings: '/postings',
  postjob: '/postjob',
  applicants: '/applicants',
  company: '/company',
  feedback: '/feedback',
  plans: '/plans',
  admin: '/admin',
  terms: '/terms',
  privacy: '/privacy',
};

// Pages anyone can read without logging in.
export const LEGAL_PAGES = ['terms', 'privacy'];

// The pages of the Recruiter portal. The Dashboard and Settings have the same address in both portals.
const RECRUITER_PAGES = ['dashboard', 'postings', 'postjob', 'applicants', 'company', 'settings', 'mydata', 'feedback', 'plans', 'admin', ...LEGAL_PAGES];
const ONLY_RECRUITER = ['postings', 'postjob', 'applicants', 'company'];

/** The page a logged-in user really gets: an address of the other portal, or the home page, opens the Dashboard. */
export function pageOf(user, page, id) {
  // An applicant is always opened from a job.
  if (page === 'applicants' && !id) page = 'postings';
  // And a job's skill test from an application.
  if (page === 'jobtest' && !id) page = 'applications';
  // The Admin panel only for admins. The server checks it again on every request.
  if (page === 'admin' && !user.admin) return 'dashboard';
  const allowed = user.accountType === 'recruiter' ? RECRUITER_PAGES.includes(page) : page !== 'home' && !ONLY_RECRUITER.includes(page);
  return allowed ? page : 'dashboard';
}

// Other addresses that open a page.
const ALIASES = { '/home': 'home' };

// Forms for visitors who are not logged in.
export const AUTH_PATHS = { login: '/login', signup: '/signup' };

// Pages where one saved item has its own address, like /match/9 or /builder/4.
const WITH_ID = ['match', 'builder', 'openings', 'jobtest', 'postings', 'postjob', 'applicants'];

/** The address of a page, or of one saved item on it. */
export function pathFor(page, id = null) {
  const path = PATHS[page] || '/';
  return WITH_ID.includes(page) && id ? `${path}/${id}` : path;
}

/**
 * Reads an address. Returns { page, id } for a page, { auth: 'login' | 'signup' } for a visitor's form,
 * or null when no page has that address.
 */
export function parsePath(pathname) {
  const path = pathname.replace(/\/+$/, '') || '/';
  const auth = Object.keys(AUTH_PATHS).find(mode => AUTH_PATHS[mode] === path);
  if (auth) return { auth };
  if (ALIASES[path]) return { page: ALIASES[path], id: null };
  const [, itemPage, id] = /^\/(\w+)\/(\d+)$/.exec(path) || [];
  if (WITH_ID.includes(itemPage)) return { page: itemPage, id: Number(id) };
  const page = Object.keys(PATHS).find(key => PATHS[key] === path);
  return page ? { page, id: null } : null;
}

/** Shows an address in the browser without reloading. `replace` changes the current history entry. */
export function showPath(path, replace = false) {
  const current = window.location.pathname + window.location.search;
  if (current === path) return;
  if (replace) window.history.replaceState(null, '', path);
  else window.history.pushState(null, '', path);
}
