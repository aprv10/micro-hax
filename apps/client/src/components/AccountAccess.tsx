// Form layout adapted from shadcn/ui's signup block (MIT). See docs/third-party-notices.md.
import { useState } from 'react'
import type { FormEvent } from 'react'
import { useMutation } from '@tanstack/react-query'
import { ArrowLeft, Eye, EyeOff, Mail } from 'lucide-react'
import { authCallbackError, authRedirectUrl, hostedAuth, native } from '../lib/auth'
import googleLogo from './google-g.png'
import { State } from './common'

export function AccountAccess({ returning }: { returning: boolean }) {
  const [signup, setSignup] = useState(!returning)
  const [emailOpen, setEmailOpen] = useState(returning || native)
  const [email, setEmail] = useState('')
  const [visiblePassword, setVisiblePassword] = useState(false)
  const [confirmation, setConfirmation] = useState('')
  const [callbackNotice, setCallbackNotice] = useState(returning)
  const password = useMutation({
    networkMode: 'always',
    gcTime: 0,
    mutationFn: async ({ address, secret }: { address: string; secret: string }) => {
      if (!hostedAuth) return
      const result = signup
        ? await hostedAuth.auth.signUp({ email: address, password: secret, options: { emailRedirectTo: authRedirectUrl() } })
        : await hostedAuth.auth.signInWithPassword({ email: address, password: secret })
      if (result.error) throw result.error
      if (signup && !result.data.session) {
        setVisiblePassword(false)
        setConfirmation(address)
      }
    },
  })
  const google = useMutation({
    networkMode: 'always',
    mutationFn: async () => {
      if (!hostedAuth) return
      const { data, error } = await hostedAuth.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: authRedirectUrl(), skipBrowserRedirect: true },
      })
      if (error) throw error
      if (!data.url) throw new Error('Google sign-in is unavailable. Try again or use email.')
      window.location.assign(data.url)
    },
  })
  const busy = password.isPending || google.isPending

  function changeForm(nextSignup: boolean, nextEmail: boolean) {
    setSignup(nextSignup)
    setEmailOpen(nextEmail)
    setVisiblePassword(false)
    setConfirmation('')
    setCallbackNotice(false)
    password.reset()
    google.reset()
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const fields = new FormData(event.currentTarget)
    setCallbackNotice(false)
    password.mutate({ address: email.trim(), secret: String(fields.get('password')) })
  }

  return <section className="panel access-card" aria-labelledby="access-title">
    {confirmation ? <>
      <span className="access-mail" aria-hidden="true"><Mail size={22} /></span>
      <h2 id="access-title">Check your inbox</h2>
      <p className="muted" role="status">We sent a confirmation link to <strong>{confirmation}</strong>. Open it, then sign in if asked.</p>
      <button className="button secondary" type="button" onClick={() => changeForm(false, true)}>Back to sign in</button>
    </> : <>
      <header>
        <h2 id="access-title">{signup ? 'Create your account' : 'Sign in'}</h2>
      </header>
      {!hostedAuth && <p className="access-demo-note">Live accounts are unavailable in this preview.</p>}
      {callbackNotice && authCallbackError && <State error>{authCallbackError}</State>}
      {callbackNotice && !authCallbackError && <State>If you confirmed your email, sign in to continue.</State>}
      {!native && (!emailOpen || !signup) && <button type="button" className="button access-google"
        disabled={!hostedAuth || busy} onClick={() => { setCallbackNotice(false); google.mutate() }}>
        <img src={googleLogo} alt="" width="18" height="18" />
        {google.isPending ? 'Opening Google…' : signup ? 'Sign up with Google' : 'Sign in with Google'}
      </button>}
      {!native && !emailOpen && <button type="button" className="button primary"
        disabled={busy} onClick={() => changeForm(true, true)}><Mail size={17} aria-hidden="true" /> Sign up with email</button>}
      {!native && emailOpen && !signup && <div className="access-divider">or use email</div>}
      {emailOpen && <form key={String(signup)} className="access-form" onSubmit={submit}>
        <label>Email<input type="email" name="email" required autoComplete="email" spellCheck={false} placeholder="you@example.edu"
          value={email} onChange={event => setEmail(event.target.value)} /></label>
        <div className="password-field">
          <label htmlFor="account-password">Password</label>
          <div className="password-input">
            <input id="account-password" type={visiblePassword ? 'text' : 'password'} name="password" required
              minLength={signup ? 8 : undefined} autoComplete={signup ? 'new-password' : 'current-password'}
              aria-describedby={signup ? 'password-help' : undefined} />
            <button className="icon-button" type="button" aria-label={visiblePassword ? 'Hide password' : 'Show password'}
              onClick={() => setVisiblePassword(previous => !previous)}>
              {visiblePassword ? <EyeOff size={17} /> : <Eye size={17} />}
            </button>
          </div>
          {signup && <p className="muted" id="password-help">Use at least 8 characters.</p>}
        </div>
        <button className="button primary" disabled={!hostedAuth || busy}>
          {password.isPending ? signup ? 'Creating account…' : 'Signing in…' : signup ? 'Create account' : 'Sign in'}
        </button>
      </form>}
      {(password.error || google.error) && <State error>{(password.error || google.error)?.message}</State>}
      <div className="access-links">
        {!native && signup && emailOpen && <button type="button" className="text-button" disabled={busy}
          onClick={() => changeForm(true, false)}><ArrowLeft size={14} /> Other sign-up options</button>}
        <p>{signup ? 'Already have an account?' : 'New to Formation?'}{' '}
          <button type="button" className="text-button" disabled={busy}
            onClick={() => changeForm(!signup, signup || native)}>{signup ? 'Sign in' : 'Create an account'}</button>
        </p>
      </div>
    </>}
  </section>
}
