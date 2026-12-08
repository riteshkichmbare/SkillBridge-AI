<<<<<<< HEAD
import { useEffect, useState } from 'react'
import { Navigate, NavLink, Route, Routes } from 'react-router'
import { api, postJson } from './api.js'
import ForgotPasswordPage from './modules/accounts/ForgotPasswordPage.jsx'
import LoginPage from './modules/accounts/LoginPage.jsx'
import ResetPasswordPage from './modules/accounts/ResetPasswordPage.jsx'
import SignupPage from './modules/accounts/SignupPage.jsx'
import DashboardPage from './modules/dashboard/DashboardPage.jsx'
import GapsPage from './modules/gaps/GapsPage.jsx'
import InterviewPage from './modules/interviews/InterviewPage.jsx'
import MatchingPage from './modules/matching/MatchingPage.jsx'
import ResumesPage from './modules/resumes/ResumesPage.jsx'
import RoadmapPage from './modules/roadmaps/RoadmapPage.jsx'
import SkillsPage from './modules/skills/SkillsPage.jsx'

// Only logged-in users can open these.
const userPages = [
  { path: '/', label: 'Dashboard', Page: DashboardPage },
  { path: '/resumes', label: 'Resumes', Page: ResumesPage },
  { path: '/skills', label: 'Skills', Page: SkillsPage },
  { path: '/jobs', label: 'Job match', Page: MatchingPage },
  { path: '/gaps', label: 'Skill gaps', Page: GapsPage },
  { path: '/roadmap', label: 'Roadmap', Page: RoadmapPage },
  { path: '/interview', label: 'Interview', Page: InterviewPage },
]

// Only logged-out visitors need these. Pages without a label are not in the menu.
const guestPages = [
  { path: '/login', label: 'Log in', Page: LoginPage },
  { path: '/signup', label: 'Create account', Page: SignupPage },
  { path: '/forgot-password', Page: ForgotPasswordPage },
]
=======
import { useAppController } from './controllers/useAppController';
import Layout from './views/components/Layout';
import AuthView from './views/pages/AuthView';
import DashboardView from './views/pages/DashboardView';
import InterviewView from './views/pages/InterviewView';
import MatchView from './views/pages/MatchView';
import ResumesView from './views/pages/ResumesView';
import RoadmapView from './views/pages/RoadmapView';
import SettingsView from './views/pages/SettingsView';
>>>>>>> ee87434517b880acfc55d2922e2c8f56e5a7c0b8

export default function App() {
  const { user, setUser, page, openId, match, setMatch, go, logout } = useAppController();

  if (!user) return <AuthView onIn={setUser} />;

  return (
<<<<<<< HEAD
    <>
      <header>
        <strong>SkillBridge AI</strong>
        {user !== undefined && (
          <nav aria-label="Main">
            {(user ? userPages : guestPages)
              .filter(({ label }) => label)
              .map(({ path, label }) => (
                <NavLink key={path} to={path} end>
                  {label}
                </NavLink>
              ))}
          </nav>
        )}
        {user && (
          <div className="account">
            <span>{user.email}</span>
            <button type="button" onClick={logOut}>
              Log out
            </button>
          </div>
        )}
      </header>
      <main>
        {logoutError && <p role="alert">{logoutError}</p>}
        {user === undefined ? (
          <p>Loading…</p>
        ) : (
          <Routes>
            {userPages.map(({ path, Page }) => (
              <Route
                key={path}
                path={path}
                element={user ? <Page /> : <Navigate to="/login" replace />}
              />
            ))}
            {guestPages.map(({ path, Page }) => (
              <Route
                key={path}
                path={path}
                element={user ? <Navigate to="/" replace /> : <Page onAuth={setUser} />}
              />
            ))}
            <Route
              path="/reset-password"
              element={<ResetPasswordPage onReset={() => setUser(null)} />}
            />
            <Route path="*" element={<h1>Page not found</h1>} />
          </Routes>
        )}
      </main>
      <footer>Server: {serverStatus}</footer>
    </>
  )
=======
    <Layout page={page} go={go} onLogout={logout}>
      {page === 'dashboard' && <DashboardView go={go} />}
      {page === 'resumes' && <ResumesView go={go} />}
      {page === 'match' && <MatchView key={openId || 'new'} go={go} openId={openId} setMatch={setMatch} />}
      {page === 'roadmap' && <RoadmapView match={match} go={go} prefs={user.preferences} />}
      {page === 'interview' && <InterviewView match={match} go={go} />}
      {page === 'settings' && <SettingsView user={user} setUser={setUser} onOut={() => setUser(null)} />}
    </Layout>
  );
>>>>>>> ee87434517b880acfc55d2922e2c8f56e5a7c0b8
}
