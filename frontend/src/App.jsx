import { useAppController } from './controllers/useAppController';
import Layout from './views/components/Layout';
import AuthView from './views/pages/AuthView';
import DashboardView from './views/pages/DashboardView';
import InterviewView from './views/pages/InterviewView';
import MatchView from './views/pages/MatchView';
import ResumesView from './views/pages/ResumesView';
import RoadmapView from './views/pages/RoadmapView';
import SettingsView from './views/pages/SettingsView';

export default function App() {
  const { user, setUser, page, openId, match, setMatch, go, logout } = useAppController();

  if (!user) return <AuthView onIn={setUser} />;

  return (
    <Layout page={page} go={go} onLogout={logout}>
      {page === 'dashboard' && <DashboardView go={go} />}
      {page === 'resumes' && <ResumesView go={go} />}
      {page === 'match' && <MatchView key={openId || 'new'} go={go} openId={openId} setMatch={setMatch} />}
      {page === 'roadmap' && <RoadmapView match={match} go={go} prefs={user.preferences} />}
      {page === 'interview' && <InterviewView match={match} go={go} />}
      {page === 'settings' && <SettingsView user={user} setUser={setUser} onOut={() => setUser(null)} />}
    </Layout>
  );
}
