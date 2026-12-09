import HeroArt from '../components/HeroArt';
import Logo from '../components/Logo';

// [title, text, the page it opens once logged in, the button text]
const STEPS = [
  ['Upload your resume', 'Add a PDF or Word file. Check the skills it found, and fix anything that is wrong.', 'resumes', 'Open Resumes'],
  ['Match a real job', 'Paste a job description or search remote jobs open in India. See your score and exactly how it was worked out.', 'match', 'Open Job match'],
  ['Follow your roadmap', 'Get a week-by-week plan for your missing skills that fits the hours you have, with free learning links.', 'roadmap', 'Open Roadmap'],
  ['Practise and track', 'Take multiple-choice tests on your weak skills, and see every result on your Results page.', 'results', 'Open Results'],
];

const REASONS = [
  ['Scores you can check', 'The AI only reads your resume and the job. The score itself is simple arithmetic: required skills count double, and a skill shown in a project counts more than one that is only listed.'],
  ['Made for beginners', 'Roadmaps and test questions start from the basics of what you are missing, and job search can show entry-level jobs only.'],
  ['Your data stays yours', 'Your name, email, phone number and links are removed before your resume is sent to the AI. Delete your account and all your data at any time.'],
];

/**
 * The home page. Visitors get buttons to sign up or log in. A logged-in user (with `go`) sees it
 * inside the navigation bar, with buttons that open their own pages.
 */
export default function HomeView({ user, go, onLogin, onSignup }) {
  // Inside the logged-in layout, which already has the page's <main>.
  const Body = user ? 'div' : 'main';
  return (
    <div className="home">
      {!user && (
        <header className="home-top">
          <div className="home-wrap home-bar">
            <span className="home-brand"><Logo /> SkillBridge AI</span>
            <div className="row">
              <button className="btn ghost" onClick={onLogin}>Log in</button>
              <button className="btn" onClick={onSignup}>Sign up</button>
            </div>
          </div>
        </header>
      )}

      <Body>
        <section className="home-hero">
          <div className="home-wrap home-hero-grid">
            <div>
              <p className="home-kicker">{user ? `Welcome back, ${user.email.split('@')[0]}` : 'Build Skills. Unlock Opportunities.'}</p>
              <h1>Find out what to learn for <span className="home-grad">the job you want.</span></h1>
              <p className="home-lead">
                Upload your resume and a job description. SkillBridge AI shows how well you match, which
                skills are missing, and builds a weekly plan to close the gap.
              </p>
              <div className="row home-cta">
                {user ? (
                  <>
                    <button className="btn home-big" onClick={() => go('dashboard')}>Open my dashboard</button>
                    <button className="btn ghost home-big" onClick={() => go('match')}>Find a job match</button>
                  </>
                ) : (
                  <>
                    <button className="btn home-big" onClick={onSignup}>Get started free</button>
                    <a className="home-link" href="#how">See how it works ↓</a>
                  </>
                )}
              </div>
              {!user && <p className="mute home-small">Free to use. Delete your account and data at any time.</p>}
            </div>
            <HeroArt />
          </div>
        </section>

        <section className="home-section" id="how">
          <div className="home-wrap">
            <h2 className="home-h2">How it works</h2>
            <p className="home-sub">From resume to ready, in four steps.</p>
            <ol className="home-steps">
              {STEPS.map(([title, text, page, action], i) => (
                <li key={title} className="home-card">
                  <span className="home-num" aria-hidden="true">{i + 1}</span>
                  <h3>{title}</h3>
                  <p className="mute">{text}</p>
                  {user && <button className="home-go" onClick={() => go(page)}>{action} →</button>}
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section className="home-section home-alt">
          <div className="home-wrap">
            <h2 className="home-h2">Why SkillBridge AI</h2>
            <div className="home-reasons">
              {REASONS.map(([title, text]) => (
                <div key={title} className="home-card">
                  <h3>{title}</h3>
                  <p className="mute">{text}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="home-section">
          <div className="home-wrap home-final">
            {user ? (
              <>
                <h2 className="home-h2">Ready for your next step?</h2>
                <p className="home-sub">Practise with a mock interview, or check how your roadmap is going.</p>
                <div className="row home-final-row">
                  <button className="btn home-big" onClick={() => go('interview')}>Take a mock interview</button>
                  <button className="btn ghost home-big" onClick={() => go('roadmap')}>View my roadmap</button>
                </div>
              </>
            ) : (
              <>
                <h2 className="home-h2">Ready to see where you stand?</h2>
                <p className="home-sub">Your first match takes a few minutes: a resume and a job description are all you need.</p>
                <button className="btn home-big" onClick={onSignup}>Create your free account</button>
              </>
            )}
          </div>
        </section>
      </Body>

      <footer className="home-foot">
        <div className="home-wrap home-bar">
          <span className="home-brand"><Logo /> SkillBridge AI</span>
          <span className="mute">Build Skills. Unlock Opportunities. · © {new Date().getFullYear()}</span>
        </div>
      </footer>
    </div>
  );
}
