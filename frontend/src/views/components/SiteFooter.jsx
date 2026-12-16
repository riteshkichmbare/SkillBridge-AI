import { CONTACT_URL, SUPPORT_EMAIL } from '../pages/LegalView';
import Icon from './Icon';
import Logo from './Logo';

const ROLES = ['Frontend developer', 'Backend developer', 'Data analyst', 'Software tester', 'UI/UX designer', 'Cloud engineer'];
const SKILLS = ['Python', 'SQL', 'JavaScript', 'React', 'Excel', 'Git', 'Java', 'Node.js', 'Power BI', 'Docker', 'Figma', 'AWS', 'Linux', 'Communication'];
// [link text, the page it opens once logged in]
const FEATURES = [['Resume strength', 'resumes'], ['Find and match jobs', 'openings'], ['Fake job detector', 'jobcheck'], ['Learning roadmap', 'roadmap'], ['Mock interview', 'interview'], ['Progress charts', 'results']];
// The sections of the home page.
const EXPLORE = [['#how', 'For job seekers'], ['#hiring', 'For recruiters'], ['#sides', 'Applying'], ['#paths', 'Career paths'], ['#faq', 'Questions']];

/**
 * The big footer. Visitors see it under the home page, with links to its sections; logged-in job seekers
 * see it under every page. Recruiters have their own: RecruiterFooter.
 * `open(page)` opens one of the user's pages (visitors are sent to sign up instead), `onSearch(role)`
 * searches jobs for a role or skill, `onHire` opens the sign-up form for recruiters, and `onLegal(doc)` opens the Terms or the Privacy Policy.
 */
export default function SiteFooter({ user, open, onSearch, onHire, onLegal }) {
  return (
    <footer className="site-foot no-print">
      {user && (
        <div className="foot-strip">
          <div className="home-wrap foot-strip-in">
            <p><b>Looking for a job?</b> SkillSetu is free and is not a recruitment agency. Never pay anyone who promises you a job.</p>
            <div className="foot-strip-btns">
              <button className="btn light" onClick={() => open('openings')}><Icon name="target" size={16} /> Find a job to match</button>
            </div>
          </div>
        </div>
      )}

      <div className={`home-wrap foot-main${user ? ' foot-user' : ''}`}>
        <div className="foot-brand">
          <span className="foot-logo"><Logo alt="" /> <b className="brand-word">Skill<span>Setu</span></b></span>
          {!user && <p>The bridge between students and freshers and the companies that need their skills.</p>}
          {user && <p>Resume scores, job matches, week-by-week roadmaps and mock interviews for students and freshers, <em>at your own pace.</em></p>}
          <p className="foot-note"><Icon name="shield" size={18} /> A learning guide and a job board, not a recruitment agency. Its scores are not a hiring decision or a promise of a job.</p>
          {SUPPORT_EMAIL && (
            <div className="foot-contact">
              <a className="foot-pill" href={CONTACT_URL}><Icon name="mail" size={17} /> {SUPPORT_EMAIL}</a>
            </div>
          )}
        </div>
        {!user && (
          <nav className="foot-col" aria-label="Explore">
            <h3>Explore</h3>
            {EXPLORE.map(([href, text]) => <a key={href} href={href}>{text}</a>)}
          </nav>
        )}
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
          {!user && <button onClick={onHire}>I'm hiring</button>}
          {SUPPORT_EMAIL && <a href={CONTACT_URL}>Contact</a>}
          {user && <button onClick={() => open('feedback')}>Feedback</button>}
          <button onClick={() => onLegal('terms')}>Terms and Conditions</button>
          <button onClick={() => onLegal('privacy')}>Privacy Policy</button>
        </nav>
      </div>

      <div className="home-wrap foot-chips">
        <h3>Find jobs by skill</h3>
        <p>{SKILLS.map(s => <button key={s} onClick={() => onSearch(s)}>{s}</button>)}</p>
      </div>

      <div className="home-wrap foot-bottom">
        <span>© {new Date().getFullYear()} SkillSetu. Made for students and freshers in India.</span>
        <span className="foot-legal">
          {user && <span className="foot-kbd">Press <kbd>Ctrl</kbd> <kbd>K</kbd> to jump anywhere</span>}
          <button onClick={() => onLegal('terms')}>Terms</button>
          <button onClick={() => onLegal('privacy')}>Privacy</button>
        </span>
      </div>
    </footer>
  );
}
