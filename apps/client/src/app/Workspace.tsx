import { lazy, Suspense, useEffect, useRef, useState } from 'react'
import { App as NativeApp } from '@capacitor/app'
import { useQuery } from '@tanstack/react-query'
import { Link, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { ArrowRight, Menu } from 'lucide-react'
import { Brand, State } from '../components/common'
import { api, ApiError } from '../lib/api'
import { codeFromHash, joinCode, joinPath } from '../lib/joinCodes'
import { isAndroid } from '../platform/device'
import { Home } from '../routes/Home'
import { Discover } from '../routes/Discover'
import { Inbox } from '../routes/Inbox'
import { Join } from '../routes/Join'
import { Onboarding, onboardingStart } from '../routes/Onboarding'
import { Profile } from '../routes/Profile'
import { ProjectRoles } from '../routes/ProjectRoles'
import { CreateProject, ProjectPage, Projects } from '../routes/Projects'
import { CommandMenu } from '../components/CommandMenu'
import { Navigation } from './Navigation'
import { isOnboardingPath } from './session'
import type { Session } from './session'

const ProjectRecruitment = lazy(() => import('../routes/ProjectRecruitment').then(module => ({ default: module.ProjectRecruitment })))

export function Workspace({ session, dark, toggleTheme, logout, online, lastSync }: {
  session: Session; dark: boolean; toggleTheme: () => void; logout: () => Promise<void>; online: boolean; lastSync: number
}) {
  const [logoutError, setLogoutError] = useState('')
  const [menuOpen, setMenuOpen] = useState(false)
  const [commands, setCommands] = useState(false)
  const menu = useRef<HTMLDialogElement>(null)
  const menuButton = useRef<HTMLButtonElement>(null)
  const person = useQuery({
    queryKey: ['profile'], queryFn: () => api.profile(session.token), refetchOnMount: 'always',
  })
  const route = useLocation()
  const homeRoute = route.pathname === '/'
  const setupRoute = isOnboardingPath(route.pathname)
  const profileRejected = person.error instanceof ApiError && person.error.status === 401
  const profileReady = !!person.data && !profileRejected
  const waitingForSetup = setupRoute && online && !person.isFetchedAfterMount && person.isFetching
  const showHome = homeRoute && !profileRejected && (online || profileReady)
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
  if (setupRoute && profileReady && person.data && !waitingForSetup) {
    if (person.data.onboarded) return <Navigate to={afterSetup} replace />
    return <Onboarding key={person.data.id} person={person.data} token={session.token}
      dark={dark} toggleTheme={toggleTheme} logout={logout} afterSetup={afterSetup} />
  }
  const navProps = { person: person.data, active, dark, toggleTheme, signOut }
  return <div className="app-frame">
    <a className="skip-link" href="#main-content" onClick={event => {
      event.preventDefault()
      document.getElementById('main-content')?.focus()
    }}>Skip to content</a>
    <CommandMenu open={commands} setOpen={setCommands} dark={dark} toggleTheme={toggleTheme} signOut={signOut} />
    <aside className="sidebar desktop-sidebar"><Navigation {...navProps} openCommands={() => setCommands(true)} /></aside>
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
        {(waitingForSetup || (person.isPending && !showHome)) && <State>{online ? 'Loading your workspace…' : 'Connect to the internet to open this workspace for the first time.'}</State>}
        {person.error && <State error>{person.error.message} {profileRejected
          ? <button className="text-button" onClick={signOut}>Return to sign in</button>
          : <button className="text-button" onClick={() => person.refetch()}>Retry</button>}</State>}
        {profileReady && person.data && !person.data.onboarded && <div className="setup-reminder">
          <strong>Finish your profile</strong>
          <Link className="button secondary" to={onboardingStart} state={incoming ? { teamJoinCode: incoming } : undefined}>
            Set up profile <ArrowRight size={15} aria-hidden="true" />
          </Link>
        </div>}
        {showHome && <Home token={session.token} />}
        {!homeRoute && !waitingForSetup && profileReady && person.data && <Routes>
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
