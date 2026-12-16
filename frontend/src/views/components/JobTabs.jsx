const TABS = [['openings', 'Find jobs'], ['match', 'Match a job'], ['applications', 'My applications'], ['jobcheck', 'Fake job check']];

/** The pages of the Jobs section. */
export default function JobTabs({ page, go }) {
  return (
    <nav className="sub-tabs" aria-label="Jobs sections">
      {TABS.map(([key, label]) => <button key={key} aria-current={page === key ? 'page' : undefined} onClick={() => go(key)}>{label}</button>)}
    </nav>
  );
}
