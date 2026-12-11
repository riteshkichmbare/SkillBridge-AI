import { useHowItWorksController } from '../../controllers/useHowItWorksController';
import Icon from './Icon';

// [title, text, icon, colour, the page it opens once logged in, the button text]
const STEPS = [
  ['Create your free account', 'Sign up with your email, Google or GitHub. No fees and no trial that runs out.', 'user', 'blue', null, null],
  ['Upload and improve your resume', 'Get a strength score out of 100. The resume improver checks it like an ATS, rewrites weak lines and writes a tailored resume and cover letter.', 'resume', 'teal', 'resumes', 'Open Resumes'],
  ['Match a real job', 'Paste a job description or search remote jobs open in India. See your score, how it was worked out, and which skills are missing.', 'target', 'green', 'match', 'Open Job match'],
  ['Learn on your roadmap', 'A week-by-week plan that fits your hours. Every task has something to read, video lectures and a game that teaches the topic.', 'map', 'amber', 'roadmap', 'Open Roadmap'],
  ['Practise and prove it', 'Take practice tests, earn a Verified badge for each skill you pass, and share your badges on a public profile.', 'trophy', 'violet', 'results', 'Open Results'],
];

/**
 * "How it works": the steps on the right, and on the left a laptop that shows the screen of the
 * active step. On wide screens scrolling moves through the steps; choosing one jumps to it.
 */
export default function HowItWorks({ user, go }) {
  const c = useHowItWorksController(STEPS.length);
  return (
    <section className="hiw" id="how" aria-labelledby="hiw-title">
      <div className="home-wrap hiw-head">
        <h2 className="home-h2" id="hiw-title">How it works</h2>
        <span className="hiw-bar" aria-hidden="true" />
        <p className="home-sub">From resume to ready, in five steps. Your first match takes a few minutes.</p>
        <p className="hiw-alert"><Icon name="bolt" size={16} />A skill the job asks for that your resume does not show can cost you the interview. Check before you apply.</p>
      </div>
      <div ref={c.track} className="hiw-track" style={c.wide ? { height: `${STEPS.length * 70 + 40}vh` } : undefined}>
        <div className="hiw-stage home-wrap">
          <Laptop active={c.active} />
          <ol className="hiw-steps">
            {STEPS.map(([title, text, icon, colour, page, action], i) => {
              const on = i === c.active;
              const done = i === 0 && user;
              return (
                <li key={title} className={`hiw-step${on ? ' on' : ''}`}>
                  <button type="button" className="hiw-pick" aria-current={on ? 'step' : undefined} onClick={() => c.pick(i)}>
                    <span className={`hiw-icon ${colour}`}><Icon name={done ? 'check' : icon} size={22} /></span>
                    <span className="hiw-text">
                      <small>{String(i + 1).padStart(2, '0')}{done && ' · Done'}</small>
                      <b>{title}</b>
                      <span>{text}</span>
                    </span>
                  </button>
                  {on && user && page && <button className="home-go hiw-go" onClick={() => go(page)}>{action} →</button>}
                </li>
              );
            })}
          </ol>
        </div>
      </div>
    </section>
  );
}

/** A laptop drawn in CSS. Its screen shows a small picture of the active step. Decorative. */
function Laptop({ active }) {
  return (
    <div className="hiw-laptop" aria-hidden="true">
      <div className="hiw-screen">
        <div className="hiw-bezel">
          <span className="hiw-dots"><i /><i /><i /></span>
          <span className="hiw-url">skillbridge.ai/{['signup', 'resumes', 'match', 'roadmap', 'results'][active]}</span>
        </div>
        <div className="hiw-view">
          {SCREENS.map((Screen, i) => <div key={i} className={`hiw-pane${i === active ? ' on' : ''}`}><Screen /></div>)}
        </div>
      </div>
      <div className="hiw-base" />
      <div className="hiw-shadow" />
    </div>
  );
}

const SCREENS = [
  function SignupScreen() {
    return (
      <div className="ms ms-center">
        <b className="ms-h">Create your account</b>
        <span className="ms-field">asha@example.com</span>
        <span className="ms-field">••••••••••</span>
        <span className="ms-btn">Sign up</span>
        <span className="ms-or">or</span>
        <span className="ms-field ms-soft">Continue with Google</span>
      </div>
    );
  },
  function ResumeScreen() {
    return (
      <div className="ms">
        <div className="ms-row">
          <span className="ms-ring" style={{ '--p': 78 }}><b>78</b></span>
          <span><b className="ms-h">Resume strength</b><span className="ms-mute">Add one more project to reach 85.</span></span>
        </div>
        <span className="ms-chips"><i>Python</i><i>SQL</i><i>Excel</i><i>React</i></span>
        <span className="ms-line ok"><Icon name="check" size={12} />ATS check: all sections found</span>
        <span className="ms-line"><Icon name="pen" size={12} />3 weak lines rewritten</span>
      </div>
    );
  },
  function MatchScreen() {
    return (
      <div className="ms">
        <b className="ms-h">Junior Data Analyst</b>
        <span className="ms-score"><b>64%</b> match</span>
        <span className="ms-bar"><i style={{ width: '64%' }} /></span>
        <span className="ms-gap bad">SQL <em>missing</em></span>
        <span className="ms-gap warn">Power BI <em>weak</em></span>
        <span className="ms-gap ok">Excel <em>ready</em></span>
      </div>
    );
  },
  function RoadmapScreen() {
    return (
      <div className="ms">
        <b className="ms-h">Week 1 · SQL joins</b>
        <span className="ms-video"><Icon name="play" size={22} /><em>2:05:31</em></span>
        <span className="ms-chips"><i><Icon name="book" size={11} />Read</i><i><Icon name="video" size={11} />Videos</i><i className="play"><Icon name="play" size={11} />Play</i></span>
        <span className="ms-mute">Skill Quest: 6 terms matched · +80 points</span>
      </div>
    );
  },
  function ProveScreen() {
    return (
      <div className="ms">
        <span className="ms-q">Which join keeps every row of the left table?</span>
        <span className="ms-opt ok">A · LEFT JOIN</span>
        <span className="ms-opt">B · INNER JOIN</span>
        <div className="ms-row ms-badge">
          <span className="ms-seal"><Icon name="check" size={16} /></span>
          <span><b className="ms-h">SQL · Verified</b><span className="ms-mute">9 of 10 right</span></span>
        </div>
      </div>
    );
  },
];
