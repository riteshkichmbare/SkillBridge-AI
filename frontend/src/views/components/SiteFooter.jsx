import { CONTACT_URL, SUPPORT_EMAIL } from '../pages/LegalView';
import Icon from './Icon';
import Logo from './Logo';

const ROLES = ['Frontend developer', 'Backend developer', 'Data analyst', 'Software tester', 'UI/UX designer', 'Cloud engineer'];
const SKILLS = ['Python', 'SQL', 'JavaScript', 'React', 'Excel', 'Git', 'Java', 'Node.js', 'Power BI', 'Docker', 'Figma', 'AWS', 'Linux', 'Communication'];
// [link text, the page it opens once logged in]
const RECRUITER_FEATURES = [['Dashboard', 'dashboard'], ['My jobs', 'postings'], ['Post a job', 'postjob'], ['Company details', 'company']];
const FEATURES = [['Resume strength', 'resumes'], ['Find and match jobs', 'openings'], ['Fake job detector', 'jobcheck'], ['Learning roadmap', 'roadmap'], ['Mock interview', 'interview'], ['Progress charts', 'results']];

/**
 * The big footer. Visitors see it under the home page, with links to its sections; logged-in users
 * see it under every page.
 * `open(page)` opens one of the user's pages (visitors are sent to sign up instead), `onSearch(role)`
 * searches jobs for a role or skill, `onHire` opens the sign-up form for recruiters, and `onLegal(doc)` opens the Terms or the Privacy Policy.
 */
export default function SiteFooter({ user, recruiter, open, onSearch, onSignup, onHire, onLogin, onLegal }) {
  return (
    <footer className="site-foot no-print">
      <div className="foot-strip">
        <div className="home-wrap foot-strip-in">
          {recruiter
            ? <p><b>Hiring?</b> Posting jobs is free. Never ask an applicant for money, bank details or an OTP.</p>
            : <p><b>Looking for a job?</b> SkillSetu is free and is not a recruitment agency. Never pay anyone who promises you a job.</p>}
          {recruiter ? (
            <div className="foot-strip-btns">
              <button className="btn light" onClick={() => open('postjob')}><Icon name="plus" size={16} /> Post a job</button>
            </div>
          ) : user ? (
            <div className="foot-strip-btns">
              <button className="btn light" onClick={() => open('openings')}><Icon name="target" size={16} /> Find a job to match</button>
            </div>
          ) : (
            <div className="foot-strip-btns">
              <button className="btn light" onClick={onSignup}><Icon name="spark" size={16} /> Join for free</button>
              <button className="btn foot-ghost" onClick={onLogin}>I have an account</button>
            </div>
          )}
        </div>
      </div>

      <div className={`home-wrap foot-main${user ? ' foot-user' : ''}`}>
        <div className="foot-brand">
          <span className="foot-logo"><Logo alt="" /> <b className="brand-word">Skill<span>Setu</span></b></span>
          {recruiter
            ? <p>Find students and freshers by what they can do, <em>not only by what they list.</em></p>
            : <p>Resume scores, job matches, week-by-week roadmaps and mock interviews for students and freshers, <em>at your own pace.</em></p>}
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
            <a href="#how">How it works</a>
            <a href="#paths">Career paths</a>
            <a href="#sample">Sample result</a>
            <a href="#faq">Questions</a>
          </nav>
        )}
        <nav className="foot-col" aria-label="Features">
          <h3>Features</h3>
          {(recruiter ? RECRUITER_FEATURES : FEATURES).map(([text, page]) => <button key={text} onClick={() => open(page)}>{text}</button>)}
        </nav>
        {!recruiter && (
          <nav className="foot-col" aria-label="Jobs">
            <h3>Jobs</h3>
            {ROLES.map(role => <button key={role} onClick={() => onSearch(role)}>{role}</button>)}
          </nav>
        )}
        <nav className="foot-col" aria-label="Company">
          <h3>Company</h3>
          {!user && <a href="#how">About</a>}
          {!user && <button onClick={onHire}>I'm hiring</button>}
          {SUPPORT_EMAIL && <a href={CONTACT_URL}>Contact</a>}
          {user && <button onClick={() => open('feedback')}>Feedback</button>}
          <button onClick={() => onLegal('terms')}>Terms and Conditions</button>
          <button onClick={() => onLegal('privacy')}>Privacy Policy</button>
        </nav>
      </div>

      {!recruiter && (
        <div className="home-wrap foot-chips">
          <h3>Find jobs by skill</h3>
          <p>{SKILLS.map(s => <button key={s} onClick={() => onSearch(s)}>{s}</button>)}</p>
        </div>
      )}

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
