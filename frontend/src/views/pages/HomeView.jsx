import { useState } from 'react';
import { displayName } from '../../models/authModel';
import { jobSearchModel } from '../../models/jobSearchModel';
import HeroArt from '../components/HeroArt';
import Icon from '../components/Icon';
import Logo from '../components/Logo';

// [title, text, the page it opens once logged in, the button text, icon]
const STEPS = [
  ['Upload your resume', 'Add a PDF or Word file. Get a strength score out of 100, check the skills it found, and fix anything that is wrong.', 'resumes', 'Open Resumes', 'resume'],
  ['Match a real job', 'Paste a job description or search remote jobs open in India. See your score and exactly how it was worked out.', 'match', 'Open Job match', 'target'],
  ['Follow your roadmap', 'Get a week-by-week plan for your missing skills that fits the hours you have, with free learning links.', 'roadmap', 'Open Roadmap', 'map'],
  ['Practise and track', 'Take multiple-choice tests on your weak skills, and see every result on your Results page.', 'results', 'Open Results', 'trophy'],
];

// The quick starts under the headline: [label, icon, page once logged in].
const STARTS = [
  ['Check my resume', 'resume', 'resumes'],
  ['Match a job', 'target', 'match'],
  ['Take a practice test', 'chat', 'interview'],
];

const MYTHS = [
  ['“I need work experience before I apply.”', 'Most entry-level jobs ask for skills, not years. A project that shows a skill counts as proof.'],
  ['“I have to learn everything in the job post.”', 'Required skills matter most. Your roadmap starts with those and leaves the nice-to-haves for later.'],
  ['“A low score means I am not good enough.”', 'It means you know what to learn next. Most people raise their score within a few weeks.'],
];

const FIRST_TEN = [
  'Upload your resume and see its strength score, with tips for every missing point.',
  'Paste a job you like. You get a match score and your skill gaps, most important first.',
  'Pick your hours per week, and get a plan you can start today.',
];

const TRUST = [
  ['check', 'Scores you can check', 'The AI only reads your resume and the job. The score is simple arithmetic that you can see line by line.'],
  ['lock', 'Your data stays yours', 'Names, emails, phone numbers and links are removed before the AI reads your resume. Delete everything at any time.'],
  ['gift', 'Free for students', 'No fees and no trial that runs out. You only need an account so your work is saved.'],
  ['compass', 'Made for beginners', 'Roadmaps and practice tests start from the basics of what you are missing.'],
];

// [role to search, icon, color, what the job is, its most asked-for skills]
const PATHS = [
  ['Frontend developer', 'code', 'blue', 'Build the screens people use, in the browser and on phones.', ['HTML', 'CSS', 'JavaScript', 'React']],
  ['Backend developer', 'database', 'teal', 'Build the servers, data and APIs behind an app.', ['Node.js', 'SQL', 'Python', 'Git']],
  ['Data analyst', 'chart', 'amber', 'Turn data into answers with spreadsheets, SQL and charts.', ['Excel', 'SQL', 'Power BI', 'Python']],
  ['Software tester', 'bug', 'rose', 'Find bugs before users do, by hand and with automated tests.', ['Testing', 'Selenium', 'SQL', 'Jira']],
  ['UI/UX designer', 'pen', 'violet', 'Design screens that are easy and pleasant to use.', ['Figma', 'Wireframes', 'User research', 'Prototyping']],
  ['Cloud engineer', 'cloud', 'sky', 'Run apps on the cloud and keep them fast and safe.', ['Linux', 'AWS', 'Docker', 'Networking']],
];

// A made-up example, so visitors can see what a result looks like before they sign up.
const SAMPLE = {
  strength: 72,
  parts: [['Skills listed', 25, 25], ['Skills backed by proof', 15, 25], ['Work experience', 12, 20], ['Projects', 20, 20]],
  match: 64,
  gaps: [['SQL', 'missing'], ['Docker', 'missing'], ['React', 'weak']],
  week: ['SQL basics: SELECT, JOIN, GROUP BY', 'Build a small database for your todo app', 'Docker: run your app in a container'],
};

const FAQ = [
  ['How is the resume strength worked out?', 'Five parts add up to 100: how many skills you list, how many of them a project or job backs up, your work experience, your projects and your education. Every missing point comes with a tip, and the score updates as you edit.'],
  ['Is it really free?', 'Yes. You need an account so your resumes, matches and roadmaps are saved, and you can delete all of it at any time.'],
  ['Which jobs can I match against?', 'Any job: paste its description. You can also search remote jobs open to people in India from inside the app.'],
  ['Do I need experience to use it?', 'No. It is made for students and freshers. Projects count as proof of a skill, and roadmaps start from the basics.'],
];

const POPULAR_SKILLS = ['Python', 'SQL', 'JavaScript', 'React', 'Excel', 'Git', 'Java', 'Node.js', 'Power BI', 'Docker', 'Figma', 'AWS', 'Linux', 'Communication'];

/**
 * The home page. Visitors get buttons to sign up or log in. A logged-in user (with `go`) sees it
 * inside the navigation bar, with buttons that open their own pages.
 */
export default function HomeView({ user, go, onLogin, onSignup }) {
  // Inside the logged-in layout, which already has the page's <main>.
  const Body = user ? 'div' : 'main';
  const open = page => (user ? go(page) : onSignup());
  const searchFor = (role, beginner = true) => {
    if (!user) return onSignup();
    jobSearchModel.setPending(role, beginner);
    go('match');
  };

  return (
    <div className="home">
      {!user && (
        <header className="home-top">
          <div className="home-wrap home-bar">
            <a className="home-brand" href="#top" aria-label="SkillBridge AI"><Logo /> SkillBridge <span>AI</span></a>
            <nav className="home-links" aria-label="Sections">
              <a href="#how">How it works</a>
              <a href="#paths">Career paths</a>
              <a href="#sample">Sample result</a>
              <a href="#faq">Questions</a>
            </nav>
            <div className="row">
              <button className="btn text" onClick={onLogin}>Log in</button>
              <button className="btn dark" onClick={onSignup}>Sign up</button>
            </div>
          </div>
        </header>
      )}

      <Body id="top">
        <section className="home-wrap hero-shell">
          <div className="hero-grid">
            <div className="hero-panel">
              <p className="hero-badge"><Icon name="check" size={16} />{user ? `Welcome back, ${displayName(user)}` : 'Build Skills. Unlock Opportunities.'}</p>
              <h1>Find out what to learn for <em>the job you want.</em></h1>
              <p className="hero-lead">
                Upload your resume and a job description. SkillBridge AI shows how well you match, which
                skills are missing, and builds a weekly plan to close the gap.
              </p>
              <ul className="hero-checks">
                <li><Icon name="check" size={16} />Resume strength score</li>
                <li><Icon name="check" size={16} />Skill gaps, ranked</li>
                <li><Icon name="check" size={16} />Week-by-week plan</li>
              </ul>
              <div className="row hero-cta">
                {user ? (
                  <>
                    <button className="btn light big" onClick={() => go('dashboard')}>Open my dashboard</button>
                    <button className="btn outline-light big" onClick={() => go('match')}>Find a job match</button>
                  </>
                ) : (
                  <>
                    <button className="btn light big" onClick={onSignup}>Get started free</button>
                    <a className="btn outline-light big" href="#how">See how it works ↓</a>
                  </>
                )}
              </div>
              <p className="hero-small">Not sure where to start?</p>
              <div className="hero-starts">
                {STARTS.map(([label, icon, page]) => (
                  <button key={label} className="start-chip" onClick={() => open(page)}><Icon name={icon} size={16} />{label}</button>
                ))}
                <a className="start-chip ghosty" href="#paths"><Icon name="compass" size={16} />Browse career paths</a>
              </div>
            </div>
            <div className="hero-visual">
              <HeroArt />
              <div className="hero-float">
                <span className="hero-float-icon"><Icon name="clock" size={18} /></span>
                <span><b>Learn at your pace</b><span>2 to 20 hours a week</span></span>
              </div>
            </div>
          </div>
          <HeroSearch onSearch={searchFor} />
        </section>

        <section className="home-wrap home-section">
          <div className="panel">
            <p className="eyebrow">Before you start</p>
            <h2 className="home-h2 left">A few things worth knowing</h2>
            <div className="myths">
              {MYTHS.map(([myth, truth]) => (
                <div key={myth} className="myth"><p className="myth-q">{myth}</p><p>{truth}</p></div>
              ))}
            </div>
            <div className="first-ten">
              <div>
                <h3><Icon name="clock" size={18} />Your first 10 minutes</h3>
                <ol className="num-list">{FIRST_TEN.map(text => <li key={text}>{text}</li>)}</ol>
              </div>
              <aside className="soft-card">
                <h3><Icon name="compass" size={18} />Not sure what to aim for?</h3>
                <p className="mute small">Start from a role many students pick first.</p>
                <ul className="link-list">
                  {PATHS.slice(0, 3).map(([role]) => (
                    <li key={role}><button onClick={() => searchFor(role)}>{role}<Icon name="arrow" size={16} /></button></li>
                  ))}
                </ul>
                <a className="see-all" href="#paths">See all paths <Icon name="arrow" size={16} /></a>
              </aside>
            </div>
          </div>
        </section>

        <section className="home-wrap home-section trust-row">
          <div className="panel trust">
            {TRUST.map(([icon, title, text]) => (
              <div key={title} className="trust-item">
                <span className="icon-tile blue"><Icon name={icon} size={20} /></span>
                <div><h3>{title}</h3><p className="mute">{text}</p></div>
              </div>
            ))}
          </div>
          <aside className="panel cta-card">
            <h2>Start with your resume, <em>no pressure.</em></h2>
            <p className="mute">See your strength score in about a minute. Nothing is shared, and you can delete it any time.</p>
            <button className="btn big" onClick={() => open('resumes')}>{user ? 'Open my resumes' : 'Try it with my resume'}<Icon name="arrow" size={18} /></button>
          </aside>
        </section>

        <section className="home-wrap home-section" id="how">
          <SectionHead eyebrow="How it works" title="How it works" sub="From resume to ready, in four steps." />
          <ol className="home-steps">
            {STEPS.map(([title, text, page, action, icon], i) => (
              <li key={title} className="tile">
                <div className="tile-top">
                  <span className="icon-tile blue"><Icon name={icon} size={20} /></span>
                  <span className="step-num" aria-hidden="true">0{i + 1}</span>
                </div>
                <h3>{title}</h3>
                <p className="mute">{text}</p>
                {user && <button className="home-go" onClick={() => go(page)}>{action} →</button>}
              </li>
            ))}
          </ol>
        </section>

        <section className="home-wrap home-section" id="paths">
          <SectionHead eyebrow="Career paths" title="Choose the path that fits." sub="Each role asks for different skills. Start with the one that sounds closest to what you want." />
          <ul className="paths">
            {PATHS.map(([role, icon, color, text, skills]) => (
              <li key={role} className="tile path">
                <span className={`icon-tile ${color}`}><Icon name={icon} size={20} /></span>
                <h3>{role}</h3>
                <p className="mute">{text}</p>
                <p className="skill-chips">{skills.map(s => <span key={s}>{s}</span>)}</p>
                <button className="home-go" onClick={() => searchFor(role)}>Find {role.toLowerCase()} jobs <Icon name="arrow" size={16} /></button>
              </li>
            ))}
          </ul>
        </section>

        <section className="home-wrap home-section" id="sample">
          <SectionHead eyebrow="A sample result" title="See exactly where you stand" sub="This is what one resume and one job description turn into. The numbers here are an example." />
          <div className="sample-grid">
            <article className="tile sample-card">
              <h3>Resume strength</h3>
              <p className="sample-big">{SAMPLE.strength}<span>%</span></p>
              <ul className="sample-parts">
                {SAMPLE.parts.map(([label, got, max]) => (
                  <li key={label}>
                    <span>{label}</span>
                    <span className="strength-bar" aria-hidden="true"><i style={{ width: `${(got / max) * 100}%` }} /></span>
                    <span className="num">{got}/{max}</span>
                  </li>
                ))}
              </ul>
            </article>
            <article className="tile sample-card">
              <h3>Match with “Junior Data Analyst”</h3>
              <p className="sample-big">{SAMPLE.match}<span>%</span></p>
              <p className="mute small">Skills to work on, most important first:</p>
              <ul className="sample-gaps">
                {SAMPLE.gaps.map(([skill, status]) => <li key={skill}><b>{skill}</b><span className={`gap-tag gap-tag-${status}`}>{status === 'missing' ? 'not on resume' : 'needs proof'}</span></li>)}
              </ul>
            </article>
            <article className="tile sample-card">
              <h3>Your roadmap, week 1</h3>
              <p className="mute small">6 hours this week</p>
              <ol className="sample-week">
                {SAMPLE.week.map(task => <li key={task}>{task}</li>)}
              </ol>
            </article>
          </div>
        </section>

        <section className="home-wrap home-section" id="faq">
          <SectionHead eyebrow="Questions" title="Questions" />
          <div className="faq">
            {FAQ.map(([q, a]) => (
              <details key={q}>
                <summary>{q}</summary>
                <p className="mute">{a}</p>
              </details>
            ))}
          </div>
        </section>

        <section className="home-wrap home-section">
          <div className="final-band">
            {user ? (
              <>
                <div>
                  <h2>Ready for your next step?</h2>
                  <p>Practise with a mock interview, or check how your roadmap is going.</p>
                </div>
                <div className="row">
                  <button className="btn light big" onClick={() => go('interview')}>Take a mock interview</button>
                  <button className="btn outline-light big" onClick={() => go('roadmap')}>View my roadmap</button>
                </div>
              </>
            ) : (
              <>
                <div>
                  <h2>Ready to see where you stand?</h2>
                  <p>Your first match takes a few minutes: a resume and a job description are all you need.</p>
                </div>
                <button className="btn light big" onClick={onSignup}>Create your free account</button>
              </>
            )}
          </div>
        </section>
      </Body>

      {!user && <HomeFooter onSignup={onSignup} />}
    </div>
  );
}

function SectionHead({ eyebrow, title, sub }) {
  return (
    <div className="section-head">
      {eyebrow !== title && <p className="eyebrow">{eyebrow}</p>}
      <h2 className="home-h2">{title}</h2>
      {sub && <p className="home-sub">{sub}</p>}
    </div>
  );
}

/** The search bar under the hero: the job you want and the level. */
function HeroSearch({ onSearch }) {
  const [role, setRole] = useState('');
  const [beginner, setBeginner] = useState(true);
  return (
    <form className="hero-search" role="search" onSubmit={e => { e.preventDefault(); onSearch(role || 'Software developer', beginner); }}>
      <label className="hs-field">
        <Icon name="search" size={18} />
        <span><small>Job you want</small><input value={role} onChange={e => setRole(e.target.value)} placeholder="e.g. Data analyst" aria-label="Job you want" /></span>
      </label>
      <label className="hs-field">
        <Icon name="chart" size={18} />
        <span>
          <small>Level</small>
          <select aria-label="Level" value={beginner ? 'entry' : 'any'} onChange={e => setBeginner(e.target.value === 'entry')}>
            <option value="entry">Entry-level only</option>
            <option value="any">Any level</option>
          </select>
        </span>
      </label>
      <span className="hs-field hs-where"><Icon name="map" size={18} /><span><small>Where</small><b>Remote, open in India</b></span></span>
      <button className="btn big">Find jobs <Icon name="arrow" size={18} /></button>
    </form>
  );
}

function HomeFooter({ onSignup }) {
  return (
    <footer className="site-foot">
      <div className="foot-strip">
        <div className="home-wrap foot-strip-in">
          <p><b>Your privacy comes first.</b> Your name, email, phone number and links are removed before the AI reads your resume.</p>
          <button className="btn light" onClick={onSignup}>Join for free</button>
        </div>
      </div>
      <div className="home-wrap foot-main">
        <div className="foot-brand">
          <span className="home-brand"><Logo /> SkillBridge <span>AI</span></span>
          <p>See how your resume fits a job, learn what is missing, and practise until you are ready. <em>At your own pace.</em></p>
        </div>
        <nav className="foot-col" aria-label="Product">
          <h3>Product</h3>
          <a href="#how">How it works</a><a href="#sample">Sample result</a><a href="#faq">Questions</a>
        </nav>
        <nav className="foot-col" aria-label="Career paths">
          <h3>Career paths</h3>
          {PATHS.slice(0, 4).map(([role]) => <a key={role} href="#paths">{role}</a>)}
        </nav>
        <nav className="foot-col" aria-label="Features">
          <h3>Features</h3>
          <span>Resume strength</span><span>Job match</span><span>Learning roadmap</span><span>Mock interviews</span>
        </nav>
      </div>
      <div className="home-wrap foot-chips">
        <h3>Popular skills</h3>
        <p>{POPULAR_SKILLS.map(s => <span key={s}>{s}</span>)}</p>
      </div>
      <div className="home-wrap foot-bottom">
        <span>© {new Date().getFullYear()} SkillBridge AI</span>
        <span>Build Skills. Unlock Opportunities.</span>
      </div>
    </footer>
  );
}
