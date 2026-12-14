import { usePublicProfileController } from '../../controllers/usePublicProfileController';
import { publicProfileModel as m } from '../../models/publicProfileModel';
import Avatar from '../components/Avatar';
import Icon from '../components/Icon';
import Logo from '../components/Logo';
import { BadgeTile } from '../components/SkillBadges';
import { Err, Meter } from '../components/ui';

/* The public page at /u/<slug>: what the student chose to share. Anyone can open it without logging in. */
export default function PublicProfileView({ slug }) {
  const c = usePublicProfileController(slug);
  const p = c.page;
  const shows = part => p?.show.includes(part);

  return (
    <div className="pubp">
      <header className="pubp-top">
        <a className="topnav-brand" href="/" aria-label="CareerPilot home"><Logo alt="" /> <b className="brand-word">Career<span>Pilot</span></b></a>
        <a className="btn ghost small-btn" href="/">Make your own page</a>
      </header>

      <main className="pubp-main" id="main">
        {c.loading && <div className="pubp-hero pubp-skeleton" aria-busy="true" aria-label="Loading the profile" />}

        {c.err && !c.loading && (
          <div className="card pubp-missing">
            <span className="seal seal-lg is-ghost" aria-hidden="true"><Icon name="lock" size={40} /></span>
            <h1>This profile is private or does not exist</h1>
            <p className="mute">The owner may have turned their public page off, or changed its link.</p>
            <a className="btn" href="/">Go to CareerPilot</a>
            {!/private|exist/i.test(c.err) && <Err m={c.err} />}
          </div>
        )}

        {p && (
          <>
            <section className="pubp-hero">
              <Avatar user={{ name: p.name, image: p.photo }} className="avatar-xl" />
              <div className="pubp-who">
                <h1>{p.name}</h1>
                {p.goal && <p className="pubp-goal"><Icon name="target" size={18} />Aiming for {p.goal}</p>}
                <ul className="pubp-facts">
                  {p.education && <li><Icon name="book" size={16} />{m.educationLine(p.education)}</li>}
                  {p.city && <li><Icon name="compass" size={16} />{p.city}</li>}
                  <li><Icon name="calendar" size={16} />On CareerPilot since {p.member_since}</li>
                </ul>
                {p.about && <p className="pubp-about">{p.about}</p>}
                {!!p.links?.length && (
                  <div className="pubp-links">
                    {p.links.map(l => (
                      <a key={l.kind} href={l.url} target="_blank" rel="noopener noreferrer nofollow"><Icon name="link" size={16} />{m.linkName(l.kind)}<span className="sr-only"> (opens in a new tab)</span></a>
                    ))}
                  </div>
                )}
              </div>
            </section>

            {(shows('badges') || shows('roadmaps') || shows('tests')) && (
              <ul className="pubp-stats" aria-label="At a glance">
                {shows('badges') && <li><b>{p.badges.length}</b><span>verified {p.badges.length === 1 ? 'skill' : 'skills'}</span></li>}
                {shows('roadmaps') && <li><b>{p.roadmaps.length}</b><span>{p.roadmaps.length === 1 ? 'roadmap' : 'roadmaps'} finished</span></li>}
                {shows('tests') && <li><b>{p.tests.length ? `${p.tests[0].percent}%` : '–'}</b><span>best test score</span></li>}
              </ul>
            )}

            {shows('badges') && (
              <section className="card pubp-section" aria-labelledby="pubp-badges">
                <h2 className="card-title" id="pubp-badges"><Icon name="badge" />Verified skills</h2>
                {p.badges.length ? (
                  <>
                    <p className="lede-small">Each skill was verified by passing a 10-question test with 80% or more.</p>
                    <ul className="badge-grid">{p.badges.map(b => <BadgeTile key={b.skill} badge={b} />)}</ul>
                  </>
                ) : <p className="mute">No verified skills yet.</p>}
              </section>
            )}

            {shows('roadmaps') && (
              <section className="card pubp-section" aria-labelledby="pubp-roadmaps">
                <h2 className="card-title" id="pubp-roadmaps"><Icon name="map" />Finished roadmaps</h2>
                {p.roadmaps.length ? (
                  <ul className="pubp-roadmaps">
                    {p.roadmaps.map(r => (
                      <li key={r.id}>
                        <span className="pubp-done" aria-hidden="true"><Icon name="check" size={18} /></span>
                        <div>
                          <h3>{r.title}</h3>
                          <p className="mute small">
                            {r.finished && <>Finished {m.longDate(r.finished)} · </>}
                            {r.tasks} {r.tasks === 1 ? 'task' : 'tasks'} over {r.weeks} {r.weeks === 1 ? 'week' : 'weeks'} · about {r.hours} hours
                          </p>
                          <div className="pubp-topics">{r.topics.map(t => <span key={t}>{t}</span>)}</div>
                        </div>
                      </li>
                    ))}
                  </ul>
                ) : <p className="mute">No finished roadmaps yet.</p>}
              </section>
            )}

            {shows('tests') && (
              <section className="card pubp-section" aria-labelledby="pubp-tests">
                <h2 className="card-title" id="pubp-tests"><Icon name="trophy" />Best test scores</h2>
                {p.tests.length ? (
                  <>
                    <p className="lede-small">The best score on each practice interview, written for that job.</p>
                    <ul className="pubp-tests">
                      {p.tests.map(t => (
                        <li key={t.title}>
                          <span className="pubp-test-name">{t.title}<small className="mute">{m.longDate(t.date)}</small></span>
                          <Meter percent={t.percent} label={`${t.title}: ${t.percent}%`} />
                          <b className="num">{t.percent}%</b>
                        </li>
                      ))}
                    </ul>
                  </>
                ) : <p className="mute">No finished tests yet.</p>}
              </section>
            )}

            <p className="pubp-note">
              <Icon name="shield" size={18} />
              <span>Badges and scores come from multiple-choice practice tests on CareerPilot. They show what {p.name} practised here. They are not official certificates.</span>
            </p>
          </>
        )}
      </main>

      <footer className="pubp-foot">
        <span>Made with CareerPilot, the free learning guide for students and freshers.</span>
        <a href="/">Make your own page</a>
      </footer>
    </div>
  );
}
