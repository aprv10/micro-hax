import { Link } from 'react-router-dom'
import { ArrowRight, Compass, Moon, Sun, UserRound, UsersRound } from 'lucide-react'
import { Brand } from '../../components/common'
import '../landing.css'

const steps = [
  { icon: UserRound, title: 'Build your profile', text: 'List your skills, how well you know them, and the hours you are free each week.' },
  { icon: Compass, title: 'Start or find a project', text: 'Post an idea with the roles it needs, or search for projects that need what you can do.' },
  { icon: UsersRound, title: 'Form the team', text: 'Formation suggests people who fit each role and share working time. The project lead approves every invitation.' },
]

export function Landing({ dark, toggleTheme }: { dark: boolean; toggleTheme: () => void }) {
  return <div className="landing">
    <a className="skip-link" href="#landing-main" onClick={event => {
      event.preventDefault()
      document.getElementById('landing-main')?.focus()
    }}>Skip to content</a>
    <header className="landing-header">
      <div className="wrap landing-wrap">
        <Brand />
        <nav className="landing-nav" aria-label="Account">
          <Link className="button secondary" to="/signin">Sign in</Link>
          <button type="button" className="icon-button" aria-label="Toggle theme" onClick={toggleTheme}>
            {dark ? <Sun size={18} aria-hidden="true" /> : <Moon size={18} aria-hidden="true" />}
          </button>
        </nav>
      </div>
    </header>
    <main className="landing-main" id="landing-main" tabIndex={-1}>
      <section className="landing-hero" aria-labelledby="landing-title">
        <div className="wrap landing-wrap landing-content">
          <div className="landing-intro">
            <span className="landing-badge"><b>New</b> Teams matched by skill and shared time</span>
            <h1 id="landing-title">Find your <em>team.</em></h1>
            <p>Start a student project or join a team that needs your skills.</p>
            <div className="landing-actions">
              <Link className="button primary" to="/signup">Create an account <ArrowRight size={17} aria-hidden="true" /></Link>
              <Link className="button secondary" to="/signin">Sign in</Link>
            </div>
          </div>
          <div className="landing-preview" aria-hidden="true">
            <div className="preview-window">
              <div className="preview-bar"><i /><i /><i /></div>
              <div className="preview-body">
                <div className="preview-col">
                  <span className="preview-label">Open roles</span>
                  {[['Frontend lead', '1 of 2 filled', '96%'], ['Data analyst', '2 places open', '88%'], ['UX researcher', '1 place open', '81%']].map(([role, note, score]) =>
                    <div className="preview-role" key={role}><span className="icon-well"><UsersRound size={16} /></span>
                      <div><strong>{role}</strong><small>{note}</small></div><span className="score">{score}</span></div>)}
                </div>
                <div className="preview-col">
                  <span className="preview-label">Shared time</span>
                  <div className="heatmap">{Array.from({ length: 36 }, (_, index) => <i key={index} className={[2, 3, 4, 9, 10, 15, 16, 17, 22, 28, 29].includes(index) ? 'on' : undefined} />)}</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
      <section className="landing-steps" aria-labelledby="how-title">
        <div className="wrap landing-wrap">
          <h2 id="how-title">How it works</h2>
          <ol>
            {steps.map(({ icon: Icon, title, text }) => <li key={title}>
              <span className="landing-step-icon" aria-hidden="true"><Icon size={20} /></span>
              <h3>{title}</h3>
              <p>{text}</p>
            </li>)}
          </ol>
        </div>
      </section>
      <section className="landing-cta" aria-labelledby="cta-title">
        <div className="wrap landing-wrap">
          <h2 id="cta-title">Ready to build with a team?</h2>
          <Link className="button primary" to="/signup">Create an account <ArrowRight size={17} aria-hidden="true" /></Link>
        </div>
      </section>
    </main>
  </div>
}
