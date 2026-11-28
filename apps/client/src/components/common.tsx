import { ArrowRight, Box, Code2, Globe2, Leaf, NotebookPen } from 'lucide-react'
import type { CSSProperties, ReactNode } from 'react'
import { Link } from 'react-router-dom'
import type { Project, ProjectRole } from '../lib/api'

export function Brand() {
  return <div className="brand"><div className="brand-icon" aria-hidden="true"><Box size={16} strokeWidth={2.4} /></div><span>Formation</span></div>
}

const gradients = [['#ff6363', '#b02a7a'], ['#55b3ff', '#5b4bd6'], ['#5fc992', '#1b7a8c'], ['#ffbc33', '#e5484d'], ['#a78bfa', '#4f46e5'], ['#f472b6', '#be3a6b']]

function hue(name: string) {
  let total = 0
  for (const character of name) total = (total * 31 + character.charCodeAt(0)) >>> 0
  return gradients[total % gradients.length]
}

export function Avatar({ name, size = '' }: { name: string; size?: string }) {
  const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map(part => part[0].toUpperCase()).join('')
  const [a, b] = hue(name)
  return <span aria-hidden="true" className={'avatar ' + size} style={{ '--a': a, '--b': b } as CSSProperties}>{initials || 'F'}</span>
}

export function State({ children, error = false }: { children: ReactNode; error?: boolean }) {
  return <div className={'state' + (error ? ' state-error' : '')} role={error ? 'alert' : 'status'}>{children}</div>
}

/** A designed empty state. Keeps the status role so it is announced like State. */
export function Empty({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return <div className="state state-empty panel" role="status"><span className="icon-well" aria-hidden="true">{icon}</span>{children}</div>
}

export function Skeletons({ count = 3, label }: { count?: number; label: string }) {
  return <div className="discovery-results" role="status" aria-label={label}>
    {Array.from({ length: count }, (_, index) => <div className="panel skeleton-card" key={index} aria-hidden="true">
      <span className="skeleton" style={{ width: '55%', height: 16 }} />
      <span className="skeleton" style={{ width: '90%', height: 12 }} />
      <span className="skeleton" style={{ width: '70%', height: 12 }} />
    </div>)}
  </div>
}

/** Five-segment level meter. Decorative: the label next to it carries the meaning. */
export function Level({ value, small = false }: { value: number; small?: boolean }) {
  return <span className={'level' + (small ? ' sm' : '')} aria-hidden="true">
    {[1, 2, 3, 4, 5].map(step => <i key={step} className={step <= value ? 'on' : undefined} />)}
  </span>
}

/** Segmented capacity bar for project roles. */
export function Capacity({ filled, reserved, total }: { filled: number; reserved: number; total: number }) {
  const share = (count: number) => (total ? Math.min(100, (count / total) * 100) : 0) + '%'
  return <div className="fillbar" aria-hidden="true">
    <span className="filled" style={{ width: share(filled) }} /><span className="reserved" style={{ width: share(reserved) }} />
  </div>
}

export function ProjectIcon({ domain }: { domain: string }) {
  if (domain === 'Sustainability') return <span className="project-icon green"><Leaf size={19} /></span>
  if (domain === 'Education') return <span className="project-icon gold"><NotebookPen size={19} /></span>
  if (domain === 'AI & Data') return <span className="project-icon purple"><Code2 size={19} /></span>
  return <span className="project-icon"><Globe2 size={19} /></span>
}

export function openPlaces(roles: ProjectRole[]) {
  return roles.reduce((sum, role) => sum + role.capacity - role.filled - role.reserved, 0)
}

function projectStatus(project: Project) {
  const openings = openPlaces(project.roles)
  return project.state === 'ready' ? 'Team ready' : project.state === 'completed' ? 'Completed'
    : `${openings} ${openings === 1 ? 'open place' : 'open places'}`
}

export function ProjectRow({ project, detail = false }: { project: Project; detail?: boolean }) {
  return <Link to={'/projects/' + project.id} className="project-row">
    <ProjectIcon domain={project.domain} />
    <div className="project-row-copy">
      <strong>{project.title}</strong>
      <span>{detail ? project.description : project.domain + ' · ' + project.owner_name}</span>
    </div>
    <span className="project-row-meta">{projectStatus(project)}</span>
    <ArrowRight aria-hidden="true" size={16} />
  </Link>
}

/** Richer card used on the My projects page. */
export function ProjectCard({ project }: { project: Project }) {
  const total = project.roles.reduce((sum, role) => sum + role.capacity, 0)
  const filled = project.roles.reduce((sum, role) => sum + role.filled, 0)
  const reserved = project.roles.reduce((sum, role) => sum + role.reserved, 0)
  return <Link to={'/projects/' + project.id} className="panel project-card">
    <div className="project-card-head"><ProjectIcon domain={project.domain} />
      <div><h3>{project.title}</h3><p className="muted">{project.domain} · {project.owner_name}</p></div>
      <ArrowRight aria-hidden="true" size={16} />
    </div>
    <p className="project-card-desc">{project.description}</p>
    {total > 0 && <div className="project-card-meter"><Capacity filled={filled} reserved={reserved} total={total} />
      <div><span>{filled} of {total} roles filled</span></div></div>}
    <div className="project-card-foot"><span className="project-row-meta">{projectStatus(project)}</span>
      {project.deadline && <span className="tag">Due {project.deadline}</span>}</div>
  </Link>
}
