import { useEffect, useState } from 'react'
import { NavLink, Route, Routes } from 'react-router'
import { api } from './api.js'
import LoginPage from './modules/accounts/LoginPage.jsx'
import DashboardPage from './modules/dashboard/DashboardPage.jsx'
import GapsPage from './modules/gaps/GapsPage.jsx'
import InterviewPage from './modules/interviews/InterviewPage.jsx'
import MatchingPage from './modules/matching/MatchingPage.jsx'
import ResumesPage from './modules/resumes/ResumesPage.jsx'
import RoadmapPage from './modules/roadmaps/RoadmapPage.jsx'
import SkillsPage from './modules/skills/SkillsPage.jsx'

const pages = [
  { path: '/', label: 'Dashboard', Page: DashboardPage },
  { path: '/resumes', label: 'Resumes', Page: ResumesPage },
  { path: '/skills', label: 'Skills', Page: SkillsPage },
  { path: '/jobs', label: 'Job match', Page: MatchingPage },
  { path: '/gaps', label: 'Skill gaps', Page: GapsPage },
  { path: '/roadmap', label: 'Roadmap', Page: RoadmapPage },
  { path: '/interview', label: 'Interview', Page: InterviewPage },
  { path: '/login', label: 'Log in', Page: LoginPage },
]

export default function App() {
  const [serverStatus, setServerStatus] = useState('checking…')

  useEffect(() => {
    api('/health').then(
      () => setServerStatus('connected'),
      () => setServerStatus('not reachable'),
    )
  }, [])

  return (
    <>
      <header>
        <strong>SkillBridge AI</strong>
        <nav aria-label="Main">
          {pages.map(({ path, label }) => (
            <NavLink key={path} to={path} end>
              {label}
            </NavLink>
          ))}
        </nav>
      </header>
      <main>
        <Routes>
          {pages.map(({ path, Page }) => (
            <Route key={path} path={path} element={<Page />} />
          ))}
          <Route path="*" element={<h1>Page not found</h1>} />
        </Routes>
      </main>
      <footer>Server: {serverStatus}</footer>
    </>
  )
}
