import { ArrowRight, Plus, QrCode } from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { api } from '../lib/api'
import { ProjectRow, State } from '../components/common'
import { IdeaDraft } from '../features/IdeaDraft'
import './home.css'

export function Home({ token }: { token: string }) {
  const [params] = useSearchParams()
  const talking = !!params.get('idea')
  const own = useQuery({
    queryKey: ['projects', 'mine'], queryFn: () => api.projects(token, true), refetchOnMount: 'always', enabled: !talking,
  })
  const others = useQuery({
    queryKey: ['projects', 'open'], queryFn: () => api.projects(token), refetchOnMount: 'always', enabled: !talking,
  })

  return <div className="page home-page">
    <IdeaDraft token={token} />
    {!talking &&
    <div className="home-projects">
      <div className="home-actions">
        <Link className="button secondary" to="/projects/new"><Plus size={16} aria-hidden="true" /> New project</Link>
        <Link className="button secondary" to="/join"><QrCode size={16} aria-hidden="true" /> Join with QR</Link>
      </div>
      <div className="home-grid stagger">
        <section>
          <div className="section-heading"><h2>Your projects</h2><Link to="/projects">View all <ArrowRight size={14} aria-hidden="true" /></Link></div>
          <div className="panel">
            {own.isPending && <State>Loading projects…</State>}
            {own.error && <State error>{own.error.message}</State>}
            {own.data?.map(project => <ProjectRow key={project.id} project={project} detail />)}
            {own.data?.length === 0 && <State>Projects you create or join will appear here.</State>}
          </div>
        </section>
        <section>
          <div className="section-heading"><h2>Open projects</h2><Link to="/discover">Discover <ArrowRight size={14} aria-hidden="true" /></Link></div>
          <div className="panel">
            {others.isPending && <State>Loading open projects…</State>}
            {others.error && <State error>{others.error.message}</State>}
            {others.data?.slice(0, 5).map(project => <ProjectRow key={project.id} project={project} />)}
            {others.data?.length === 0 && <State>There are no open projects to view yet.</State>}
          </div>
        </section>
      </div>
    </div>}
  </div>
}
