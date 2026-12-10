import { createRoot } from 'react-dom/client';
import App from './App';
import ErrorBoundary, { CrashMessage } from './views/components/ErrorBoundary';
import '@fontsource-variable/manrope';
import '@fontsource-variable/inter';
import './styles.css';

// The last safety net: a crash outside the pages (the home page, the login form) shows a message, not a blank screen.
const crashed = ({ error }) => (
  <main className="page crash-page">
    <CrashMessage error={error} text="SkillBridge AI stopped working. Your saved work is safe. Reload the page to carry on.">
      <button className="btn" onClick={() => window.location.reload()}>Reload the page</button>
      <button className="btn ghost" onClick={() => window.location.assign('/')}>Go to the home page</button>
    </CrashMessage>
  </main>
);

createRoot(document.getElementById('root')).render(<ErrorBoundary fallback={crashed}><App /></ErrorBoundary>);
