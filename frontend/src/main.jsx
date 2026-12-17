import { Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { watchErrors } from './models/errorReport';
import ErrorBoundary, { CrashMessage } from './views/components/ErrorBoundary';
import { lazyPage } from './views/components/lazyPage';
import Splash from './views/components/Splash';
import '@fontsource-variable/manrope';
import '@fontsource-variable/inter';
import './styles.css';

// The last safety net: a crash outside the pages (the home page, the login form) shows a message, not a blank screen.
const crashed = ({ error }) => (
  <main className="page crash-page">
    <CrashMessage error={error} text="SkillSetu stopped working. Your saved work is safe. Reload the page to carry on.">
      <button className="btn" onClick={() => window.location.reload()}>Reload the page</button>
      <button className="btn ghost" onClick={() => window.location.assign('/')}>Go to the home page</button>
    </CrashMessage>
  </main>
);

const PublicProfileView = lazyPage(() => import('./views/pages/PublicProfileView'));

// A public profile page, like /u/shreya, opens on its own: no login, and the app's address handling stays out of it.
const publicSlug = /^\/u\/([^/]+)\/?$/.exec(window.location.pathname)?.[1];
const decode = text => { try { return decodeURIComponent(text); } catch { return text; } };
const page = publicSlug ? <PublicProfileView slug={decode(publicSlug)} /> : <App />;

watchErrors();
createRoot(document.getElementById('root')).render(
  <ErrorBoundary fallback={crashed}><Suspense fallback={<Splash />}>{page}</Suspense></ErrorBoundary>,
);
