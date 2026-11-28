import { useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, CalendarDays, Clock3, FolderPlus, Pencil, Plus, UsersRound } from 'lucide-react'
import { Link, useLocation, useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { Availability } from '../components/Availability'
import { Avatar, Capacity, Empty, Level, ProjectCard, ProjectIcon, Skeletons, State, openPlaces } from '../components/common'
import { RoleFields, emptyRole } from '../components/RoleFields'
import { ProficiencyGuide } from '../components/ProficiencyGuide'
import { SentInvitations } from '../features/team-composer/SentInvitations'
import { TeamComposer } from '../features/team-composer/TeamComposer'
import { ProjectApplication } from '../features/ProjectApplication'
import { TeamKickoff } from '../features/TeamKickoff'
import { ProjectQR } from '../features/ProjectQR'
import { ideaPath } from '../features/IdeaDraft'
import { api, teamRefresh } from '../lib/api'
import type { Draft, ProjectInput, RoleInput } from '../lib/api'
import { skillLevel } from '../lib/skillLevels'
import { clearProjectDraft, readProjectDraft, saveProjectDraft, useOnline } from '../platform/offline'

const initial: ProjectInput = {
  title: '', description: '', domain: 'General', team_size: 4, min_overlap: 1,
  required_slots: [], deadline: null, roles: [emptyRole],
}

export function Projects({ token, viewer }: { token: string; viewer: string }) {
  const list = useQuery({
    queryKey: ['projects', 'mine'], queryFn: () => api.projects(token, true), refetchOnMount: 'always',
  })
  const groups = [
    { title: 'You lead', projects: list.data?.filter(project => project.owner_id === viewer) ?? [] },
    { title: 'You joined', projects: list.data?.filter(project => project.owner_id !== viewer) ?? [] },
  ]
  return <div className="page">
    <header className="page-title"><h1>My projects</h1>
      <Link className="button primary top-action" to="/projects/new"><Plus size={17} aria-hidden="true" /> New project</Link></header>
    {list.isPending && <Skeletons label="Loading your projects…" />}
    {list.error && <State error>{list.error.message} <button className="text-button" onClick={() => list.refetch()}>Retry</button></State>}
    {list.data?.length === 0 && <Empty icon={<FolderPlus size={20} />}>No projects yet. <Link className="text-button" to="/discover">Find an open role</Link></Empty>}
    <div className="project-groups">
      {groups.map(({ title, projects }) => !!projects.length && <section key={title} aria-label={title}>
        <h2>{title}</h2>
        <div className="project-grid stagger">{projects.map(project => <ProjectCard key={project.id} project={project} />)}</div>
      </section>)}
    </div>
  </div>
}

export function CreateProject({ token, account }: { token: string; account: string }) {
  const [params] = useSearchParams()
  const idea = params.get('idea') ?? ''
  const position = Number(params.get('turn'))
  const online = useOnline()
  const fromIdea = !!idea && Number.isSafeInteger(position) && position > 0 && position < Number.MAX_SAFE_INTEGER
  const saved = useQuery({ queryKey: ['idea-edit', idea, position], queryFn: () => api.idea(token, idea, position + 1),
    enabled: online && fromIdea, refetchOnMount: 'always' })
  const draft = !saved.isError && saved.data?.turns.find(turn => turn.position === position)?.draft
  if (!fromIdea) return <ProjectEditor key="blank" token={token} account={account} back="/projects" />
  const back = ideaPath(idea)
  if (draft) return <ProjectEditor key={idea + '/' + position} token={token} account={account} draft={draft} back={back} />
  return <div className="page form-page">
    <Link to={back} className="back-link"><ArrowLeft size={16} aria-hidden="true" /> Back to idea</Link>
    <h1>New project</h1>
    {online && saved.isPending ? <State>Opening your draft…</State> : <State error>
      {!online ? 'Connect to open this draft.' : 'This project draft is no longer available.'}{' '}
      {online && saved.error && <button className="text-button" onClick={() => saved.refetch()}>Retry</button>}
    </State>}
    <Link to="/projects/new" className="button secondary fit">Start a blank project</Link>
  </div>
}

function ProjectEditor({ token, account, draft, back }: { token: string; account: string; draft?: Draft; back: string }) {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [form, setForm] = useState(() => draft?.project ?? initial)
  const online = useOnline()
  const [draftStatus, setDraftStatus] = useState('')
  const usingLocalDraft = useRef(false)
  const save = useMutation({
    networkMode: 'always',
    mutationFn: () => api.createProject(token, form),
    onSuccess: project => {
      queryClient.setQueryData(['project', project.id], project)
      if (usingLocalDraft.current) void clearProjectDraft(account).catch(() => {})
      void queryClient.invalidateQueries({ queryKey: ['projects'] })
      void queryClient.invalidateQueries({ queryKey: ['discover'] })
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
    <Link to={back} className="back-link"><ArrowLeft size={16} aria-hidden="true" /> {draft ? 'Back to idea' : 'My projects'}</Link>
    <header className="page-title"><h1>New project</h1></header>
    {draft?.source === 'template' && <p className="muted draft-notice">Basic draft. Edit any field before creating the project.</p>}
    <form className="stack" onSubmit={submit}>
      <section className="panel form-section">
        <h2>Project details</h2>
        <label>Project name<input name="title" required maxLength={80} value={form.title} placeholder="Campus Carbon Map"
          onChange={event => set('title', event.target.value)} /></label>
        <label>Description<textarea name="description" required maxLength={2000} rows={4} value={form.description}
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
        <h2>Working schedule</h2>
        <label className="fit">Minimum shared hours a week<input required type="number" min={0} max={168} step={2}
          value={form.min_overlap * 2} onChange={event => set('min_overlap', Number(event.target.value) / 2)} /></label>
        <details><summary>Choose required time blocks</summary><Availability slots={form.required_slots} onChange={value => set('required_slots', value)} /></details>
      </section>
      {save.error && <State error>{save.error.message}</State>}
      {draftStatus && <State>{draftStatus}</State>}
      <div className="form-actions draft-actions">
        <button type="button" className="button secondary" onClick={() => {
          void saveProjectDraft(account, form).then(() => {
            usingLocalDraft.current = true
            setDraftStatus('Draft saved on this device.')
          }).catch(() => setDraftStatus('Could not save the draft.'))
        }}>Save local draft</button>
        <button type="button" className="button secondary" onClick={() => {
          void readProjectDraft(account).then(saved => {
            if (saved) {
              usingLocalDraft.current = true
              setForm(saved)
            }
            setDraftStatus(saved ? 'Saved draft restored.' : 'No local draft is saved.')
          }).catch(() => setDraftStatus('Could not restore the draft.'))
        }}>Restore local draft</button>
        <Link to={back} className="button secondary">Cancel</Link>
        <button className="button primary" disabled={save.isPending || !online}>{save.isPending ? 'Creating…' : 'Create project'}</button>
      </div>
    </form>
  </div>
}

export function ProjectPage({ token, viewer }: { token: string; viewer: string }) {
  const id = useParams().id ?? ''
  const result = useQuery({
    queryKey: ['project', id], queryFn: () => api.project(token, id), refetchOnMount: 'always', ...teamRefresh,
  })
  const project = result.data
  const owner = project?.owner_id === viewer
  const member = project?.members.some(item => item.profile_id === viewer)
  const from = useLocation().state?.from as string | undefined
  const back = from ?? (project && !member ? '/discover' : '/projects')
  const backLabel = back.startsWith('/?idea=') ? 'Back to idea' : back === '/' ? 'Home' : back.startsWith('/discover') ? 'Discover' : back.startsWith('/inbox') ? 'Inbox' : 'My projects'
  return <div className="page">
    <Link to={back} className="back-link"><ArrowLeft size={16} /> {backLabel}</Link>
    {result.isPending && <State>Loading project…</State>}
    {result.error && <State error>{result.error.message} <button className="text-button" onClick={() => result.refetch()}>Retry</button></State>}
    {project && <>
      <header className="page-title project-title"><ProjectIcon domain={project.domain} /><div>
        <h1>{project.title}</h1><p>{project.domain} · Led by {project.owner_name}</p>
      </div><span className="status-pill"><i /> {project.state}</span>
        {owner && <Link className="button primary" to={'/projects/' + id + '/recruitment'}>
          <UsersRound size={16} aria-hidden="true" /> Manage recruitment
        </Link>}
      </header>
      <p className="project-description project-intro">{project.description}</p>
      <div className="stat-row" style={{ marginTop: 20 }}>
        <div className="stat"><strong>{project.member_count}/{project.team_size}</strong><span>Members</span></div>
        <div className="stat"><strong>{openPlaces(project.roles)}</strong><span>Open places</span></div>
        <div className="stat"><strong>{project.min_overlap * 2}h</strong><span>Shared a week</span></div>
      </div>
      <div className="workspace-grid">
        <div className="stack">
          {!member && project.state === 'recruiting' && <ProjectApplication key={project.id} token={token} project={project} />}
          {member && project.state === 'ready' && <TeamKickoff token={token} project={project.id} />}
          {owner && (project.state === 'recruiting' || project.state === 'ready') &&
            <TeamComposer key={project.id} token={token} project={project} />}
          <section className="panel form-section" aria-label="Project roles">
            <div className="panel-heading"><h2>Roles</h2>
              {owner && project.state !== 'completed' && <Link className="button secondary" to={'/projects/' + id + '/roles'}>
                <Pencil size={15} /> Edit roles
              </Link>}
            </div>
            {project.roles.length === 0 && <p className="muted">Recruiting is paused. There are no roles.</p>}
            {project.roles.map(role => <div className="role-display" key={role.id}>
              <div className="role-head"><div><h3>{role.name}</h3><p className="muted">
                {role.capacity - role.filled - role.reserved} of {role.capacity} available
                {role.reserved > 0 ? ' · ' + role.reserved + ' pending' : ''}
              </p></div>
              <Capacity filled={role.filled} reserved={role.reserved} total={role.capacity} /></div>
              {!!role.skills.length && <div className="tag-group">{role.skills.map(skill => <span className="tag" key={skill.name}>
                {skill.name} · {skillLevel(skill.minimum)}{skill.mandatory ? '' : ' preferred'} <Level value={skill.minimum} small />
              </span>)}</div>}
            </div>)}
          </section>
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
          {owner && <ProjectQR key={'qr-' + project.id} project={project} token={token} />}
        </aside>
      </div>
    </>}
  </div>
}
