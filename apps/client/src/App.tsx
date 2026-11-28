import { useEffect, useMemo, useRef, useState } from 'react'
import { App as NativeApp } from '@capacitor/app'
import { PushNotifications } from '@capacitor/push-notifications'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { Navigate, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import { State } from './components/common'
import { ApiError } from './lib/api'
import { authCallbackPath, hostedAuth, hostedStorageKey, native, takeAuthReturnPath } from './lib/auth'
import { joinCode, joinPath } from './lib/joinCodes'
import { applyTheme, forgetBiometrics, isAndroid, syncSession } from './platform/device'
import { useOfflineCache, useOnline } from './platform/offline'
import { disablePush, enablePush, notificationPath } from './platform/push'
import { clearOnboardingDrafts } from './routes/Onboarding'
import { Landing } from './routes/public/Landing'
import { JoinRedirect, SignIn } from './routes/public/SignIn'
import { SignUp } from './routes/public/SignUp'
import { Workspace } from './app/Workspace'
import { browserSession, isOnboardingPath } from './app/session'
import type { Session } from './app/session'

function client() {
  return new QueryClient({ defaultOptions: { queries: {
    staleTime: 20_000,
    retry: (count, error) => count === 0 && (!(error instanceof ApiError) || error.status >= 500),
  } } })
}

function themeInitial() {
  return (localStorage.getItem('formation.theme') ?? (matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark')) === 'dark'
}

export function App() {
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
  const queryClient = useMemo(client, [session?.key])
  const offline = useOfflineCache(queryClient, session?.key)
  useEffect(() => {
    document.documentElement.dataset.theme = dark ? 'dark' : 'light'
    localStorage.setItem('formation.theme', dark ? 'dark' : 'light')
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#07080a' : '#f5f5f6')
    void applyTheme(dark).catch(() => {})
  }, [dark])
  useEffect(() => {
    if (!hostedAuth) return
    const { data } = hostedAuth.auth.onAuthStateChange((_event, current) => {
      if (current) {
        setSession({ token: current.access_token, key: current.user.id, refreshToken: current.refresh_token })
      } else {
        setSession(previous => !navigator.onLine ? previous : null)
      }
      setReady(true)
    })
    return () => data.subscription.unsubscribe()
  }, [])
  useEffect(() => {
    if (!returning) callbackFinished.current = false
    if (returning && ready && session && !callbackFinished.current) {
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

  function onUnlock(saved: Session) {
    setSession(saved)
    setRestored(true)
    if (route.pathname !== '/join') navigate(destination.current || '/')
    destination.current = ''
  }
  async function logout() {
    await forgetBiometrics()
    if (session && isAndroid) await disablePush(session).catch(() => {})
    await offline.clear()
    if (hostedAuth && navigator.onLine) await hostedAuth.auth.signOut({ scope: 'local' }).catch(() => {})
    localStorage.removeItem(hostedStorageKey)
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
    return <Routes>
      <Route path="/" element={<Landing dark={dark} toggleTheme={toggleTheme} />} />
      <Route path="/signup" element={<SignUp dark={dark} toggleTheme={toggleTheme} />} />
      <Route path="/signin" element={<SignIn dark={dark} toggleTheme={toggleTheme} onUnlock={onUnlock} returning={false} />} />
      <Route path={authCallbackPath} element={<SignIn dark={dark} toggleTheme={toggleTheme} onUnlock={onUnlock} returning />} />
      <Route path="/join" element={<JoinRedirect />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  }
  if (!offline.ready || returning) return <main className="sign-in"><State>Opening your workspace…</State></main>
  return <QueryClientProvider client={queryClient}>
    <Workspace key={session.key} session={session} dark={dark} toggleTheme={toggleTheme} logout={logout} online={online} lastSync={offline.lastSync} />
  </QueryClientProvider>
}
