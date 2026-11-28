import { useEffect, useMemo, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query'
import { BrowserRouter, HashRouter, Navigate, NavLink, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import { ChevronRight, FolderOpen, House, Inbox as InboxIcon, LogOut, Moon, Sun, UserRound } from 'lucide-react'
import '@fontsource-variable/inter'
import './styles.css'
import { Avatar, Brand, State } from './components/common'
import { api, ApiError } from './lib/api'
import { demoStorageKey, hostedAuth, native } from './lib/auth'
import { Home } from './routes/Home'
import { Inbox } from './routes/Inbox'
import { Onboarding, clearOnboardingDrafts } from './routes/Onboarding'
import { Profile } from './routes/Profile'
import { ProjectRoles } from './routes/ProjectRoles'
import { CreateProject, ProjectPage, Projects } from './routes/Projects'
import { SignIn } from './routes/SignIn'

type Session = { token: string; key: string; demo: boolean }

const links = [
  { path: '/', title: 'Home', icon: House },
  { path: '/projects', title: 'My Projects', icon: FolderOpen },
  { path: '/inbox', title: 'Inbox', icon: InboxIcon },
  { path: '/profile', title: 'Profile', icon: UserRound },
]

function client() {
  return new QueryClient({ defaultOptions: { queries: {
    staleTime: 20_000,
    retry: (count, error) => count === 0 && (!(error instanceof ApiError) || error.status >= 500),
  } } })
}

function themeInitial() {
  return (localStorage.getItem('formation.theme') ?? (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')) === 'dark'
}

function App() {
  const [dark, setDark] = useState(themeInitial)
  const [ready, setReady] = useState(!hostedAuth)
  const [session, setSession] = useState<Session | null>(() => {
    const token = native ? null : sessionStorage.getItem(demoStorageKey)
    return token ? { token, key: 'demo', demo: true } : null
  })
  const navigate = useNavigate()
  const queryClient = useMemo(client, [session?.key, session?.demo])
  useEffect(() => {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light'
    localStorage.setItem('formation.theme', dark ? 'dark' : 'light')
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#151823' : '#f7f8fb')
  }, [dark])
  useEffect(() => {
    if (!hostedAuth) return
    const { data } = hostedAuth.auth.onAuthStateChange((_event, current) => {
      if (current) {
        sessionStorage.removeItem(demoStorageKey)
        setSession({ token: current.access_token, key: current.user.id, demo: false })
      } else {
        setSession(previous => previous?.demo ? previous : null)
      }
      setReady(true)
    })
    return () => data.subscription.unsubscribe()
  }, [])
  function onDemo(token: string) {
    if (!native) sessionStorage.setItem(demoStorageKey, token)
    setSession({ token, key: 'demo', demo: true })
    navigate('/')
  }
  async function logout() {
    if (!session?.demo && hostedAuth) {
      const { error } = await hostedAuth.auth.signOut({ scope: 'local' })
      if (error) throw new Error('Could not sign out. Try again.')
    }
    sessionStorage.removeItem(demoStorageKey)
    clearOnboardingDrafts()
    queryClient.clear()
    setSession(null)
    navigate('/')
  }
  const toggleTheme = () => setDark(previous => !previous)
  if (!ready) return <main className="sign-in"><State>Checking your session…</State></main>
  if (!session) return <SignIn onDemo={onDemo} dark={dark} toggleTheme={toggleTheme} />
  return <QueryClientProvider client={queryClient}>
    <Workspace session={session} dark={dark} toggleTheme={toggleTheme} logout={logout} />
  </QueryClientProvider>
}

function Workspace({ session, dark, toggleTheme, logout }: {
  session: Session; dark: boolean; toggleTheme: () => void; logout: () => Promise<void>
}) {
  const [logoutError, setLogoutError] = useState('')
  const person = useQuery({ queryKey: ['profile'], queryFn: () => api.profile(session.token) })
  const route = useLocation()
  const navTitle = route.pathname.startsWith('/projects') ? 'My Projects'
    : route.pathname === '/inbox' ? 'Inbox' : route.pathname === '/profile' ? 'Profile' : 'Home'
  const title = route.pathname === '/projects/new' ? 'New project' : null
  const signOut = () => { setLogoutError(''); void logout().catch(error => setLogoutError(error.message)) }
  if (person.data && !person.data.onboarded) {
    return <Onboarding key={person.data.id} person={person.data} token={session.token}
      dark={dark} toggleTheme={toggleTheme} logout={logout} />
  }
  return <div className="app-frame">
    <a className="skip-link" href="#main-content" onClick={event => {
      event.preventDefault()
      document.getElementById('main-content')?.focus()
    }}>Skip to content</a>
    <aside className="sidebar">
      <NavLink to="/" aria-label="Formation home"><Brand /></NavLink>
      <nav aria-label="Main navigation">
        {links.map(({ path, title, icon: Icon }) => <NavLink className="nav-link" to={path} key={path} end={path === '/'}>
          <Icon size={18} strokeWidth={1.85} /><span>{title}</span>
        </NavLink>)}
      </nav>
      <div className="account-card">
        {person.data && <NavLink to="/profile" className="account-summary"><Avatar name={person.data.name} />
          <div><strong>{person.data.name}</strong><span>{session.demo ? 'Demo account' : 'Formation account'}</span></div>
        </NavLink>}
        <button className="icon-button" aria-label="Sign out" title="Sign out" onClick={signOut}><LogOut size={17} /></button>
      </div>
    </aside>
    <div className="work-area">
      <header className="topbar">
        <div className="breadcrumbs"><span>Workspace</span><ChevronRight size={14} /><strong>{navTitle}</strong>
          {title && <><ChevronRight size={14} /><strong>{title}</strong></>}</div>
        <div className="mobile-brand"><Brand /></div>
        <div className="header-actions">
          <button className="icon-button" aria-label="Toggle theme" title={dark ? 'Use light theme' : 'Use dark theme'}
            onClick={toggleTheme}>{dark ? <Sun size={18} /> : <Moon size={18} />}</button>
          <button className="icon-button mobile-logout" aria-label="Sign out" title="Sign out" onClick={signOut}><LogOut size={17} /></button>
        </div>
      </header>
      <main id="main-content" tabIndex={-1}>
        {logoutError && <State error>{logoutError}</State>}
        {person.isPending && <State>Loading your workspace…</State>}
        {person.error && <State error>{person.error.message} {person.error instanceof ApiError && person.error.status === 401
          ? <button className="text-button" onClick={signOut}>Return to sign in</button>
          : <button className="text-button" onClick={() => person.refetch()}>Retry</button>}</State>}
        {person.data && <Routes>
          <Route path="/" element={<Home token={session.token} person={person.data} />} />
          <Route path="/projects" element={<Projects token={session.token} />} />
          <Route path="/projects/new" element={<CreateProject token={session.token} />} />
          <Route path="/projects/:id" element={<ProjectPage token={session.token} viewer={person.data.id} />} />
          <Route path="/projects/:id/roles" element={<ProjectRoles token={session.token} viewer={person.data.id} />} />
          <Route path="/inbox" element={<Inbox token={session.token} />} />
          <Route path="/profile" element={<Profile token={session.token} person={person.data} />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>}
      </main>
    </div>
  </div>
}

const Router = native ? HashRouter : BrowserRouter
createRoot(document.getElementById('root')!).render(
  <QueryClientProvider client={client()}><Router><App /></Router></QueryClientProvider>,
)
