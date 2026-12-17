import Icon from '../components/Icon';
import Logo from '../components/Logo';
import { CONTACT_URL, SUPPORT_EMAIL } from '../pages/LegalView';

// [link text, the page it opens]
const HIRING = [['Dashboard', 'dashboard'], ['Manage jobs', 'postings'], ['Post a job', 'postjob']];
const ACCOUNT = [['Company details', 'company'], ['Settings', 'settings']];
const STEPS = [
  ['Post a job', 'Describe the work. The AI finds the skills in it.'],
  ['Compare applicants', 'The best skill match comes first. Open each resume.'],
  ['Shortlist', 'See their email and phone, and chat.'],
  ['Interview and select', 'Set a time. They confirm it or ask for another.'],
];

/** The footer under every page of the Recruiter portal. `open(page)` opens a page. */
export default function RecruiterFooter({ open }) {
  // The rules are one part of the Terms, so scroll to it once that page is shown. Its code may still be
  // downloading, so look again every tenth of a second, for up to 3 seconds.
  const openRules = () => {
    open('terms');
    const scroll = (tries = 30) => {
      const rules = document.getElementById('rules-for-recruiters');
      if (rules) rules.scrollIntoView();
      else if (tries > 0) setTimeout(scroll, 100, tries - 1);
    };
    setTimeout(scroll, 100);
  };
  const links = list => list.map(([text, page]) => <button key={page} onClick={() => open(page)}>{text}</button>);

  return (
    <footer className="site-foot no-print">
      <div className="foot-strip">
        <div className="home-wrap foot-strip-in">
          <p><b>Need someone for your team?</b> Posting a job is free, and students and freshers can apply right away.</p>
          <div className="foot-strip-btns">
            <button className="btn light" onClick={() => open('postjob')}><Icon name="plus" size={16} /> Post a job</button>
          </div>
        </div>
      </div>

      <div className="home-wrap foot-main foot-user">
        <div className="foot-brand">
          <span className="foot-logo"><Logo alt="" /> <b className="brand-word">Skill<span>Setu</span></b></span>
          <p>Find students and freshers by what they can do, <em>not only by what they list.</em></p>
          <p className="foot-note"><Icon name="shield" size={18} /> Never ask an applicant for money, bank details or an OTP. The match score compares skills only: the decision is yours.</p>
          {SUPPORT_EMAIL && (
            <div className="foot-contact">
              <a className="foot-pill" href={CONTACT_URL}><Icon name="mail" size={17} /> {SUPPORT_EMAIL}</a>
            </div>
          )}
        </div>
        <nav className="foot-col" aria-label="Hiring"><h2>Hiring</h2>{links(HIRING)}</nav>
        <nav className="foot-col" aria-label="Your company"><h2>Your company</h2>{links(ACCOUNT)}</nav>
        <nav className="foot-col" aria-label="Help and rules">
          <h2>Help and rules</h2>
          <button onClick={openRules}>Rules for recruiters</button>
          <button onClick={() => open('feedback')}>Feedback</button>
          <button onClick={() => open('terms')}>Terms and Conditions</button>
          <button onClick={() => open('privacy')}>Privacy Policy</button>
        </nav>
      </div>

      <div className="home-wrap foot-how">
        <h2>How hiring works</h2>
        <ol>{STEPS.map(([name, text]) => <li key={name}><b>{name}</b><span>{text}</span></li>)}</ol>
      </div>

      <div className="home-wrap foot-bottom">
        <span>© {new Date().getFullYear()} SkillSetu for recruiters. Made in India.</span>
        <span className="foot-kbd">Press <kbd>Ctrl</kbd> <kbd>K</kbd> to jump anywhere</span>
      </div>
    </footer>
  );
}
