import { HOME_FAQ } from '../../models/homeModel';
import BothSides from '../components/BothSides';
import HiringDemo from '../components/HiringDemo';
import HowItWorks from '../components/HowItWorks';
import Icon from '../components/Icon';
import Logo from '../components/Logo';
import SiteFooter from '../components/SiteFooter';
import SkillBridge from '../components/SkillBridge';

const LINKS = [['#how', 'For job seekers'], ['#hiring', 'For recruiters'], ['#sides', 'Applying'], ['#paths', 'Career paths'], ['#faq', 'Questions']];

const HIRING = [
  ['Describe the work, not the keywords.', 'The AI finds the skills in your description. You choose which ones are a must.'],
  ['Ask what a resume cannot tell you.', 'Add up to five questions, or a ten-question skill test.'],
  ['Find people who have not applied.', 'See who fits your job among people who agreed to be found, and invite them.'],
  ['Keep the whole conversation here.', 'Shortlist, chat, set interviews and answer everyone, with ready messages.'],
];

// [role, what the job is, its most asked-for skills]
const PATHS = [
  ['Frontend developer', 'Build the screens people use, in the browser and on phones.', ['HTML', 'CSS', 'JavaScript', 'React']],
  ['Backend developer', 'Build the servers, data and APIs behind an app.', ['Node.js', 'SQL', 'Python', 'Git']],
  ['Data analyst', 'Turn data into answers with spreadsheets, SQL and charts.', ['Excel', 'SQL', 'Power BI', 'Python']],
  ['Software tester', 'Find bugs before users do, by hand and with automated tests.', ['Testing', 'Selenium', 'SQL', 'Jira']],
  ['UI/UX designer', 'Design screens that are easy and pleasant to use.', ['Figma', 'Wireframes', 'User research', 'Prototyping']],
  ['Cloud engineer', 'Run apps on the cloud and keep them fast and safe.', ['Linux', 'AWS', 'Docker', 'Networking']],
];

const FAIR = [
  ['Nobody is rejected by a machine', 'The score is simple arithmetic on skills that you can check line by line. A person always decides.'],
  ['Contact details stay closed', 'A company sees an email, phone number or resume file only after it shortlists the person.'],
  ['Free on both sides', 'No fee to learn, apply or post a job. Never pay anyone who promises you a job.'],
  ['Your data stays yours', 'Before the AI reads a resume, we remove emails, phone numbers, links and the name on the first line. Delete your account at any time.'],
];

/** The home page, for visitors only. `onSignup` opens the sign-up form for job seekers, `onHire` the one for recruiters. */
export default function HomeView({ onLogin, onSignup, onHire, onLegal }) {
  return (
    <div className="home">
      <a className="skip-link" href="#top" onClick={e => { e.preventDefault(); const h = document.querySelector('#top h1'); h?.setAttribute('tabindex', '-1'); h?.focus(); }}>
        Skip to main content
      </a>
      <header className="home-top">
        <div className="home-wrap home-bar">
          <a className="home-brand" href="#top" aria-label="SkillSetu"><Logo alt="" /> <b className="brand-word">Skill<span>Setu</span></b></a>
          <nav className="home-links" aria-label="Sections">{LINKS.map(([href, text]) => <a key={href} href={href}>{text}</a>)}</nav>
          <div className="row">
            <button className="btn text" onClick={onLogin}>Log in</button>
            <button className="btn dark" onClick={onSignup}>Sign up</button>
          </div>
        </div>
      </header>

      <main id="top">
        <section className="hero">
          <div className="home-wrap hero-text">
            <h1><span>Skills on one side. Jobs on the other.</span> <span>We build the bridge.</span></h1>
            <p>Students and freshers see what a job needs and learn what is missing. Companies find them by what they can do.</p>
            <div className="hero-cta">
              <button className="btn big" onClick={onSignup}>Find a job</button>
              <button className="btn big ghost" onClick={onHire}>Hire people</button>
            </div>
          </div>
          <SkillBridge />
        </section>

        <HowItWorks onSignup={onSignup} />

        <section className="hiring" id="hiring">
          <div className="home-wrap hiring-in">
            <div>
              <h2 className="home-h2">Hiring? See who can do the job before you open a resume.</h2>
              <p className="home-sub">Post a job or an internship. Every applicant arrives already compared with the skills you asked for.</p>
              <button className="btn light big" onClick={onHire}>Post a job for free</button>
            </div>
            <HiringDemo />
            <dl>{HIRING.map(([title, text]) => <div key={title}><dt>{title}</dt><dd>{text}</dd></div>)}</dl>
          </div>
        </section>

        <section className="home-wrap home-section" id="sides">
          <div className="section-head">
            <h2 className="home-h2">One application, seen from both sides</h2>
            <p className="home-sub">No silence and no guessing. Choose a stage to see what each person sees.</p>
          </div>
          <BothSides />
        </section>

        <section className="home-wrap home-section fair">
          <h2 className="home-h2">Fair to both sides</h2>
          <dl>{FAIR.map(([title, text]) => <div key={title}><dt>{title}</dt><dd>{text}</dd></div>)}</dl>
        </section>

        <section className="home-wrap home-section" id="paths">
          <div className="section-head">
            <h2 className="home-h2">Not sure which job to aim for?</h2>
            <p className="home-sub">Start with the one that sounds closest to you. These are the skills it asks for most.</p>
          </div>
          <ul className="paths">
            {PATHS.map(([role, text, skills]) => (
              <li key={role}>
                <button onClick={onSignup}>
                  <b>{role}</b><span>{text}</span>
                  <span className="path-skills">{skills.map(s => <i key={s}>{s}</i>)}</span>
                  <Icon name="arrow" size={20} />
                </button>
              </li>
            ))}
          </ul>
        </section>

        <section className="home-wrap home-section" id="faq">
          <h2 className="home-h2">Questions</h2>
          <div className="faq-two">
            {[['Job seekers', HOME_FAQ.seeker], ['Recruiters', HOME_FAQ.recruiter]].map(([who, list]) => (
              <div key={who} className="faq">
                <h3>{who}</h3>
                {list.map(([q, a]) => <details key={q}><summary>{q}</summary><p className="mute">{a}</p></details>)}
              </div>
            ))}
          </div>
        </section>

        <section className="doors" aria-label="Get started">
          <div className="door seeker">
            <h2>Looking for a job?</h2>
            <p>Upload your resume to see your first match.</p>
            <button className="btn big" onClick={onSignup}>Create a job seeker account</button>
          </div>
          <div className="door company">
            <h2>Looking for people?</h2>
            <p>Add your company and post your first job today.</p>
            <button className="btn big light" onClick={onHire}>Create a recruiter account</button>
          </div>
        </section>
      </main>

      <SiteFooter open={onSignup} onSearch={onSignup} onHire={onHire} onLegal={onLegal} />
    </div>
  );
}
