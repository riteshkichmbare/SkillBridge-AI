import { useAppController } from './controllers/useAppController';
import { Progress } from './views/components/ui';
import Layout from './views/components/Layout';
import AuthView from './views/pages/AuthView';
import DashboardView from './views/pages/DashboardView';
import InterviewView from './views/pages/InterviewView';
import MatchView from './views/pages/MatchView';
import ResetPasswordView from './views/pages/ResetPasswordView';
import ResumesView from './views/pages/ResumesView';
import RoadmapView from './views/pages/RoadmapView';
import SettingsView from './views/pages/SettingsView';

export default function App() {
  const { user, setUser, page, openId, match, setMatch, go, logout, clear } = useAppController();

  // Opened from the link in the password reset email.
  if (window.location.pathname === '/reset-password') return <ResetPasswordView />;
  if (user === undefined) return <div className="auth"><Progress on /></div>;
  if (!user) return <AuthView onIn={setUser} />;

  return (
    <Layout page={page} go={go} onLogout={logout}>
      {page === 'dashboard' && <DashboardView go={go} />}
      {page === 'resumes' && <ResumesView go={go} />}
      {page === 'match' && <MatchView key={openId || 'new'} go={go} openId={openId} setMatch={setMatch} prefs={user.preferences} />}
      {page === 'roadmap' && <RoadmapView match={match} go={go} prefs={user.preferences} />}
      {page === 'interview' && <InterviewView match={match} go={go} />}
      {page === 'settings' && <SettingsView user={user} setUser={setUser} onOut={clear} />}
    </Layout>
  );
}
