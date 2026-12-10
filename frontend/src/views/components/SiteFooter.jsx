import { CONTACT_URL, GITHUB_URL, SUPPORT_EMAIL } from '../pages/LegalView';
import Icon from './Icon';
import Logo from './Logo';

const ROLES = ['Frontend developer', 'Backend developer', 'Data analyst', 'Software tester', 'UI/UX designer', 'Cloud engineer'];
const SKILLS = ['Python', 'SQL', 'JavaScript', 'React', 'Excel', 'Git', 'Java', 'Node.js', 'Power BI', 'Docker', 'Figma', 'AWS', 'Linux', 'Communication'];
// [link text, the page it opens once logged in]
const FEATURES = [['Resume strength', 'resumes'], ['Match a new job', 'match'], ['Learning roadmap', 'roadmap'], ['Mock interview', 'interview'], ['Progress charts', 'results']];

/**
 * The big footer. Visitors see it under the home page; logged-in users see it under every page.
 * `open(page)` opens one of the user's pages (visitors are sent to sign up instead), `onSearch(role)`
 * searches jobs for a role or skill, and `onLegal(doc)` opens the Terms or the Privacy Policy.
 */
export default function SiteFooter({ user, open, onSearch, onSignup, onLogin, onLegal }) {
  // On the home page the sections are anchors; elsewhere the user goes home first.
  const section = id => (user ? e => { e.preventDefault(); open('home', id); } : undefined);
  return (
    <footer className="site-foot no-print">
      <div className="foot-strip">
        <div className="home-wrap foot-strip-in">
          <p><b>Looking for a job?</b> SkillBridge AI is free and is not a recruitment agency. Never pay anyone who promises you a job.</p>
          {user ? (
            <div className="foot-strip-btns">
              <button className="btn light" onClick={() => open('match')}><Icon name="target" size={16} /> Find a job to match</button>
            </div>
          ) : (
            <div className="foot-strip-btns">
              <button className="btn light" onClick={onSignup}><Icon name="spark" size={16} /> Join for free</button>
              <button className="btn foot-ghost" onClick={onLogin}>I have an account</button>
            </div>
          )}
        </div>
      </div>

      <div className="home-wrap foot-main">
        <div className="foot-brand">
          <span className="foot-logo"><Logo /> SkillBridge <span>AI</span></span>
          <p>Resume scores, job matches, week-by-week roadmaps and mock interviews for students and freshers, <em>at your own pace.</em></p>
          <p className="foot-note"><Icon name="shield" size={18} /> A learning guide, not a recruiter. Its scores are not a hiring decision or a promise of a job.</p>
          <div className="foot-contact">
            <a className="foot-pill" href={CONTACT_URL} target="_blank" rel="noreferrer">
              <Icon name="mail" size={17} /> {SUPPORT_EMAIL || 'Contact the team'}
            </a>
            <a className="foot-pill icon-only" href={GITHUB_URL} target="_blank" rel="noreferrer" aria-label="SkillBridge AI on GitHub" title="GitHub">
              <Icon name="github" size={18} />
            </a>
          </div>
        </div>
        <nav className="foot-col" aria-label="Explore">
          <h3>Explore</h3>
          <a href="#how" onClick={section('how')}>How it works</a>
          <a href="#paths" onClick={section('paths')}>Career paths</a>
          <a href="#sample" onClick={section('sample')}>Sample result</a>
          <a href="#faq" onClick={section('faq')}>Questions</a>
        </nav>
        <nav className="foot-col" aria-label="Features">
          <h3>Features</h3>
          {FEATURES.map(([text, page]) => <button key={text} onClick={() => open(page)}>{text}</button>)}
        </nav>
        <nav className="foot-col" aria-label="Jobs">
          <h3>Jobs</h3>
          {ROLES.map(role => <button key={role} onClick={() => onSearch(role)}>{role}</button>)}
        </nav>
        <nav className="foot-col" aria-label="Company">
          <h3>Company</h3>
          <a href="#how" onClick={section('how')}>About</a>
          <a href={CONTACT_URL} target="_blank" rel="noreferrer">Contact</a>
          <button onClick={() => onLegal('terms')}>Terms and Conditions</button>
          <button onClick={() => onLegal('privacy')}>Privacy Policy</button>
          <a href={GITHUB_URL} target="_blank" rel="noreferrer">Source code <Icon name="link" size={13} /></a>
        </nav>
      </div>

      <div className="home-wrap foot-chips">
        <h3>Find jobs by skill</h3>
        <p>{SKILLS.map(s => <button key={s} onClick={() => onSearch(s)}>{s}</button>)}</p>
      </div>

      <div className="home-wrap foot-bottom">
        <span>© {new Date().getFullYear()} SkillBridge AI. Made for students and freshers in India.</span>
        <span className="foot-legal">
          {user && <span className="foot-kbd">Press <kbd>Ctrl</kbd> <kbd>K</kbd> to jump anywhere</span>}
          <button onClick={() => onLegal('terms')}>Terms</button>
          <button onClick={() => onLegal('privacy')}>Privacy</button>
        </span>
      </div>
    </footer>
  );
}
