import { useState } from 'react'
import type { FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, CalendarDays, Clock3, Pencil, Plus, UsersRound } from 'lucide-react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Availability } from '../components/Availability'
import { Avatar, ProjectIcon, ProjectRow, State } from '../components/common'
import { RoleFields, emptyRole } from '../components/RoleFields'
import { ProficiencyGuide } from '../components/ProficiencyGuide'
import { SentInvitations } from '../features/team-composer/SentInvitations'
import { TeamComposer } from '../features/team-composer/TeamComposer'
import { api, teamRefresh } from '../lib/api'
import type { ProjectInput, RoleInput } from '../lib/api'
import { skillLevel } from '../lib/skillLevels'

const initial: ProjectInput = {
  title: '', description: '', domain: 'General', team_size: 4, min_overlap: 1,
  required_slots: [], deadline: null, roles: [emptyRole],
}

export function Projects({ token }: { token: string }) {
  const list = useQuery({ queryKey: ['projects', 'mine'], queryFn: () => api.projects(token, true) })
  return <div className="page">
    <header className="page-title"><div><h1>My projects</h1><p>Projects you own or contribute to.</p></div>
      <Link className="button primary top-action" to="/projects/new"><Plus size={17} /> New project</Link></header>
    <section className="panel" aria-label="My projects">
      {list.isPending && <State>Loading your projects…</State>}
      {list.error && <State error>{list.error.message}</State>}
      {list.data?.map(project => <ProjectRow key={project.id} project={project} detail />)}
      {list.data?.length === 0 && <State>Create your first project to get started.</State>}
    </section>
  </div>
}

export function CreateProject({ token }: { token: string }) {
  const [form, setForm] = useState(initial)
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const save = useMutation({
    networkMode: 'always',
    mutationFn: () => api.createProject(token, form),
    onSuccess: project => {
      queryClient.setQueryData(['project', project.id], project)
      void queryClient.invalidateQueries({ queryKey: ['projects'] })
      navigate('/projects/' + project.id, { replace: true })
    },
  })
  const openings = form.roles.reduce((total, role) => total + role.capacity, 0)
  function set<K extends keyof ProjectInput>(key: K, value: ProjectInput[K]) {
    if (!save.isPending) save.reset()
    setForm(previous => ({ ...previous, [key]: value }))
  }
  function setRole(index: number, changes: Partial<RoleInput>) {
    set('roles', form.roles.map((role, current) => current === index ? { ...role, ...changes } : role))
  }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    save.mutate()
  }
  return <div className="page form-page">
    <Link to="/projects" className="back-link"><ArrowLeft size={16} /> My projects</Link>
    <header className="page-title"><div><h1>New project</h1><p>Describe your idea and define the roles you need.</p></div></header>
    <form className="stack" onSubmit={submit}>
      <section className="panel form-section">
        <h2>Project details</h2>
        <label>Project name<input required maxLength={80} value={form.title} placeholder="Campus Carbon Map"
          onChange={event => set('title', event.target.value)} /></label>
        <label>Description<textarea required maxLength={2000} rows={4} value={form.description}
          placeholder="What will your team build, and who will use it?" onChange={event => set('description', event.target.value)} /></label>
        <div className="input-grid">
          <label>Area of interest<input required maxLength={80} value={form.domain}
            onChange={event => set('domain', event.target.value)} /></label>
          <label>Deadline (optional)<input type="date" value={form.deadline ?? ''}
            onChange={event => set('deadline', event.target.value || null)} /></label>
        </div>
      </section>
      <section className="panel form-section">
        <div><h2>Team and open roles</h2><p className="muted">The team size includes you and {openings} {openings === 1 ? 'opening' : 'openings'}.</p></div>
        <label className="fit">Maximum team size<input required type="number" min={Math.max(2, openings + 1)} max={12}
          value={form.team_size || ''} onChange={event => set('team_size', Number(event.target.value))} /></label>
        <ProficiencyGuide />
        {form.roles.map((role, index) => <RoleFields key={index} role={role} index={index}
          onChange={changes => setRole(index, changes)}
          onClose={form.roles.length > 1 ? () => set('roles', form.roles.filter((_, current) => current !== index)) : undefined} />)}
        <button type="button" className="button secondary fit" disabled={form.roles.length >= 11}
          onClick={() => set('roles', [...form.roles, emptyRole])}><Plus size={16} /> Add role</button>
      </section>
      <section className="panel form-section">
        <div><h2>Working schedule</h2><p className="muted">Set the minimum shared time and any blocks everyone must attend.</p></div>
        <label className="fit">Minimum shared hours a week<input required type="number" min={0} max={168} step={2}
          value={form.min_overlap * 2} onChange={event => set('min_overlap', Number(event.target.value) / 2)} /></label>
        <details><summary>Choose required time blocks</summary><Availability slots={form.required_slots} onChange={value => set('required_slots', value)} /></details>
      </section>
      {save.error && <State error>{save.error.message}</State>}
      <div className="form-actions"><Link to="/projects" className="button secondary">Cancel</Link>
        <button className="button primary" disabled={save.isPending}>{save.isPending ? 'Creating…' : 'Create project'}</button></div>
    </form>
  </div>
}

export function ProjectPage({ token, viewer }: { token: string; viewer: string }) {
  const id = useParams().id ?? ''
  const result = useQuery({ queryKey: ['project', id], queryFn: () => api.project(token, id), ...teamRefresh })
  const project = result.data
  const owner = project?.owner_id === viewer
  return <div className="page">
    <Link to="/projects" className="back-link"><ArrowLeft size={16} /> My projects</Link>
    {result.isPending && <State>Loading project…</State>}
    {result.error && <State error>{result.error.message}</State>}
    {project && <>
      <header className="page-title project-title"><ProjectIcon domain={project.domain} /><div>
        <h1>{project.title}</h1><p>{project.domain} · Led by {project.owner_name}</p>
      </div><span className="status-pill"><i /> {project.state}</span></header>
      <div className="workspace-grid">
        <div className="stack">
          <section className="panel form-section"><h2>Overview</h2><p className="project-description">{project.description}</p></section>
          <section className="panel form-section" aria-label="Project roles">
            <div className="panel-heading"><div><h2>Roles</h2>
              <p className="muted">Skills show the minimum proficiency for each role.</p></div>
              {owner && project.state !== 'completed' && <Link className="button secondary" to={'/projects/' + id + '/roles'}>
                <Pencil size={15} /> Edit roles
              </Link>}
            </div>
            {project.roles.length === 0 && <p className="muted">Recruiting is paused. There are no roles.</p>}
            {project.roles.map(role => <div className="role-display" key={role.id}>
              <div><h3>{role.name}</h3><p className="muted">
                {role.capacity - role.filled - role.reserved} of {role.capacity} available
                {role.reserved > 0 ? ' · ' + role.reserved + ' pending' : ''}
              </p></div>
              {!!role.skills.length && <div className="tag-group">{role.skills.map(skill => <span className="tag" key={skill.name}>
                {skill.name} · {skillLevel(skill.minimum)}{skill.mandatory ? '' : ' preferred'}
              </span>)}</div>}
            </div>)}
          </section>
          {owner && (project.state === 'recruiting' || project.state === 'ready') &&
            <TeamComposer key={project.id} token={token} project={project} />}
        </div>
        <aside className="stack">
          <section className="panel form-section"><h2>Team</h2>
            <div className="workspace-stat"><UsersRound size={17} /> {project.member_count} of {project.team_size} members</div>
            <progress max={project.team_size} value={project.member_count} aria-label="Team size" />
            {project.members.map(member => <div className="member-row" key={member.profile_id}>
              <Avatar name={member.name} /><div><strong>{member.name}</strong>
              <span>{member.profile_id === project.owner_id ? 'Project owner' : project.roles.find(role => role.id === member.role_id)?.name || 'Member'}</span></div>
            </div>)}
          </section>
          <section className="panel form-section"><h2>Schedule</h2>
            <div className="workspace-stat"><Clock3 size={17} /> At least {project.min_overlap * 2} shared hours a week</div>
            {!!project.required_slots.length && <div className="workspace-stat"><Clock3 size={17} /> {project.required_slots.length} required time blocks</div>}
            {project.deadline && <div className="workspace-stat"><CalendarDays size={17} /> Due {project.deadline}</div>}
          </section>
          {owner && <SentInvitations key={project.id} projectId={project.id} token={token} />}
        </aside>
      </div>
    </>}
  </div>
}
