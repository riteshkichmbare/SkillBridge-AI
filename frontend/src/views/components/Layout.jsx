import Logo from './Logo';

const NAV = [
  ['dashboard', 'Dashboard'],
  ['resumes', 'Resumes'],
  ['match', 'Job match'],
  ['roadmap', 'Roadmap'],
  ['interview', 'Interview'],
  ['results', 'Results'],
  ['settings', 'Profile'],
];

export default function Layout({ page, go, onLogout, children }) {
  return (
    <div className="app">
      <nav aria-label="Main">
        <b><Logo /></b>
        {NAV.map(([key, label]) => (
          <button key={key} aria-current={page === key ? 'page' : undefined} onClick={() => go(key)}>{label}</button>
        ))}
        <span className="sp" />
        <button onClick={onLogout}>Log out</button>
      </nav>
      <main>{children}</main>
    </div>
  );
}
