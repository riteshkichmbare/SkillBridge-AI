import { useAppController } from './controllers/useAppController';
import Layout from './views/components/Layout';
import Splash from './views/components/Splash';
import ApplicationsView from './views/pages/ApplicationsView';
import AuthView from './views/pages/AuthView';
import DashboardView from './views/pages/DashboardView';
import HomeView from './views/pages/HomeView';
import ImproverView from './views/pages/ImproverView';
import InterviewView from './views/pages/InterviewView';
import LegalView from './views/pages/LegalView';
import MatchView from './views/pages/MatchView';
import ResetPasswordView from './views/pages/ResetPasswordView';
import ProfileView from './views/pages/ProfileView';
import ResultsView from './views/pages/ResultsView';
import ResumesView from './views/pages/ResumesView';
import RoadmapView from './views/pages/RoadmapView';
import SettingsView from './views/pages/SettingsView';

export default function App({ splashMs = 1500 }) {
  const { starting, user, setUser, authMode, setAuthMode, legal, setLegal, page, openId, match, setMatch, go, logout, clear } = useAppController(splashMs);

  // Opened from the link in the password reset email.
  if (window.location.pathname === '/reset-password') return <ResetPasswordView />;
  if (starting) return <Splash />;
  // Visitors read the Terms and Privacy Policy on their own page, then go back to where they were.
  if (!user && legal) {
    return <main className="legal-shell"><LegalView doc={legal} onBack={() => setLegal(null)} onSwitch={setLegal} /></main>;
  }
  if (!user && !authMode) return <HomeView onLogin={() => setAuthMode('login')} onSignup={() => setAuthMode('signup')} onLegal={setLegal} />;
  if (!user) return <AuthView key={authMode} mode={authMode} onIn={setUser} onBack={() => setAuthMode(null)} onLegal={setLegal} />;

  return (
    <Layout page={page} go={go} onLogout={logout} user={user}>
      {page === 'home' && <HomeView user={user} go={go} />}
      {page === 'dashboard' && <DashboardView go={go} user={user} />}
      {page === 'resumes' && <ResumesView go={go} />}
      {page === 'match' && <MatchView key={openId || 'new'} go={go} openId={openId} setMatch={setMatch} prefs={user.preferences} />}
      {page === 'roadmap' && <RoadmapView match={match} go={go} prefs={user.preferences} />}
      {page === 'interview' && <InterviewView match={match} go={go} />}
      {page === 'results' && <ResultsView go={go} />}
      {page === 'applications' && <ApplicationsView go={go} setMatch={setMatch} />}
      {page === 'improve' && <ImproverView match={match} go={go} user={user} />}
      {page === 'profile' && <ProfileView user={user} setUser={setUser} go={go} />}
      {page === 'settings' && <SettingsView user={user} setUser={setUser} onOut={clear} />}
      {(page === 'terms' || page === 'privacy') && <LegalView doc={page} onSwitch={go} />}
    </Layout>
  );
}
