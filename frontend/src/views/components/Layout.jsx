import { Suspense, useEffect, useRef, useState } from 'react';
import CommandBar from './CommandBar';
import ErrorBoundary, { CrashMessage } from './ErrorBoundary';
import Icon from './Icon';
import Logo from './Logo';
import NotificationBell from './NotificationBell';
import ProfileMenu from './ProfileMenu';
import SiteFooter from './SiteFooter';
import SupportChat from './SupportChat';
import { Progress } from './ui';
import RecruiterFooter from '../recruiter/RecruiterFooter';
import { displayName } from '../../models/authModel';
import { jobSearchModel } from '../../models/jobSearchModel';
import Toaster from './Toaster';

const NAV = [
  ['dashboard', 'Dashboard', 'dashboard'],
  ['resumes', 'Resumes', 'resume'],
  ['openings', 'Jobs', 'briefcase'],
  ['roadmap', 'Roadmap', 'map'],
  ['interview', 'Interview', 'chat'],
  ['results', 'Results', 'trophy'],
];
const RECRUITER_NAV = [
  ['dashboard', 'Dashboard', 'dashboard'],
  ['postings', 'Manage jobs', 'briefcase'],
  ['postjob', 'Post a job', 'plus'],
];
// Pages without their own place in the menu light up the section they belong to.
const PARENT = { applications: 'openings', jobtest: 'openings', jobcheck: 'openings', match: 'openings', applicants: 'postings' };

/* The top bar of a logged-in user: the app's name, the sections, quick jump and the profile menu. */
export default function Layout({ page, openId = null, go, onLogout, user, children }) {
  const recruiter = user?.accountType === 'recruiter';
  const nav = recruiter ? RECRUITER_NAV : NAV;
  const section = PARENT[page] || page;
  const [open, setOpen] = useState(false);
  const [jump, setJump] = useState(false);
  // Changes when the footer starts a job search, so the Jobs page opens fresh even if it is already open.
  const [visit, setVisit] = useState(0);
  // After opening another page, keyboard and screen reader users start at its heading,
  // and hear its name, instead of being left on the menu button they pressed.
  const main = useRef(null);
  const opened = useRef(false);
  const focusPage = () => {
    const target = main.current?.querySelector('h1') || main.current;
    if (!target) return;
    if (target !== main.current) target.setAttribute('tabindex', '-1');
    target.focus({ preventScroll: true });
  };
  useEffect(() => {
    if (!opened.current) { opened.current = true; return; }
    const timer = setTimeout(focusPage);
    return () => clearTimeout(timer);
  }, [page, openId, visit]);

  // A notification can link to one item, like "postings/4".
  const goTo = link => {
    const [key, id] = link.split('/');
    setOpen(false);
    go(key, id ? Number(id) : null);
  };
  const search = role => {
    jobSearchModel.setPending(role);
    setVisit(v => v + 1);
    goTo('openings');
  };

  // From the bell: "New jobs for you" searches for the user's target role; the rest open their page.
  const openNotification = ({ kind, link }) => {
    const role = user?.preferences?.role?.trim();
    if (kind === 'jobs' && role) search(role);
    else goTo(link);
  };

  // Quick jump lists the pages only. Profile, Settings and Log out are in the profile menu.
  const commands = [
    ...nav.map(([key, label, icon]) => ({ label: `Go to ${label}`, icon, hint: page === key ? 'You are here' : '', run: () => goTo(key) })),
    ...(recruiter ? [
    { label: 'Go to Company details', icon: 'building', hint: page === 'company' ? 'You are here' : '', run: () => goTo('company') },
    ] : [
    { label: 'Match a job you found', icon: 'target', hint: page === 'match' ? 'You are here' : '', run: () => goTo('match') },
    { label: 'Go to My applications', icon: 'briefcase', hint: page === 'applications' ? 'You are here' : '', run: () => goTo('applications') },
    { label: 'Go to Fake job detector', icon: 'shield', hint: page === 'jobcheck' ? 'You are here' : '', run: () => goTo('jobcheck') },
    { label: 'Go to Resume builder', icon: 'resume', hint: page === 'builder' ? 'You are here' : '', run: () => goTo('builder') },
    { label: 'Go to Resume improver', icon: 'pen', hint: page === 'improve' ? 'You are here' : '', run: () => goTo('improve') },
    { label: 'Go to Cover letter', icon: 'mail', hint: page === 'letter' ? 'You are here' : '', run: () => goTo('letter') },
    ]),
  ];

  return (
    <div className="app">
      <a className="skip-link" href="#main" onClick={e => { e.preventDefault(); focusPage(); }}>Skip to main content</a>
      <header className="topnav">
        <div className="topbar">
          <button className="topnav-brand" aria-label="SkillSetu dashboard" onClick={() => goTo('dashboard')}>
            <Logo alt="" /> <b className="brand-word">Skill<span>Setu</span></b>
          </button>
          <nav id="main-menu" aria-label="Main" className={open ? 'open' : ''}>
            {nav.map(([key, label, icon]) => (
              <button key={key} aria-current={section === key ? 'page' : undefined} onClick={() => goTo(key)}>
                <Icon name={icon} size={17} />{label}
              </button>
            ))}
          </nav>
          <div className="mast-tools">
            <button className="tool-btn jump-btn" aria-label="Quick jump" title="Quick jump (Ctrl+K)" onClick={() => setJump(true)}><Icon name="search" size={18} /></button>
            <NotificationBell recruiter={recruiter} onOpen={openNotification} onSettings={() => goTo('settings')} />
            <ProfileMenu user={user} page={page} onGo={goTo} onLogout={onLogout} />
            <button className="topnav-menu" aria-expanded={open} aria-controls="main-menu" onClick={() => setOpen(!open)}>
              Menu <Icon name={open ? 'x' : 'menu'} size={18} />
            </button>
          </div>
        </div>
      </header>
      {/* Only on paper and in a saved PDF: whose report it is, and when it was saved. */}
      <div className="print-head" aria-hidden="true">
        <b>SkillSetu</b>
        <span>{displayName(user)}{user?.email ? ` · ${user.email}` : ''}</span>
        <span>Saved on {new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}</span>
      </div>
      <main ref={main} id="main" tabIndex={-1} key={`${page}-${visit}`} className="page">
        {/* A crash on one page shows a message there; the menu keeps working. Opening another page starts afresh. */}
        <ErrorBoundary fallback={({ error, reset }) => (
          <CrashMessage error={error} text="This page stopped working. Your saved work is safe. Try again, or open another page.">
            <button className="btn" onClick={reset}><Icon name="retry" size={18} />Try again</button>
            <button className="btn ghost" onClick={() => goTo(page === 'dashboard' ? nav[1][0] : 'dashboard')}>
              <Icon name={page === 'dashboard' ? nav[1][2] : 'dashboard'} size={18} />Go to {page === 'dashboard' ? nav[1][1] : 'Dashboard'}
            </button>
          </CrashMessage>
        )}>
          {/* A loading bar while a page's code downloads, the first time it is opened. */}
          <Suspense fallback={<Progress on />}>{children}</Suspense>
        </ErrorBoundary>
      </main>
      {recruiter ? <RecruiterFooter open={goTo} /> : <SiteFooter user open={goTo} onSearch={search} onLegal={goTo} />}
      <SupportChat recruiter={recruiter} />
      <CommandBar open={jump} setOpen={setJump} commands={commands} />
      <Toaster />
    </div>
  );
}
