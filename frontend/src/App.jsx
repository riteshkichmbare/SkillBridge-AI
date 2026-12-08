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

export default function App() {
  const [serverStatus, setServerStatus] = useState('checking…')
  // undefined = still checking, null = logged out.
  const [user, setUser] = useState(undefined)
  const [logoutError, setLogoutError] = useState('')

  useEffect(() => {
    api('/health').then(
      () => setServerStatus('connected'),
      () => setServerStatus('not reachable'),
    )
    api('/auth/me').then(
      (body) => setUser(body.user),
      () => setUser(null),
    )
  }, [])

  async function logOut() {
    setLogoutError('')
    try {
      await postJson('/auth/logout', {})
      setUser(null)
    } catch (err) {
      setLogoutError(`Could not log out. ${err.message}`)
    }
  }

  return (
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
}
