import { ArrowRight, Box, Code2, Globe2, Leaf, NotebookPen } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import type { Project } from '../lib/api'

export function Brand() {
  return <div className="brand"><div className="brand-icon" aria-hidden="true"><Box size={20} strokeWidth={2.2} /></div><span>Formation</span></div>
}

export function Avatar({ name, size = '' }: { name: string; size?: string }) {
  const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map(part => part[0].toUpperCase()).join('')
  return <span aria-hidden="true" className={'avatar ' + size}>{initials || 'F'}</span>
}

export function State({ children, error = false }: { children: ReactNode; error?: boolean }) {
  return <div className={'state' + (error ? ' state-error' : '')} role={error ? 'alert' : 'status'}>{children}</div>
}

export function ProjectIcon({ domain }: { domain: string }) {
  if (domain === 'Sustainability') return <span className="project-icon green"><Leaf size={19} /></span>
  if (domain === 'Education') return <span className="project-icon gold"><NotebookPen size={19} /></span>
  if (domain === 'AI & Data') return <span className="project-icon purple"><Code2 size={19} /></span>
  return <span className="project-icon"><Globe2 size={19} /></span>
}

export function ProjectRow({ project, detail = false }: { project: Project; detail?: boolean }) {
  const openings = project.roles.reduce((sum, role) => sum + role.capacity - role.filled - role.reserved, 0)
  return <Link to={'/projects/' + project.id} className="project-row">
    <ProjectIcon domain={project.domain} />
    <div className="project-row-copy">
      <strong>{project.title}</strong>
      <span>{detail ? project.description : project.domain + ' · ' + project.owner_name}</span>
    </div>
    <span className="project-row-meta">{project.state === 'ready' ? 'Team ready' : project.state === 'completed' ? 'Completed'
      : `${openings} ${openings === 1 ? 'open place' : 'open places'}`}</span>
    <ArrowRight aria-hidden="true" size={16} />
  </Link>
}
