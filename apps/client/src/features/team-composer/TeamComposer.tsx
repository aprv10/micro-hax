import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { ArrowRight, LockKeyhole, RefreshCw, UsersRound } from 'lucide-react'
import { Avatar, State } from '../../components/common'
import { api } from '../../lib/api'
import type { Assignment, AssignmentKey, InviteDraft, Match, MatchInput, ProjectDetail, Proposal, TeamOption } from '../../lib/api'
import { skillLevel } from '../../lib/skillLevels'
import { slotLabel, timezone } from '../../lib/weeklySlots'

function defaultMessage(project: ProjectDetail, assignment: Assignment) {
  const skill = assignment.required[0]?.name
  const reason = skill ? ' Your ' + skill + ' skills could help us with this role.' : ''
  return 'Hi ' + assignment.name.split(' ')[0] + ', would you like to join ' + project.title + ' as ' + assignment.role + '?' + reason
}

function ResultSummary({ result, minimum }: { result: TeamOption; minimum: number }) {
  const filled = result.assignments.length
  const total = filled + result.unfilled.reduce((count, role) => count + role.count, 0)
  const resultText = filled + ' of ' + total + ' available places covered'
  return <div className="match-summary">
    <strong>{result.reason ? 'No suggestion available' : resultText}</strong>
    {result.reason && <p>{result.reason}</p>}
    {result.status === 'feasible' && <p>The search found a team within its time limit.</p>}
    {result.assignments.length > 0 && <p>{result.shared_slots.length * 2} shared hours a week · {minimum * 2} hours required</p>}
    {result.unfilled.length > 0 && <p>Still open · {result.unfilled.map(role => role.role + ' (' + role.count + ')').join(', ')}</p>}
    {!result.reason && result.assignments.length === 0 && result.unfilled.length > 0 &&
      <p>No available candidate met the requirements. Check the role skills and working schedule.</p>}
    {result.assignments.length > 0 && result.shared_slots.length > 0 && <details>
      <summary>See shared times ({timezone})</summary>
      <div className="tag-group">{result.shared_slots.map(slot => <span className="tag" key={slot}>{slotLabel(slot)}</span>)}</div>
    </details>}
  </div>
}

function optionChange(first: TeamOption, current: TeamOption) {
  const changes = current.assignments.filter(item => !first.assignments.some(original =>
    item.profile_id === original.profile_id && item.role_id === original.role_id))
  return changes.map(item => item.name + ' for ' + item.role).join(', ')
}

export function TeamComposer({ project, token }: { project: ProjectDetail; token: string }) {
  const query = useQueryClient()
  const [hours, setHours] = useState(String(project.min_overlap * 2))
  const [locks, setLocks] = useState<AssignmentKey[]>([])
  const [excluded, setExcluded] = useState<string[]>([])
  const [result, setResult] = useState<Match | null>(null)
  const [selected, setSelected] = useState(0)
  const [drafts, setDrafts] = useState<InviteDraft[] | null>(null)
  const [review, setReview] = useState<Proposal | null>(null)
  const [sent, setSent] = useState(0)
  const [searchError, setSearchError] = useState('')

  const match = useMutation({
    networkMode: 'always',
    mutationFn: (input: MatchInput) => api.optimize(token, project.id, input),
    onSuccess: response => { setResult(response); setSelected(0) },
  })
  const prepare = useMutation({
    networkMode: 'always',
    mutationFn: (invitations: InviteDraft[]) => api.prepareInvitations(token, project.id, invitations),
    onSuccess: setReview,
  })
  const approve = useMutation({
    networkMode: 'always',
    mutationFn: (id: string) => api.approveInvitations(token, id),
    onSuccess: invitations => {
      setSent(invitations.length)
      setReview(null)
      setDrafts(null)
      setResult(null)
      setLocks([])
      setExcluded([])
      void query.invalidateQueries({ queryKey: ['project', project.id] })
      void query.invalidateQueries({ queryKey: ['project-invitations', project.id] })
      void query.invalidateQueries({ queryKey: ['project-recruitment', project.id] })
      void query.invalidateQueries({ queryKey: ['projects'] })
    },
  })

  const available = project.roles.reduce((sum, role) => sum + role.capacity - role.filled - role.reserved, 0)
  const option = result?.options[selected]
  const error = match.error ?? prepare.error ?? approve.error
  const busy = match.isPending || prepare.isPending || approve.isPending

  function run(nextLocks = locks, nextExcluded = excluded, minimum = Number(hours) / 2) {
    if (!Number.isInteger(minimum) || minimum < project.min_overlap || minimum > 84) {
      setSearchError('Use a whole number in steps of two, from ' + project.min_overlap * 2 + ' to 168 hours.')
      return
    }
    setSearchError('')
    setSent(0)
    setResult(null)
    setDrafts(null)
    setReview(null)
    prepare.reset()
    approve.reset()
    match.mutate({ minimum_shared_blocks: minimum, locked: nextLocks, excluded: nextExcluded })
  }

  function replace(assignment: Assignment) {
    const next = [...excluded, assignment.profile_id]
    setExcluded(next)
    run(locks, next, result?.minimum_shared_blocks)
  }

  function draft() {
    if (!option) return
    setDrafts(option.assignments.map(assignment => ({
      profile_id: assignment.profile_id,
      role_id: assignment.role_id,
      message: defaultMessage(project, assignment),
    })))
  }

  return <section className="panel form-section composer" aria-label="Team matching">
    <div className="composer-heading"><span className="summary-icon"><UsersRound size={19} /></span><div>
      <h2>Find teammates</h2>
      <p className="muted">See who meets your role requirements and shares working time with your team.</p>
    </div></div>
    {sent > 0 && <State>{sent} {sent === 1 ? 'invitation sent' : 'invitations sent'}.</State>}
    {available <= 0 && <p className="muted">Every role is filled or has a pending invitation.</p>}
    {available > 0 && !drafts && <form className="composer-controls" noValidate onSubmit={event => {
      event.preventDefault()
      run(locks, excluded, hours.trim() ? Number(hours) / 2 : NaN)
    }}>
      <button className="button primary" disabled={busy}>
        {match.isPending ? 'Finding teammates…' : result ? <><RefreshCw size={16} /> Update suggestions</> : 'Suggest a team'}
      </button>
      <details className="match-settings">
        <summary>Change search hours</summary>
        <label>Minimum shared hours a week
          <input type="number" required min={project.min_overlap * 2} max={168} step={2} value={hours}
            onChange={event => { setHours(event.target.value); setSearchError('') }} disabled={busy} />
        </label>
        <p className="muted">Your project requires at least {project.min_overlap * 2} hours.</p>
      </details>
    </form>}
    {searchError && <State error>{searchError}</State>}
    {!!(locks.length || excluded.length) && !drafts && <div className="composer-controls">
      <span className="muted">{locks.length} kept for the next search · {excluded.length} removed from this search</span>
      <button className="text-button" disabled={busy} type="button" onClick={() => {
        setLocks([]); setExcluded([]); run([], [], result?.minimum_shared_blocks)
      }}>Clear choices and search</button>
    </div>}
    {result && option && !drafts && <>
      {result.options.length > 1 && <div className="composition-options" role="group" aria-label="Compare team suggestions">
        {result.options.map((item, index) => <button key={index} type="button" className="composition-option"
          aria-pressed={selected === index} onClick={() => setSelected(index)}>
          <strong>{index === 0 ? 'Suggested team' : optionChange(result.options[0], item)}</strong>
          <span>{item.shared_slots.length * 2} hours together each week</span>
        </button>)}
      </div>}
      <ResultSummary result={option} minimum={result.minimum_shared_blocks} />
      {result.reserved_count > 0 && <p className="muted">The shared schedule includes confirmed members and pending invitees.</p>}
      {option.assignments.map(assignment => {
        const existingLock = locks.find(lock => lock.profile_id === assignment.profile_id)
        const locked = existingLock?.role_id === assignment.role_id
        return <div className="match-row candidate-match" key={assignment.profile_id}>
          <div className="member-row"><Avatar name={assignment.name} /><div><strong>{assignment.name}</strong><span>{assignment.role}</span></div></div>
          <div className="tag-group">
            {assignment.required.map(skill => <span className="tag" key={skill.name}
              title={skillLevel(skill.minimum) + ' or higher required'}>{skill.name} · {skillLevel(skill.proficiency)}</span>)}
            {assignment.preferred.map(skill => <span className="tag" key={skill}>Meets preferred skill · {skill}</span>)}
            {assignment.shared_interest && <span className="tag">Interested in {project.domain}</span>}
          </div>
          <div className="team-options">
            <button className="button secondary" type="button" aria-label={'Keep ' + assignment.name + ' for the next search'} aria-pressed={locked}
              disabled={locks.length >= 11 && !existingLock}
              onClick={() => setLocks(locked ? locks.filter(lock => lock.profile_id !== assignment.profile_id)
                : [...locks.filter(lock => lock.profile_id !== assignment.profile_id),
                  { profile_id: assignment.profile_id, role_id: assignment.role_id }])}>
              <LockKeyhole size={14} /> {locked ? 'Kept' : 'Keep'}
            </button>
            <button className="button secondary" type="button" aria-label={'Replace ' + assignment.name}
              disabled={busy || !!existingLock || excluded.length >= 25} onClick={() => replace(assignment)}>Try someone else</button>
          </div>
        </div>
      })}
      {option.assignments.length > 0 && <button className="button primary fit" type="button" onClick={draft}>
        Draft invitations <ArrowRight size={16} />
      </button>}
    </>}
    {drafts && !review && <form className="stack team-draft" onSubmit={event => { event.preventDefault(); prepare.mutate(drafts) }}>
      <div><h3>Edit invitations</h3><p className="muted">Choose who to invite and edit their messages.</p></div>
      {option?.assignments.map(assignment => {
        const entry = drafts.find(item => item.profile_id === assignment.profile_id)
        return <div className="match-row" key={assignment.profile_id}>
          <label className="check-label">
            <input type="checkbox" disabled={busy} checked={!!entry} onChange={() =>
              setDrafts(entry ? drafts.filter(item => item.profile_id !== assignment.profile_id)
                : [...drafts, { profile_id: assignment.profile_id, role_id: assignment.role_id, message: defaultMessage(project, assignment) }])} />
            Invite {assignment.name} as {assignment.role}
          </label>
          {entry && <label>Message for {assignment.name}<textarea rows={3} required maxLength={1200} disabled={busy}
            value={entry.message} onChange={event => setDrafts(drafts.map(item =>
              item.profile_id === entry.profile_id ? { ...item, message: event.target.value } : item))} /></label>}
        </div>
      })}
      <div className="team-options">
        <button className="button secondary" disabled={busy} type="button" onClick={() => { setDrafts(null); prepare.reset() }}>Back to matches</button>
        <button className="button primary" disabled={busy || !drafts.length}>Review invitations</button>
      </div>
    </form>}
    {review && <section className="team-draft stack" aria-label="Invitation review">
      <div><h3>Approve invitations</h3><p className="muted">These are the exact messages each student will receive in their inbox.</p></div>
      {review.invitations.map(entry => <div key={entry.profile_id} className="match-row">
        <strong>{entry.name} · {entry.role}</strong><p className="invite-message">{entry.message}</p>
      </div>)}
      <div className="team-options">
        <button className="button secondary" type="button" disabled={busy} onClick={() => { setReview(null); approve.reset() }}>Edit messages</button>
        <button className="button primary" type="button" disabled={busy} onClick={() => approve.mutate(review.id)}>
          {approve.isPending ? 'Sending…' : 'Approve and send'}
        </button>
      </div>
    </section>}
    {error && <State error>{error.message}</State>}
  </section>
}
