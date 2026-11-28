import { ArrowRight, Layers3, Plus, UserRound } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { api } from '../lib/api'
import type { Profile } from '../lib/api'
import { ProjectRow, State } from '../components/common'

export function Home({ token, person }: { token: string; person: Profile }) {
  const own = useQuery({ queryKey: ['projects', 'mine'], queryFn: () => api.projects(token, true) })
  const others = useQuery({ queryKey: ['projects', 'open'], queryFn: () => api.projects(token) })

  return <div className="page home-page">
    <header className="page-title">
      <div><h1>Hi, {person.name.split(' ')[0]}</h1><p>Here’s what’s happening with your projects.</p></div>
      <Link className="button primary top-action" to="/projects/new"><Plus size={17} /> New project</Link>
    </header>
    <section className="home-hero">
      <div className="hero-art" aria-hidden="true"><i /><i /><i /><i /><i /><i /></div>
      <div className="hero-content">
        <div className="hero-icon"><Layers3 size={19} /></div>
        <h2>What are you building?</h2>
        <p>Give your idea a project space and lay out the roles you need to make it happen.</p>
        <Link className="button hero-button" to="/projects/new">Create a project <ArrowRight size={16} /></Link>
      </div>
    </section>
    <div className="home-grid">
      <div className="stack">
        <section>
          <div className="section-heading"><h2>Your projects</h2><Link to="/projects">View all <ArrowRight size={14} /></Link></div>
          <div className="panel">
            {own.isPending && <State>Loading projects…</State>}
            {own.error && <State error>{own.error.message}</State>}
            {own.data?.map(project => <ProjectRow key={project.id} project={project} detail />)}
            {own.data?.length === 0 && <State>Projects you create or join will appear here.</State>}
          </div>
        </section>
        <section>
          <div className="section-heading"><h2>Open projects</h2></div>
          <div className="panel">
            {others.isPending && <State>Loading open projects…</State>}
            {others.error && <State error>{others.error.message}</State>}
            {others.data?.slice(0, 5).map(project => <ProjectRow key={project.id} project={project} />)}
            {others.data?.length === 0 && <State>There are no open projects to view yet.</State>}
          </div>
        </section>
      </div>
      <aside>
        <div className="section-heading"><h2>Your profile</h2></div>
        <div className="panel profile-summary">
          <div className="summary-icon"><UserRound size={19} /></div>
          <h3>{person.onboarded ? 'Show what you can do' : 'Set up your profile'}</h3>
          <p>Add the skills you can contribute, what you want to learn, and when you can meet.</p>
          <Link className="button secondary" to="/profile">{person.onboarded ? 'Edit profile' : 'Complete profile'} <ArrowRight size={15} /></Link>
        </div>
      </aside>
    </div>
  </div>
}
