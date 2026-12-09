import { useState } from 'react';
import Logo from './Logo';

const NAV = [
  ['home', 'Home'],
  ['dashboard', 'Dashboard'],
  ['resumes', 'Resumes'],
  ['match', 'Job match'],
  ['roadmap', 'Roadmap'],
  ['interview', 'Interview'],
  ['results', 'Results'],
  ['settings', 'Profile'],
];

/* The top navigation bar of a logged-in user. On small screens the links fold into a menu. */
export default function Layout({ page, go, onLogout, children }) {
  const [open, setOpen] = useState(false);
  const goTo = key => {
    setOpen(false);
    go(key);
    window.scrollTo(0, 0);
  };

  return (
    <div className="app">
      <header className="topnav">
        <div className="topnav-in">
          <button className="topnav-brand" aria-label="SkillBridge AI home" onClick={() => goTo('home')}>
            <Logo /> <span>SkillBridge AI</span>
          </button>
          <button className="topnav-menu" aria-expanded={open} aria-controls="main-menu" onClick={() => setOpen(!open)}>
            <span aria-hidden="true">{open ? '✕' : '☰'}</span> Menu
          </button>
          <nav id="main-menu" aria-label="Main" className={open ? 'open' : ''}>
            {NAV.map(([key, label]) => (
              <button key={key} aria-current={page === key ? 'page' : undefined} onClick={() => goTo(key)}>{label}</button>
            ))}
            <button className="topnav-out" onClick={onLogout}>Log out</button>
          </nav>
        </div>
      </header>
      <main className={page === 'home' ? 'full' : ''}>{children}</main>
    </div>
  );
}
