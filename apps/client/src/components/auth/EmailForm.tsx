// Form layout adapted from shadcn/ui's signup block (MIT). See docs/third-party-notices.md.
import { useState } from 'react'
import type { FormEvent } from 'react'
import { useMutation } from '@tanstack/react-query'
import { Eye, EyeOff } from 'lucide-react'
import { authRedirectUrl, hostedAuth } from '../../lib/auth'
import { State } from '../common'

function limited(error: unknown) {
  const failure = error as { code?: string; message?: string; status?: number }
  return failure?.code === 'over_email_send_rate_limit' || failure?.status === 429 || /rate limit/i.test(failure?.message ?? '')
}

export function EmailForm({ signup, onSent }: { signup: boolean; onSent?: (address: string) => void }) {
  const [email, setEmail] = useState('')
  const [visiblePassword, setVisiblePassword] = useState(false)
  const password = useMutation({
    networkMode: 'always',
    gcTime: 0,
    mutationFn: async ({ address, secret }: { address: string; secret: string }) => {
      if (!hostedAuth) return
      const result = signup
        ? await hostedAuth.auth.signUp({ email: address, password: secret, options: { emailRedirectTo: authRedirectUrl() } })
        : await hostedAuth.auth.signInWithPassword({ email: address, password: secret })
      if (result.error) {
        if (limited(result.error)) {
          throw new Error(signup
            ? 'Too many sign-up emails were sent. Wait a while or sign in instead.'
            : 'Too many attempts. Wait a moment and try again.')
        }
        throw result.error
      }
      if (signup && !result.data.session) {
        setVisiblePassword(false)
        onSent?.(address)
      }
    },
  })

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const fields = new FormData(event.currentTarget)
    password.mutate({ address: email.trim(), secret: String(fields.get('password')) })
  }

  return <>
    {!hostedAuth && <State error>Sign-in is not configured for this site.</State>}
    <form className="access-form" onSubmit={submit}>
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
      <button className="button primary" disabled={!hostedAuth || password.isPending}>
        {password.isPending ? signup ? 'Creating account…' : 'Signing in…' : signup ? 'Create account' : 'Sign in'}
      </button>
    </form>
    {password.error && <State error>{password.error.message}</State>}
  </>
}
