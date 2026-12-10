import { useState } from 'react';
import CommandBar from './CommandBar';
import Icon from './Icon';
import Logo from './Logo';
import NotificationBell from './NotificationBell';
import ProfileMenu from './ProfileMenu';
import SiteFooter from './SiteFooter';
import { jobSearchModel } from '../../models/jobSearchModel';
import Toaster from './Toaster';

const NAV = [
  ['home', 'Home', 'home'],
  ['dashboard', 'Dashboard', 'dashboard'],
  ['resumes', 'Resumes', 'resume'],
  ['match', 'Job match', 'target'],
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
    { label: 'Go to Your profile', icon: 'user', hint: page === 'profile' ? 'You are here' : '', run: () => goTo('profile') },
    { label: 'Go to Settings', icon: 'lock', hint: page === 'settings' ? 'You are here' : '', run: () => goTo('settings') },
    { label: 'Log out', icon: 'logout', run: onLogout },
  ];

  return (
    <div className="app">
      <header className="topnav">
        <div className="topbar">
          <button className="topnav-brand" aria-label="SkillBridge AI home" onClick={() => goTo('home')}>
            <Logo /> SkillBridge <span>AI</span>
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
      <main key={`${page}-${visit}`} className={page === 'home' ? 'full' : 'page'}>{children}</main>
      <SiteFooter user open={openFromFooter} onSearch={search} onLegal={goTo} />
      <button className="fab no-print" aria-label="Open quick jump" title="Quick jump (Ctrl+K)" onClick={() => setJump(true)}><Icon name="spark" size={22} /></button>
      <CommandBar open={jump} setOpen={setJump} commands={commands} />
      <Toaster />
    </div>
  );
}
