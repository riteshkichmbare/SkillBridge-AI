import { useAppController } from './controllers/useAppController';
import { authModel } from './models/authModel';
import Layout from './views/components/Layout';
import Splash from './views/components/Splash';
import ApplicationsView from './views/pages/ApplicationsView';
import AuthView from './views/pages/AuthView';
import BuilderView from './views/pages/BuilderView';
import ChooseTypeView from './views/pages/ChooseTypeView';
import DashboardView from './views/pages/DashboardView';
import FeedbackView from './views/pages/FeedbackView';
import HomeView from './views/pages/HomeView';
import ImproverView from './views/pages/ImproverView';
import InterviewView from './views/pages/InterviewView';
import JobTestView from './views/pages/JobTestView';
import JobCheckView from './views/pages/JobCheckView';
import LegalView from './views/pages/LegalView';
import MatchView from './views/pages/MatchView';
import MyDataView from './views/pages/MyDataView';
import OpeningView from './views/pages/OpeningView';
import OpeningsView from './views/pages/OpeningsView';
import ResetPasswordView from './views/pages/ResetPasswordView';
import ProfileView from './views/pages/ProfileView';
import ResultsView from './views/pages/ResultsView';
import ResumesView from './views/pages/ResumesView';
import RoadmapView from './views/pages/RoadmapView';
import SettingsView from './views/pages/SettingsView';
import RecruiterPortal from './views/recruiter/RecruiterPortal';

export default function App({ splashMs = 1500 }) {
  const { starting, user, setUser, authMode, setAuthMode, legal, setLegal, page, openId, match, setMatch, go, logout, clear } = useAppController(splashMs);

  // Opened from the link in the password reset email.
  if (window.location.pathname === '/reset-password') return <ResetPasswordView />;
  if (starting) return <Splash />;
  // Visitors read the Terms and Privacy Policy on their own page, then go back to where they were.
  if (!user && legal) {
    return <main className="legal-shell"><LegalView doc={legal} onBack={() => setLegal(null)} onSwitch={setLegal} /></main>;
  }
  // The sign-up form starts with the choice that fits the button they pressed.
  const signUp = type => { authModel.rememberType(type); setAuthMode('signup'); };
  if (!user && !authMode) {
    return <HomeView onLogin={() => setAuthMode('login')} onSignup={() => signUp('seeker')} onHire={() => signUp('recruiter')} onLegal={setLegal} />;
  }
  if (!user) return <AuthView key={authMode} mode={authMode} onIn={setUser} onBack={() => setAuthMode(null)} onLegal={setLegal} />;

  // New from Google: they have not said yet what they are here for.
  if (user.accountType === null) return <ChooseTypeView user={user} onChosen={setUser} onLogout={logout} />;
  if (user.accountType === 'recruiter') {
    return <RecruiterPortal user={user} setUser={setUser} page={page} openId={openId} go={go} onLogout={logout} onOut={clear} />;
  }

  return (
    <Layout page={page} openId={openId} go={go} onLogout={logout} user={user}>
      {page === 'dashboard' && <DashboardView go={go} user={user} />}
      {page === 'resumes' && <ResumesView go={go} />}
      {page === 'openings' && (openId ? <OpeningView key={openId} id={openId} user={user} go={go} /> : <OpeningsView go={go} prefs={user.preferences} />)}
      {page === 'applications' && <ApplicationsView go={go} />}
      {page === 'jobtest' && <JobTestView key={openId} id={openId} go={go} />}
      {page === 'jobcheck' && <JobCheckView go={go} />}
      {page === 'match' && <MatchView key={openId || 'new'} go={go} openId={openId} setMatch={setMatch} prefs={user.preferences} />}
      {page === 'roadmap' && <RoadmapView match={match} go={go} prefs={user.preferences} />}
      {page === 'interview' && <InterviewView match={match} go={go} />}
      {page === 'results' && <ResultsView go={go} />}
      {(page === 'improve' || page === 'letter') && <ImproverView key={page} match={match} setMatch={setMatch} startTab={page === 'letter' ? 'letter' : 'ats'} go={go} user={user} />}
      {page === 'builder' && <BuilderView key={openId || 'list'} openId={openId} go={go} />}
      {page === 'profile' && <ProfileView user={user} setUser={setUser} go={go} />}
      {page === 'settings' && <SettingsView user={user} setUser={setUser} go={go} onOut={clear} />}
      {page === 'mydata' && <MyDataView go={go} />}
      {page === 'feedback' && <FeedbackView go={go} />}
      {(page === 'terms' || page === 'privacy') && <LegalView doc={page} onSwitch={go} />}
    </Layout>
  );
}
