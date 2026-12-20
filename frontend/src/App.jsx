import { useAppController } from './controllers/useAppController';
import { authModel } from './models/authModel';
import Layout from './views/components/Layout';
import Splash from './views/components/Splash';
import { lazyPage } from './views/components/lazyPage';

// Each page's code is downloaded when it is first opened.
const ApplicationsView = lazyPage(() => import('./views/pages/ApplicationsView'));
const AuthView = lazyPage(() => import('./views/pages/AuthView'));
const BuilderView = lazyPage(() => import('./views/pages/BuilderView'));
const ChooseTypeView = lazyPage(() => import('./views/pages/ChooseTypeView'));
const DashboardView = lazyPage(() => import('./views/pages/DashboardView'));
const FeedbackView = lazyPage(() => import('./views/pages/FeedbackView'));
const HomeView = lazyPage(() => import('./views/pages/HomeView'));
const ImproverView = lazyPage(() => import('./views/pages/ImproverView'));
const InterviewView = lazyPage(() => import('./views/pages/InterviewView'));
const JobTestView = lazyPage(() => import('./views/pages/JobTestView'));
const JobCheckView = lazyPage(() => import('./views/pages/JobCheckView'));
const LegalView = lazyPage(() => import('./views/pages/LegalView'));
const MatchView = lazyPage(() => import('./views/pages/MatchView'));
const MyDataView = lazyPage(() => import('./views/pages/MyDataView'));
const OpeningView = lazyPage(() => import('./views/pages/OpeningView'));
const OpeningsView = lazyPage(() => import('./views/pages/OpeningsView'));
const ResetPasswordView = lazyPage(() => import('./views/pages/ResetPasswordView'));
const ProfileView = lazyPage(() => import('./views/pages/ProfileView'));
const ResultsView = lazyPage(() => import('./views/pages/ResultsView'));
const ResumesView = lazyPage(() => import('./views/pages/ResumesView'));
const RoadmapView = lazyPage(() => import('./views/pages/RoadmapView'));
const SettingsView = lazyPage(() => import('./views/pages/SettingsView'));
const AdminView = lazyPage(() => import('./views/pages/AdminView'));
const PlansView = lazyPage(() => import('./views/pages/PlansView'));
const RecruiterPortal = lazyPage(() => import('./views/recruiter/RecruiterPortal'));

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
      {page === 'plans' && <PlansView user={user} setUser={setUser} go={go} />}
      {page === 'admin' && <AdminView />}
      {(page === 'terms' || page === 'privacy') && <LegalView doc={page} onSwitch={go} />}
    </Layout>
  );
}
