import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { App as NativeApp } from '@capacitor/app'
import { PushNotifications } from '@capacitor/push-notifications'
import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query'
import { BrowserRouter, HashRouter, Link, Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import { ArrowRight, Compass, FolderOpen, House, Inbox as InboxIcon, LogOut, Menu, Moon, Sun, UserRound, X } from 'lucide-react'
import '@fontsource-variable/inter'
import './styles.css'
import { Avatar, Brand, State } from './components/common'
import { api, ApiError } from './lib/api'
import type { Profile as StudentProfile } from './lib/api'
import { authCallbackPath, demoStorageKey, hostedAuth, hostedStorageKey, native, takeAuthReturnPath } from './lib/auth'
import { codeFromHash, joinCode, joinPath } from './lib/joinCodes'
import { applyTheme, forgetBiometrics, isAndroid, syncSession } from './platform/device'
import type { DeviceSession } from './platform/device'
import { useOfflineCache, useOnline } from './platform/offline'
import { disablePush, enablePush, notificationPath } from './platform/push'
import { Home } from './routes/Home'
import { DemoAccess } from './routes/DemoAccess'
import { Discover } from './routes/Discover'
import { Inbox } from './routes/Inbox'
import { Join } from './routes/Join'
import { Onboarding, clearOnboardingDrafts, onboardingStart } from './routes/Onboarding'
import { Profile } from './routes/Profile'
import { ProjectRoles } from './routes/ProjectRoles'
import { CreateProject, ProjectPage, Projects } from './routes/Projects'
import { SignIn } from './routes/SignIn'

const ProjectRecruitment = lazy(() => import('./routes/ProjectRecruitment').then(module => ({ default: module.ProjectRecruitment })))

type Session = DeviceSession

function demoSession(token: string | null): Session | null {
  if (!token) return null
  try {
    const claims = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')))
    return typeof claims.sub === 'string' && /^[a-zA-Z0-9_-]{1,80}$/.test(claims.sub)
      ? { token, key: 'demo:' + claims.sub, demo: true } : null
  } catch {
    return null
  }
}

function browserSession(): Session | null {
  if (native) return null
  const demo = demoSession(sessionStorage.getItem(demoStorageKey))
  if (demo || navigator.onLine || !hostedAuth) return demo
  try {
    const saved = JSON.parse(localStorage.getItem(hostedStorageKey) || 'null')
    if (typeof saved?.access_token === 'string' && typeof saved?.user?.id === 'string') {
      return { token: saved.access_token, key: saved.user.id, demo: false, refreshToken: saved.refresh_token }
    }
  } catch {
    // The regular sign-in form remains available.
  }
  return null
}

const links = [
  { path: '/', title: 'Home', icon: House },
  { path: '/discover', title: 'Discover', icon: Compass },
  { path: '/projects', title: 'My Projects', icon: FolderOpen },
  { path: '/inbox', title: 'Inbox', icon: InboxIcon },
  { path: '/profile', title: 'Profile', icon: UserRound },
]

function isOnboardingPath(path: string) {
  return path === '/onboarding' || path.startsWith('/onboarding/')
}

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
  const [ready, setReady] = useState(!hostedAuth || !navigator.onLine)
  const [session, setSession] = useState<Session | null>(browserSession)
  const [restored, setRestored] = useState(false)
  const online = useOnline()
  const navigate = useNavigate()
  const route = useLocation()
  const returning = !native && route.pathname === authCallbackPath
  const callbackFinished = useRef(false)
  const launchRead = useRef(false)
  const destination = useRef('')
  const queryClient = useMemo(client, [session?.key, session?.demo])
  const offline = useOfflineCache(queryClient, session?.key)
  useEffect(() => {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light'
    localStorage.setItem('formation.theme', dark ? 'dark' : 'light')
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#191f1b' : '#f4f1e9')
    void applyTheme(dark).catch(() => {})
  }, [dark])
  useEffect(() => {
    if (!hostedAuth) return
    const { data } = hostedAuth.auth.onAuthStateChange((_event, current) => {
      if (current) {
        sessionStorage.removeItem(demoStorageKey)
        setSession({ token: current.access_token, key: current.user.id, demo: false, refreshToken: current.refresh_token })
      } else {
        setSession(previous => previous?.demo || !navigator.onLine ? previous : null)
      }
      setReady(true)
    })
    return () => data.subscription.unsubscribe()
  }, [])
  useEffect(() => {
    if (!returning) callbackFinished.current = false
    if (returning && ready && session && !session.demo && !callbackFinished.current) {
      callbackFinished.current = true
      navigate(takeAuthReturnPath(), { replace: true })
    }
  }, [returning, ready, session, navigate])

  useEffect(() => {
    if (!isAndroid) return
    let disposed = false
    const open = (url: string) => {
      const code = joinCode(url)
      if (!disposed && code) {
        destination.current = joinPath(code)
        navigate(destination.current)
      }
    }
    const links = NativeApp.addListener('appUrlOpen', event => open(event.url)).catch(() => undefined)
    const taps = PushNotifications.addListener('pushNotificationActionPerformed', event => {
      const path = notificationPath(event.notification.data?.path)
      if (!disposed && path) {
        destination.current = path
        navigate(path)
      }
    }).catch(() => undefined)
    if (!launchRead.current) {
      launchRead.current = true
      void NativeApp.getLaunchUrl().then(entry => { if (entry) open(entry.url) }).catch(() => {})
    }
    return () => {
      disposed = true
      void links.then(handle => handle?.remove()).catch(() => {})
      void taps.then(handle => handle?.remove()).catch(() => {})
    }
  }, [navigate])

  useEffect(() => {
    if (session) void syncSession(session).catch(() => {})
  }, [session])
  useEffect(() => {
    if (isAndroid && online && session) void enablePush(session, false).catch(() => {})
  }, [session?.key, online])
  useEffect(() => {
    if (!restored || !session?.refreshToken || !hostedAuth || !online) return
    let active = true
    void hostedAuth.auth.setSession({ access_token: session.token, refresh_token: session.refreshToken })
      .then(result => { if (active && !result.error) setRestored(false) }).catch(() => {})
    return () => { active = false }
  }, [restored, online, session?.key])

  function onDemo(token: string) {
    const signedIn = demoSession(token)
    if (!signedIn) return
    if (!native) sessionStorage.setItem(demoStorageKey, token)
    setSession(signedIn)
    if (route.pathname !== '/join') navigate(destination.current || '/')
    destination.current = ''
  }
  function onUnlock(saved: Session) {
    setSession(saved)
    setRestored(!saved.demo)
    if (route.pathname !== '/join') navigate(destination.current || '/')
    destination.current = ''
  }
  async function logout() {
    await forgetBiometrics()
    if (session && isAndroid) await disablePush(session).catch(() => {})
    await offline.clear()
    if (!session?.demo && hostedAuth && navigator.onLine) await hostedAuth.auth.signOut({ scope: 'local' }).catch(() => {})
    localStorage.removeItem(hostedStorageKey)
    sessionStorage.removeItem(demoStorageKey)
    clearOnboardingDrafts()
    queryClient.clear()
    setRestored(false)
    setSession(null)
    destination.current = ''
    navigate('/')
  }
  const toggleTheme = () => setDark(previous => !previous)
  if (!ready) return <main className="sign-in"><State>Checking your session…</State></main>
  if (!session) {
    if (isOnboardingPath(route.pathname)) return <Navigate to="/" replace />
    if (route.pathname === '/demo') return <DemoAccess onDemo={onDemo} dark={dark} toggleTheme={toggleTheme} />
    return <SignIn key={returning ? 'callback' : 'access'} onUnlock={onUnlock} dark={dark} toggleTheme={toggleTheme} returning={returning} />
  }
  if (!offline.ready || (returning && !session.demo)) return <main className="sign-in"><State>Opening your workspace…</State></main>
  return <QueryClientProvider client={queryClient}>
    <Workspace key={session.key} session={session} dark={dark} toggleTheme={toggleTheme} logout={logout} online={online} lastSync={offline.lastSync} />
  </QueryClientProvider>
}

function Navigation({ person, demo, active, dark, toggleTheme, signOut, close }: {
  person?: StudentProfile; demo: boolean; active: string; dark: boolean; toggleTheme: () => void; signOut: () => void; close?: () => void
}) {
  return <>
    <div className="sidebar-head">
      <Link to="/" aria-label="Formation home" onClick={close}><Brand /></Link>
      {close && <button className="icon-button" type="button" onClick={close} aria-label="Close menu">
        <X size={20} aria-hidden="true" />
      </button>}
    </div>
    <nav aria-label="Main navigation">
      {links.map(({ path, title, icon: Icon }) => <Link className={'nav-link' + (active === path ? ' active' : '')}
        to={path} key={path} aria-current={active === path ? 'page' : undefined} onClick={close}>
        <Icon size={18} strokeWidth={1.85} aria-hidden="true" /><span>{title}</span>
      </Link>)}
    </nav>
    <div className="account-card">
      {person && <Link to="/profile" className="account-summary" onClick={close}><Avatar name={person.name} />
        <div><strong>{person.name}</strong>{demo && <span>Demo account</span>}</div>
      </Link>}
      <button className="nav-link account-action" type="button" aria-label="Toggle theme" onClick={toggleTheme}>
        {dark ? <Sun size={17} aria-hidden="true" /> : <Moon size={17} aria-hidden="true" />} {dark ? 'Light theme' : 'Dark theme'}
      </button>
      <button className="nav-link account-action" type="button" onClick={() => { close?.(); signOut() }}>
        <LogOut size={17} aria-hidden="true" /> Sign out
      </button>
    </div>
  </>
}

function Workspace({ session, dark, toggleTheme, logout, online, lastSync }: {
  session: Session; dark: boolean; toggleTheme: () => void; logout: () => Promise<void>; online: boolean; lastSync: number
}) {
  const [logoutError, setLogoutError] = useState('')
  const [menuOpen, setMenuOpen] = useState(false)
  const menu = useRef<HTMLDialogElement>(null)
  const menuButton = useRef<HTMLButtonElement>(null)
  const person = useQuery({
    queryKey: ['profile'], queryFn: () => api.profile(session.token), refetchOnMount: 'always',
  })
  const profileReady = !online || person.isFetchedAfterMount || !person.isFetching
  const route = useLocation()
  const setupRoute = isOnboardingPath(route.pathname)
  const incoming = route.pathname === '/join' ? codeFromHash(route.hash) : ''
  const savedJoin = setupRoute && typeof route.state?.teamJoinCode === 'string' ? joinCode(route.state.teamJoinCode) : ''
  const afterSetup = savedJoin ? joinPath(savedJoin) : '/'
  const origin = typeof route.state?.from === 'string' ? route.state.from.split('?')[0] : ''
  const active = route.pathname.startsWith('/projects') ? (['/discover', '/inbox', '/'].includes(origin) ? origin : '/projects') : route.pathname
  const signOut = () => { setLogoutError(''); void logout().catch(error => setLogoutError(error.message)) }
  useEffect(() => {
    if (!menuOpen) return
    const wide = matchMedia('(min-width: 769px)')
    const closeOnResize = () => { if (wide.matches) menu.current?.close() }
    wide.addEventListener('change', closeOnResize)
    const back = isAndroid ? NativeApp.addListener('backButton', () => menu.current?.close()).catch(() => undefined) : undefined
    return () => {
      wide.removeEventListener('change', closeOnResize)
      void back?.then(handle => handle?.remove()).catch(() => {})
    }
  }, [menuOpen])
  useEffect(() => { if (menu.current?.open) menu.current.close() }, [route.key])
  if (setupRoute && profileReady && person.data) {
    if (person.data.onboarded) return <Navigate to={afterSetup} replace />
    return <Onboarding key={person.data.id} person={person.data} token={session.token}
      dark={dark} toggleTheme={toggleTheme} logout={logout} afterSetup={afterSetup} />
  }
  const navProps = { person: person.data, demo: session.demo, active, dark, toggleTheme, signOut }
  return <div className="app-frame">
    <a className="skip-link" href="#main-content" onClick={event => {
      event.preventDefault()
      document.getElementById('main-content')?.focus()
    }}>Skip to content</a>
    <aside className="sidebar desktop-sidebar"><Navigation {...navProps} /></aside>
    <dialog className="navigation-drawer" id="mobile-navigation" aria-label="Formation menu" ref={menu}
      onClick={event => { if (event.target === event.currentTarget) event.currentTarget.close() }}
      onClose={() => { setMenuOpen(false); menuButton.current?.focus() }}>
      <div className="sidebar drawer-content"><Navigation {...navProps} close={() => menu.current?.close()} /></div>
    </dialog>
    <div className="work-area">
      <header className="topbar mobile-topbar">
        <Link to="/" aria-label="Formation home"><Brand /></Link>
        <button className="button secondary menu-button" type="button" ref={menuButton} aria-controls="mobile-navigation"
          aria-haspopup="dialog" aria-expanded={menuOpen} onClick={() => { menu.current?.showModal(); setMenuOpen(true) }}>
          <Menu size={18} aria-hidden="true" /> Menu
        </button>
      </header>
      {!online && <div className="offline-banner" role="status">
        {lastSync > 0 ? 'Offline · viewing saved data. Last synced ' + new Date(lastSync).toLocaleString() + '.' : 'Offline. No saved data yet.'}
      </div>}
      <main id="main-content" tabIndex={-1}>
        {logoutError && <State error>{logoutError}</State>}
        {(person.isPending || !profileReady) && <State>{online ? 'Loading your workspace…' : 'Connect to the internet to open this workspace for the first time.'}</State>}
        {person.error && <State error>{person.error.message} {person.error instanceof ApiError && person.error.status === 401
          ? <button className="text-button" onClick={signOut}>Return to sign in</button>
          : <button className="text-button" onClick={() => person.refetch()}>Retry</button>}</State>}
        {profileReady && person.data && !person.data.onboarded && <div className="setup-reminder">
          <strong>Finish your profile</strong>
          <Link className="button secondary" to={onboardingStart} state={incoming ? { teamJoinCode: incoming } : undefined}>
            Set up profile <ArrowRight size={15} aria-hidden="true" />
          </Link>
        </div>}
        {profileReady && person.data && <Routes>
          <Route path="/" element={<Home token={session.token} />} />
          <Route path="/discover" element={<Discover token={session.token} />} />
          <Route path="/projects" element={<Projects token={session.token} viewer={person.data.id} />} />
          <Route path="/projects/new" element={<CreateProject token={session.token} account={session.key} />} />
          <Route path="/projects/:id" element={<ProjectPage token={session.token} viewer={person.data.id} />} />
          <Route path="/projects/:id/roles" element={<ProjectRoles token={session.token} viewer={person.data.id} />} />
          <Route path="/projects/:id/recruitment" element={online ? <Suspense fallback={<State>Opening recruitment…</State>}>
            <ProjectRecruitment key={route.pathname} token={session.token} />
          </Suspense> : <State>Connect to review recruitment.</State>} />
          <Route path="/inbox" element={<Inbox token={session.token} />} />
          <Route path="/join" element={<Join token={session.token} />} />
          <Route path="/profile" element={<Profile token={session.token} person={person.data} session={session} />} />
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

if (!native && import.meta.env.PROD && 'serviceWorker' in navigator) {
  navigator.serviceWorker.register('/formation-sw.js').catch(() => {})
}
