import { useEffect } from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Fingerprint } from 'lucide-react'
import { EmailForm } from '../../components/auth/EmailForm'
import { GoogleButton } from '../../components/auth/GoogleButton'
import { State } from '../../components/common'
import { authCallbackError, native, rememberJoinCode } from '../../lib/auth'
import { deviceCapabilities, isAndroid, unlockBiometrics } from '../../platform/device'
import type { DeviceSession } from '../../platform/device'
import { AuthLayout } from './AuthLayout'

// A team join link opened while signed out continues after sign-in.
export function JoinRedirect() {
  const { hash } = useLocation()
  const navigate = useNavigate()
  useEffect(() => {
    rememberJoinCode(hash)
    navigate('/signin', { replace: true })
  }, [])
  return null
}

export function SignIn({ onUnlock, dark, toggleTheme, returning }: {
  onUnlock: (session: DeviceSession) => void; dark: boolean; toggleTheme: () => void; returning: boolean
}) {
  const device = useQuery({ queryKey: ['unlock-capability'], queryFn: deviceCapabilities, enabled: isAndroid, staleTime: 0 })
  const unlock = useMutation({ mutationFn: unlockBiometrics, onSuccess: onUnlock, networkMode: 'always' })
  return <AuthLayout dark={dark} toggleTheme={toggleTheme}>
    <h1>Sign in</h1>
    {returning && authCallbackError && <State error>{authCallbackError}</State>}
    {returning && !authCallbackError && <State>If you confirmed your email, sign in to continue.</State>}
    {device.data?.savedSession && <>
      <button className="button secondary" onClick={() => unlock.mutate()} disabled={unlock.isPending || !device.data.biometrics}>
        <Fingerprint size={17} aria-hidden="true" /> {unlock.isPending ? 'Opening saved sign-in…' : 'Unlock with biometrics'}
      </button>
      {unlock.error && <State error>{unlock.error.message}</State>}
    </>}
    <GoogleButton signup={false} />
    {!native && <div className="access-divider">or use email</div>}
    <EmailForm signup={false} />
    <div className="access-links">
      <p>New to Formation? <Link className="text-button" to="/signup">Create an account</Link></p>
    </div>
  </AuthLayout>
}
