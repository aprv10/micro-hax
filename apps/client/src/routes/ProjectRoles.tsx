import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, Plus } from 'lucide-react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { RoleFields, emptyRole } from '../components/RoleFields'
import { ProficiencyGuide } from '../components/ProficiencyGuide'
import { State } from '../components/common'
import { ApiError, api } from '../lib/api'
import type { ProjectDetail, RoleEdit } from '../lib/api'

export function ProjectRoles({ token, viewer }: { token: string; viewer: string }) {
  const id = useParams().id ?? ''
  const project = useQuery({ queryKey: ['project', id], queryFn: () => api.project(token, id), staleTime: 0 })
  if (project.isPending) return <div className="page"><State>Loading project roles…</State></div>
  if (project.error) return <div className="page"><State error>{project.error.message}</State></div>
  if (project.data.owner_id !== viewer || project.data.state === 'completed') {
    return <div className="page"><State error>These project roles cannot be edited.</State>
      <Link to={'/projects/' + id}>Back to project</Link></div>
  }
  return <RolesForm key={id} token={token} project={project.data} reload={() => project.refetch()} />
}

function RolesForm({ token, project, reload }: { token: string; project: ProjectDetail; reload: () => unknown }) {
  const client = useQueryClient()
  const navigate = useNavigate()
  const [roles, setRoles] = useState<RoleEdit[]>(() => project.roles.map(({ id, name, capacity, skills }) => ({ id, name, capacity, skills })))
  const [teamSize, setTeamSize] = useState(project.team_size)
  const [version, setVersion] = useState(project.roles_version)
  const allocated = roles.reduce((count, role) => count + role.capacity, 1)
  const save = useMutation({
    mutationFn: () => api.updateRoles(token, project.id, { version, team_size: teamSize, roles }),
    networkMode: 'always',
    onSuccess: result => {
      client.setQueryData(['project', result.id], result)
      void client.invalidateQueries({ queryKey: ['projects'] })
      navigate('/projects/' + result.id)
    },
  })
  const stale = project.roles_version !== version
  function reset() {
    setRoles(project.roles.map(({ id, name, capacity, skills }) => ({ id, name, capacity, skills })))
    setTeamSize(project.team_size)
    setVersion(project.roles_version)
    save.reset()
  }
  return <div className="page form-page">
    <Link className="back-link" to={'/projects/' + project.id}><ArrowLeft size={16} /> {project.title}</Link>
    <header className="page-title"><div><h1>Edit roles</h1>
      <p>Set what you need from teammates and how many places each role has.</p></div></header>
    <form className="stack" onSubmit={event => { event.preventDefault(); save.mutate() }}>
      <section className="panel form-section">
        <label className="fit">Maximum team size<input required type="number" min={Math.max(2, allocated)} max={12}
          value={teamSize || ''} onChange={event => setTeamSize(Number(event.target.value))} /></label>
        <p className="muted">{allocated} of {teamSize || 0} places assigned to roles, including one for you.
          {allocated > teamSize ? ' Increase the team size or reduce the number of places.' : ''}</p>
        {!roles.length && <p className="muted">With no roles, the project pauses recruiting. Add a role to start recruiting again.</p>}
        <ProficiencyGuide />
        {roles.map((role, index) => {
          const current = project.roles.find(item => item.id === role.id)
          const occupied = current ? current.filled + current.reserved : 0
          return <RoleFields key={role.id ?? 'new-' + index} index={index} role={role} occupied={occupied}
            onChange={changes => setRoles(roles.map((item, position) => position === index ? { ...item, ...changes } : item))}
            onClose={occupied ? undefined : () => setRoles(roles.filter((_, position) => position !== index))} />
        })}
        <button type="button" className="button secondary fit" disabled={roles.length >= 11 || save.isPending}
          onClick={() => setRoles([...roles, emptyRole])}><Plus size={16} /> Add role</button>
      </section>
      {save.error && <State error>{save.error.message}</State>}
      {save.error instanceof ApiError && save.error.status === 409 && !stale &&
        <button type="button" className="button secondary fit" onClick={() => void reload()}>Check for updates</button>}
      {stale && <State error>Roles changed in another window. <button type="button" className="text-button"
        onClick={reset}>Load the saved roles</button></State>}
      <div className="form-actions"><Link className="button secondary" to={'/projects/' + project.id}>Cancel</Link>
        <button className="button primary" disabled={save.isPending || stale}>{save.isPending ? 'Saving…' : 'Save roles'}</button></div>
    </form>
  </div>
}
