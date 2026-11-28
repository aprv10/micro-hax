import { useMutation, useQuery } from '@tanstack/react-query'
import { ArrowLeft, ArrowRight, Moon, Sun } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Avatar, Brand, State } from '../components/common'
import { api } from '../lib/api'

export function DemoAccess({ onDemo, dark, toggleTheme }: {
  onDemo: (token: string) => void; dark: boolean; toggleTheme: () => void
}) {
  const accounts = useQuery({ queryKey: ['demo-accounts'], queryFn: api.accounts, retry: false })
  const demo = useMutation({ mutationFn: api.demoLogin, onSuccess: result => onDemo(result.access_token), gcTime: 0 })

  return <main className="sign-in">
    <header className="signin-header">
      <Brand />
      <button type="button" className="icon-button" aria-label="Toggle theme" onClick={toggleTheme}>
        {dark ? <Sun size={18} aria-hidden="true" /> : <Moon size={18} aria-hidden="true" />}
      </button>
    </header>
    <section className="demo-accounts" aria-labelledby="demo-title">
      <Link to="/" className="back-link"><ArrowLeft size={16} aria-hidden="true" /> Back to sign-in</Link>
      <h1 id="demo-title">Formation demo</h1>
      {accounts.isPending && <State>Loading sample accounts…</State>}
      {accounts.error && <State error>{accounts.error.message} <button type="button" className="text-button" onClick={() => accounts.refetch()}>Retry</button></State>}
      {accounts.data?.accounts.length === 0 && <State>Demo accounts are unavailable on this site.</State>}
      {!!accounts.data?.accounts.length && <>
        <form className="panel form-section demo-sign-in" onSubmit={event => {
          event.preventDefault()
          const fields = new FormData(event.currentTarget)
          demo.mutate({ email: String(fields.get('email')), password: String(fields.get('password')) })
        }}>
          <h2>Use a demo email and password</h2>
          <div className="input-grid">
            <label>Email<input type="email" name="email" autoComplete="username" spellCheck={false} required /></label>
            <label>Password<input type="password" name="password" autoComplete="current-password" required /></label>
          </div>
          <button className="button primary fit" disabled={demo.isPending}>{demo.isPending ? 'Signing in…' : 'Sign in to demo'}</button>
        </form>
        {demo.error && <State error>{demo.error.message}</State>}
        <h2>Sample accounts</h2>
        <div className="account-list">
          {accounts.data.accounts.map(account => <button type="button" className="account-row" key={account.id}
            disabled={demo.isPending} onClick={() => demo.mutate({ account: account.id })}>
            <Avatar name={account.name} /><strong>{account.name}</strong><ArrowRight size={16} aria-hidden="true" />
          </button>)}
        </div>
      </>}
    </section>
  </main>
}
