import { useMutation, useQuery } from '@tanstack/react-query'
import { Fingerprint, Moon, Sun } from 'lucide-react'
import { AccountAccess } from '../components/AccountAccess'
import { Brand, State } from '../components/common'
import { deviceCapabilities, isAndroid, unlockBiometrics } from '../platform/device'
import type { DeviceSession } from '../platform/device'
import './landing.css'

export function SignIn({ onUnlock, dark, toggleTheme, returning }: {
  onUnlock: (session: DeviceSession) => void; dark: boolean; toggleTheme: () => void; returning: boolean
}) {
  const device = useQuery({ queryKey: ['unlock-capability'], queryFn: deviceCapabilities, enabled: isAndroid, staleTime: 0 })
  const unlock = useMutation({ mutationFn: unlockBiometrics, onSuccess: onUnlock, networkMode: 'always' })
  return <div className="landing">
    <a className="skip-link" href="#account-access" onClick={event => {
      event.preventDefault()
      document.getElementById('account-access')?.focus()
    }}>Skip to account access</a>
    <header className="landing-header">
      <div className="wrap landing-wrap">
        <Brand />
        <button type="button" className="icon-button" aria-label="Toggle theme" onClick={toggleTheme}>
          {dark ? <Sun size={18} aria-hidden="true" /> : <Moon size={18} aria-hidden="true" />}
        </button>
      </div>
    </header>
    <main className="landing-main">
      <section className="landing-hero" aria-labelledby="landing-title">
        <div className="wrap landing-wrap landing-content">
          <div className="landing-intro">
            <h1 id="landing-title">Find your <em>team.</em></h1>
            <p>Start a student project or join a team that needs your skills.</p>
          </div>
          <div className="landing-access" id="account-access" tabIndex={-1}>
            {device.data?.savedSession && <>
              <button className="button secondary fit" onClick={() => unlock.mutate()} disabled={unlock.isPending || !device.data.biometrics}>
                <Fingerprint size={17} aria-hidden="true" /> {unlock.isPending ? 'Opening saved sign-in…' : 'Unlock with biometrics'}
              </button>
              {unlock.error && <State error>{unlock.error.message}</State>}
            </>}
            <AccountAccess returning={returning} />
          </div>
        </div>
      </section>
    </main>
  </div>
}
