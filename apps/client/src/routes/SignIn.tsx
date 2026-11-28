import { useState } from 'react'
import type { FormEvent } from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { ArrowRight, Moon, Sun } from 'lucide-react'
import { api } from '../lib/api'
import { hostedAuth } from '../lib/auth'
import { Avatar, Brand, State } from '../components/common'

export function SignIn({ onDemo, dark, toggleTheme }: {
  onDemo: (token: string) => void; dark: boolean; toggleTheme: () => void
}) {
  const accounts = useQuery({ queryKey: ['demo-accounts'], queryFn: api.accounts, retry: false })
  const demo = useMutation({ mutationFn: api.demoLogin, onSuccess: result => onDemo(result.access_token) })
  const onboarding = useMutation({ mutationFn: api.demoOnboarding, onSuccess: result => onDemo(result.access_token) })
  const demoBusy = demo.isPending || onboarding.isPending
  const [signup, setSignup] = useState(false)
  const [notice, setNotice] = useState('')
  const signIn = useMutation({
    mutationFn: async (form: FormData) => {
      if (!hostedAuth) return
      const email = String(form.get('email'))
      const password = String(form.get('password'))
      const result = signup
        ? await hostedAuth.auth.signUp({ email, password, options: { data: { full_name: form.get('name') } } })
        : await hostedAuth.auth.signInWithPassword({ email, password })
      if (result.error) throw result.error
      if (signup && !result.data.session) setNotice('Check your email to confirm your account, then sign in.')
    },
  })
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setNotice('')
    signIn.mutate(new FormData(event.currentTarget))
  }
  return <main className="sign-in">
    <header className="signin-header"><Brand /><button type="button" className="icon-button" aria-label="Toggle theme" onClick={toggleTheme}>
      {dark ? <Sun size={18} /> : <Moon size={18} />}
    </button></header>
    <div className="sign-in-inner">
      <div className="signin-intro">
        <div className="signin-symbol" aria-hidden="true"><span /><span /><span /><span /></div>
        <h1>Good projects start<br />with the right team.</h1>
        <p>Create a project, define the roles you need, and give your team a place to work.</p>
      </div>
      <section className="login-panel">
        {hostedAuth && <form className="stack" onSubmit={submit}>
          <div><h2>{signup ? 'Create account' : 'Sign in'}</h2><p className="muted">Use your Formation account.</p></div>
          {signup && <label>Name<input name="name" required maxLength={80} autoComplete="name" /></label>}
          <label>Email<input type="email" name="email" required autoComplete="email" /></label>
          <label>Password<input type="password" name="password" required minLength={6}
            autoComplete={signup ? 'new-password' : 'current-password'} /></label>
          <button className="button primary" disabled={signIn.isPending}>{signup ? 'Create account' : 'Sign in'}</button>
          <button className="text-button" type="button" onClick={() => { setSignup(!signup); signIn.reset(); setNotice('') }}>
            {signup ? 'Back to sign in' : 'Create an account'}
          </button>
          {signIn.error && <State error>{signIn.error.message}</State>}
          {notice && <State>{notice}</State>}
        </form>}
        {accounts.isPending && <State>Checking available accounts…</State>}
        {accounts.error && <State error>{accounts.error.message} <button className="text-button" onClick={() => accounts.refetch()}>Retry</button></State>}
        {!!accounts.data?.accounts.length && <div className="demo-accounts">
          <div><h2>Explore the demo</h2><p className="muted">Set up a new profile or open a sample account with projects and skills.</p></div>
          <button className="button primary fit" disabled={demoBusy}
            onClick={() => onboarding.mutate()}>Try profile setup <ArrowRight size={16} /></button>
          <div className="account-list">
            {accounts.data.accounts.map(account => <button className="account-row" key={account.id}
              disabled={demoBusy} onClick={() => demo.mutate(account.id)}>
              <Avatar name={account.name} /><strong>{account.name}</strong><ArrowRight size={16} aria-hidden="true" />
            </button>)}
          </div>
          {demo.error && <State error>{demo.error.message}</State>}
          {onboarding.error && <State error>{onboarding.error.message}</State>}
        </div>}
        {accounts.data?.accounts.length === 0 && !hostedAuth && <State>Sign-in is unavailable. Configure Supabase Auth or enable demo accounts.</State>}
      </section>
    </div>
  </main>
}
