import { useEffect, useRef, useState } from 'react';
import CommandBar from './CommandBar';
import ErrorBoundary, { CrashMessage } from './ErrorBoundary';
import Icon from './Icon';
import Logo from './Logo';
import NotificationBell from './NotificationBell';
import ProfileMenu from './ProfileMenu';
import SiteFooter from './SiteFooter';
import { displayName } from '../../models/authModel';
import { jobSearchModel } from '../../models/jobSearchModel';
import Toaster from './Toaster';

const NAV = [
  ['home', 'Home', 'home'],
  ['dashboard', 'Dashboard', 'dashboard'],
  ['resumes', 'Resumes', 'resume'],
  ['match', 'Job match', 'target'],
  ['applications', 'Applications', 'compass'],
  ['roadmap', 'Roadmap', 'map'],
  ['interview', 'Interview', 'chat'],
  ['results', 'Results', 'trophy'],
];

/* The top bar of a logged-in user: the app's name, the sections, quick jump and the profile menu. */
export default function Layout({ page, go, onLogout, user, children }) {
  const [open, setOpen] = useState(false);
  const [jump, setJump] = useState(false);
  // Changes when the footer starts a job search, so the Job match page opens fresh even if it is already open.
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
  }, [page, visit]);

  const goTo = key => {
    setOpen(false);
    go(key);
    window.scrollTo(0, 0);
  };
  // From the footer: open a page, or a section of the home page.
  const openFromFooter = (key, section) => {
    goTo(key);
    if (section) setTimeout(() => document.getElementById(section)?.scrollIntoView({ behavior: 'smooth' }), 50);
  };
  const search = role => {
    jobSearchModel.setPending(role, true);
    setVisit(v => v + 1);
    goTo('match');
  };

  // From the bell: "New jobs for you" searches for the user's target role; the rest open their page.
  const openNotification = ({ kind, link }) => {
    const role = user?.preferences?.role?.trim();
    if (kind === 'jobs' && role) search(role);
    else goTo(link);
  };

  const commands = [
    ...NAV.map(([key, label, icon]) => ({ label: `Go to ${label}`, icon, hint: page === key ? 'You are here' : '', run: () => goTo(key) })),
    { label: 'Go to Resume improver', icon: 'pen', hint: page === 'improve' ? 'You are here' : '', run: () => goTo('improve') },
    { label: 'Go to Your profile', icon: 'user', hint: page === 'profile' ? 'You are here' : '', run: () => goTo('profile') },
    { label: 'Go to Settings', icon: 'lock', hint: page === 'settings' ? 'You are here' : '', run: () => goTo('settings') },
    { label: 'Log out', icon: 'logout', run: onLogout },
  ];

  return (
    <div className="app">
      <a className="skip-link" href="#main" onClick={e => { e.preventDefault(); focusPage(); }}>Skip to main content</a>
      <header className="topnav">
        <div className="topbar">
          <button className="topnav-brand" aria-label="SkillBridge AI home" onClick={() => goTo('home')}>
            <Logo alt="" /> SkillBridge <span>AI</span>
          </button>
          <nav id="main-menu" aria-label="Main" className={open ? 'open' : ''}>
            {NAV.map(([key, label, icon]) => (
              <button key={key} aria-current={page === key ? 'page' : undefined} onClick={() => goTo(key)}>
                <Icon name={icon} size={17} />{label}
              </button>
            ))}
          </nav>
          <div className="mast-tools">
            <button className="tool-btn jump-btn" aria-label="Quick jump" title="Quick jump (Ctrl+K)" onClick={() => setJump(true)}><Icon name="search" size={18} /></button>
            <NotificationBell onOpen={openNotification} onSettings={() => goTo('settings')} />
            <ProfileMenu user={user} page={page} onGo={goTo} onLogout={onLogout} />
            <button className="topnav-menu" aria-expanded={open} aria-controls="main-menu" onClick={() => setOpen(!open)}>
              Menu <Icon name={open ? 'x' : 'menu'} size={18} />
            </button>
          </div>
        </div>
      </header>
      {/* Only on paper and in a saved PDF: whose report it is, and when it was saved. */}
      <div className="print-head" aria-hidden="true">
        <b>SkillBridge AI</b>
        <span>{displayName(user)}{user?.email ? ` · ${user.email}` : ''}</span>
        <span>Saved on {new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}</span>
      </div>
      <main ref={main} id="main" tabIndex={-1} key={`${page}-${visit}`} className={page === 'home' ? 'full' : 'page'}>
        {/* A crash on one page shows a message there; the menu keeps working. Opening another page starts afresh. */}
        <ErrorBoundary fallback={({ error, reset }) => (
          <CrashMessage error={error} text="This page stopped working. Your saved work is safe. Try again, or open another page.">
            <button className="btn" onClick={reset}><Icon name="retry" size={18} />Try again</button>
            <button className="btn ghost" onClick={() => goTo(page === 'dashboard' ? 'home' : 'dashboard')}>
              <Icon name={page === 'dashboard' ? 'home' : 'dashboard'} size={18} />Go to {page === 'dashboard' ? 'Home' : 'Dashboard'}
            </button>
          </CrashMessage>
        )}>
          {children}
        </ErrorBoundary>
      </main>
      <SiteFooter user open={openFromFooter} onSearch={search} onLegal={goTo} />
      <button className="fab no-print" aria-label="Open quick jump" title="Quick jump (Ctrl+K)" onClick={() => setJump(true)}><Icon name="spark" size={22} /></button>
      <CommandBar open={jump} setOpen={setJump} commands={commands} />
      <Toaster />
    </div>
  );
}
