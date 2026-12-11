import { useState } from 'react';
import { displayName } from '../../models/authModel';
import { jobSearchModel } from '../../models/jobSearchModel';
import HeroArt from '../components/HeroArt';
import Icon from '../components/Icon';
import { PlaceList } from '../components/JobSearch';
import Logo from '../components/Logo';
import ScrollProgress from '../components/ScrollProgress';
import SiteFooter from '../components/SiteFooter';

// [title, text, the page it opens once logged in, the button text, icon]
const STEPS = [
  ['Upload and improve your resume', 'Add a PDF or Word file and get a strength score out of 100. The resume improver checks it like an ATS, rewrites weak lines, and writes a tailored resume and cover letter.', 'resumes', 'Open Resumes', 'resume'],
  ['Match a real job', 'Paste a job description or search remote jobs open in India. See your score, exactly how it was worked out, and which skills are missing.', 'match', 'Open Job match', 'target'],
  ['Learn on your roadmap', 'A week-by-week plan that fits your hours. Every task has something to read, video lectures, and a quick game that teaches the topic as you play.', 'roadmap', 'Open Roadmap', 'map'],
  ['Practise and prove it', 'Take practice tests, earn a Verified badge for each skill you pass, and share your badges on a public profile. The bell reminds you to keep going.', 'results', 'Open Results', 'trophy'],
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

const FAQ_MORE = [
  ['How do the practice tests work?', 'Each test has ten multiple-choice questions on the skills from one of your job matches. You get a score straight away, the skills you got wrong, and a button to practise only those again.'],
  ['What is in a roadmap task?', 'Something to read, a row of full video courses on the topic, and Skill Quest: a short game where you match key terms, then answer quick questions that explain each answer.'],
  ['What is a Verified skill badge?', 'Take a ten-question test on one skill. Score 80% or more and the skill is Verified: it shows on your profile and counts as proven in new job matches.'],
  ['Are my results saved?', 'Yes. Every match and test is saved on your Results page, with a chart of your scores over time, so you can see yourself improve.'],
];

// The tabs in "Pick a starting point": [tab, eyebrow, heading, text, button, page, list title, items].
const STARTING_POINTS = [
  ['From your resume', 'Start with your resume', 'A score out of 100, with a tip for every missing point.', 'Upload a PDF or Word file. SkillBridge AI finds your skills, checks which ones a project or job backs up, and tells you what to add.', 'Check my resume', 'resumes', 'Example tips', [
    'Add a project that uses SQL, so the skill has proof.',
    'Say what your internship changed, with a number.',
    'List the tools you used in your final-year project.',
  ]],
  ['From a job description', 'Start with a job you like', 'Your match and skill gaps for that exact role.', 'Paste any job description, or search remote jobs open in India. You see your score, how it was worked out, and what is missing, most important first.', 'Match a job now', 'match', 'Example gaps for a data analyst job', [
    'SQL: asked for, but not on your resume.',
    'Power BI: on your resume, but nothing shows you used it.',
    'Excel: you are ready.',
  ]],
  ['From a skill gap', 'Start with what you are missing', 'Practice tests and a weekly plan for your weak skills.', 'Turn a match into a week-by-week roadmap that fits your hours, then take a ten-question test on the same skills to check you are ready.', 'Plan my learning', 'roadmap', 'Example practice questions', [
    'Which SQL clause filters groups after GROUP BY?',
    'In Git, what does a pull request ask for?',
    'In React, what makes a component draw itself again?',
  ]],
];

const AUDIENCE = [
  ['Final-year students', 'Get ready for campus placements: know which skills the companies visiting your college ask for.'],
  ['Freshers', 'Looking for a first job? Turn projects into proof and apply where your match is strongest.'],
  ['Career switchers', 'Moving into tech from another field? See what carries over and what to learn first.'],
  ['Back after a break', 'Returning to work? Find out what changed in your field and catch up at your own pace.'],
];

/**
 * The home page. Visitors get buttons to sign up or log in. A logged-in user (with `go`) sees it
 * inside the navigation bar, with buttons that open their own pages.
 */
export default function HomeView({ user, go, onLogin, onSignup, onLegal }) {
  // Inside the logged-in layout, which already has the page's <main>.
  const Body = user ? 'div' : 'main';
  const open = page => (user ? go(page) : onSignup());
  const searchFor = (role, beginner = true, place = '') => {
    if (!user) return onSignup();
    jobSearchModel.setPending(role, beginner, place);
    go('match');
  };

  return (
    <div className="home">
      <ScrollProgress />
      {!user && (
        <a className="skip-link" href="#top" onClick={e => { e.preventDefault(); const h = document.querySelector('#top h1'); h?.setAttribute('tabindex', '-1'); h?.focus(); }}>
          Skip to main content
        </a>
      )}
      {!user && (
        <header className="home-top">
          <div className="home-wrap home-bar">
            <a className="home-brand" href="#top" aria-label="SkillBridge AI"><Logo alt="" /> SkillBridge <span>AI</span></a>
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
              <HeroPreview />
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

        <StartingPoints open={open} />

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

        <PracticeBand user={user} open={open} />

        <section className="home-wrap home-section">
          <SectionHead eyebrow="Who it is for" title="Wherever you are starting from." />
          <ul className="audience">
            {AUDIENCE.map(([who, text], i) => (
              <li key={who} className="tile">
                <span className="audience-num" aria-hidden="true">0{i + 1}</span>
                <h3>{who}</h3>
                <p className="mute">{text}</p>
              </li>
            ))}
          </ul>
        </section>

        <section className="home-wrap home-section faq-split" id="faq">
          <div className="section-head">
            <p className="eyebrow">Questions</p>
            <h2 className="home-h2">Your questions, answered.</h2>
            <p className="home-sub">Anything else? The Privacy Policy explains what happens to your resume.</p>
          </div>
          <div className="faq">
            {[...FAQ, ...FAQ_MORE].map(([q, a], i) => (
              <details key={q} open={i === 0}>
                <summary>{q}</summary>
                <p className="mute">{a}</p>
              </details>
            ))}
          </div>
        </section>

        <section className="home-wrap home-section final-cta">
          <h2 className="home-h2">{user ? 'Ready for your next step?' : 'Go into your next interview prepared.'}</h2>
          <p className="home-sub">{user ? 'Practise with a mock interview, or check how your roadmap is going.' : 'Your first match takes a few minutes: a resume and a job description are all you need.'}</p>
          <div className="row final-cta-btns">
            {user ? (
              <>
                <button className="btn big" onClick={() => go('interview')}>Take a mock interview <Icon name="arrow" size={18} /></button>
                <button className="btn ghost big" onClick={() => go('roadmap')}>View my roadmap</button>
              </>
            ) : (
              <button className="btn big" onClick={onSignup}>Create your free account <Icon name="arrow" size={18} /></button>
            )}
          </div>
          <div className="final-art" aria-hidden="true">
            <HeroArt />
            <span className="bubble b1"><Icon name="target" size={14} />Matched 82%</span>
            <span className="bubble b2"><Icon name="map" size={14} />Week 3 of 6</span>
            <span className="bubble b3"><Icon name="retry" size={14} />Practised 3 times</span>
            <span className="bubble b4"><Icon name="trophy" size={14} />Got the interview</span>
          </div>
        </section>
      </Body>

      {!user && <SiteFooter open={onSignup} onSearch={onSignup} onSignup={onSignup} onLogin={onLogin} onLegal={onLegal} />}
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
  const [place, setPlace] = useState('');
  return (
    <form className="hero-search" role="search" onSubmit={e => { e.preventDefault(); onSearch(role || 'Software developer', beginner, place); }}>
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
      <label className="hs-field">
        <Icon name="map" size={18} />
        <span>
          <small>Where</small>
          <input value={place} onChange={e => setPlace(e.target.value)} placeholder="Anywhere in India" aria-label="Where" list="job-places" maxLength={60} />
        </span>
      </label>
      <PlaceList />
      <button className="btn big">Find jobs <Icon name="arrow" size={18} /></button>
    </form>
  );
}

/** The hero's picture: a practice question with a match score on top, as in the app. */
function HeroPreview() {
  return (
    <div className="preview" role="img" aria-label="An example practice test question and a match score">
      <div className="preview-test">
        <p className="preview-top"><span><i className="live-dot" />Practice test · Data analyst</span><b>04:12</b></p>
        <p className="preview-q-num">Question 3 of 10</p>
        <p className="preview-q">Which SQL clause filters groups after GROUP BY?</p>
        <ul className="preview-options">
          {['WHERE', 'HAVING', 'ORDER BY', 'LIMIT'].map((o, i) => (
            <li key={o} className={i === 1 ? 'picked' : ''}><span>{'ABCD'[i]}</span>{o}{i === 1 && <Icon name="check" size={16} />}</li>
          ))}
        </ul>
        <p className="preview-steps">{Array.from({ length: 10 }, (_, i) => <i key={i} className={i < 3 ? 'on' : ''} />)}</p>
      </div>
      <div className="preview-score">
        <p className="preview-score-top"><span>Junior Data Analyst</span><b>64<small>%</small></b></p>
        {[['Required skills', 70, 'ok'], ['Nice-to-have skills', 50, 'ok'], ['Proof on resume', 40, 'warn']].map(([label, v, tone]) => (
          <div key={label} className="preview-bar"><span>{label}</span><i><b className={tone} style={{ width: `${v}%` }} /></i></div>
        ))}
        <p className="preview-tip"><b>Tip:</b> add a project that uses SQL to raise your score.</p>
      </div>
    </div>
  );
}

/** "Pick a starting point": three tabs, each with what you get and an example. */
function StartingPoints({ open }) {
  const [tab, setTab] = useState(1);
  const [, eyebrow, title, text, action, page, listTitle, items] = STARTING_POINTS[tab];
  const keys = e => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
    if (!step) return;
    const next = (tab + step + STARTING_POINTS.length) % STARTING_POINTS.length;
    setTab(next);
    document.getElementById(`start-tab-${next}`)?.focus();
  };
  return (
    <section className="home-wrap home-section starting">
      <div className="section-head center">
        <p className="eyebrow">Where to begin</p>
        <h2 className="home-h2">Pick a starting point.<br />We build the rest.</h2>
        <p className="home-sub">Choose one to see what you get.</p>
      </div>
      <div className="seg-tabs" role="tablist" aria-label="Starting point" onKeyDown={keys}>
        {STARTING_POINTS.map(([label], i) => (
          <button key={label} id={`start-tab-${i}`} role="tab" aria-selected={tab === i} aria-controls="start-panel" tabIndex={tab === i ? 0 : -1} onClick={() => setTab(i)}>{label}</button>
        ))}
      </div>
      <div className="start-panel" id="start-panel" role="tabpanel" aria-labelledby={`start-tab-${tab}`}>
        <div className="start-text">
          <p className="eyebrow">{eyebrow}</p>
          <h3>{title}</h3>
          <p className="mute">{text}</p>
          <button className="btn soft" onClick={() => open(page)}>{action} <Icon name="arrow" size={16} /></button>
        </div>
        <div className="start-example">
          <p className="eyebrow">{listTitle}</p>
          <ol>{items.map((item, i) => <li key={item}><span>0{i + 1}</span>{item}</li>)}</ol>
        </div>
      </div>
    </section>
  );
}

/** A dark band about the practice tests, with an example test report. */
function PracticeBand({ user, open }) {
  return (
    <section className="home-wrap home-section">
      <div className="practice-band practice-grid">
        <div className="report-mock" role="img" aria-label="An example test report: 7 out of 10, with SQL strong and Power BI to practise again">
          <p className="report-top"><span><b>Data analyst · Practice test</b><small>10 questions · 6 min 30 s</small></span><strong>7<small>/10</small></strong></p>
          <div className="report-bars">
            {[['SQL', 3, 3, 'ok'], ['Excel', 2, 3, 'ok'], ['Power BI', 1, 2, 'warn'], ['Statistics', 1, 2, 'warn']].map(([skill, got, of, tone]) => (
              <div key={skill}><p><span>{skill}</span><b>{got}/{of}</b></p><i><b className={tone} style={{ width: `${(got / of) * 100}%` }} /></i></div>
            ))}
          </div>
          <ul className="report-notes">
            <li><span className="ok"><Icon name="check" size={14} /></span><p><b>Strong:</b> every SQL question right.</p></li>
            <li><span className="warn">!</span><p><b>Practise again:</b> Power BI and Statistics.</p></li>
            <li><span className="pri"><Icon name="arrow" size={14} /></span><p><b>Next:</b> Power BI basics added to week 2 of your roadmap.</p></li>
          </ul>
        </div>
        <div className="practice-text">
          <p className="eyebrow">Practice tests</p>
          <h2>Find your weak spots before the interview does.</h2>
          <p>Every test is built from the skills in your job match. You get a score straight away, the skills you missed, and one click to practise only those again.</p>
          <ul>
            <li><Icon name="arrow" size={18} /><span><b>Scored at once.</b> No waiting for anyone to check it.</span></li>
            <li><Icon name="arrow" size={18} /><span><b>Weak skills, named.</b> Not just a number.</span></li>
            <li><Icon name="arrow" size={18} /><span><b>Progress you can see.</b> Every attempt is charted on your Results page.</span></li>
          </ul>
          <button className="btn light big" onClick={() => open('interview')}>{user ? 'Start a practice test' : 'Try a practice test'} <Icon name="arrow" size={18} /></button>
        </div>
      </div>
    </section>
  );
}
