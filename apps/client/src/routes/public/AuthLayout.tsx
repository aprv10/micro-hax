import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Moon, Sun } from 'lucide-react'
import { Brand } from '../../components/common'
import '../landing.css'
import './auth.css'

export function AuthLayout({ dark, toggleTheme, children }: { dark: boolean; toggleTheme: () => void; children: ReactNode }) {
  return <div className="landing">
    <header className="landing-header">
      <div className="wrap landing-wrap">
        <Link to="/" aria-label="Formation home"><Brand /></Link>
        <button type="button" className="icon-button" aria-label="Toggle theme" onClick={toggleTheme}>
          {dark ? <Sun size={18} aria-hidden="true" /> : <Moon size={18} aria-hidden="true" />}
        </button>
      </div>
    </header>
    <main className="auth-main">
      <div className="auth-panel">{children}</div>
    </main>
  </div>
}
