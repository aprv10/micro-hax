import { useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { ArrowUpRight, Link2, Pencil, Plus, Trash2 } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { Availability } from '../components/Availability'
import { Avatar, Level, State } from '../components/common'
import { ProficiencyGuide } from '../components/ProficiencyGuide'
import { DeviceSettings } from '../features/DeviceSettings'
import type { DeviceSession } from '../platform/device'
import { useOnline } from '../platform/offline'
import { api } from '../lib/api'
import type { Profile as ProfileData, ProfileInput, Skill } from '../lib/api'
import { skillLevel, skillLevels } from '../lib/skillLevels'
import { slotLabel, timezone, weekdays, weeklySlots } from '../lib/weeklySlots'

function editableProfile({ id, onboarded, ...profile }: ProfileData): ProfileInput {
  return { ...profile, skills: profile.skills.map(({ name, proficiency, learning }) => ({ name, proficiency, learning })) }
}

function Heatmap({ slots }: { slots: number[] }) {
  const on = new Set(slots.map(id => weeklySlots[id].day + ':' + Math.floor(Number(weeklySlots[id].start.slice(0, 2)) / 2)))
  return <div className="heatmap" aria-hidden="true">
    {weekdays.map((day, row) => <div key={day} style={{ display: 'contents' }}><span>{day}</span>
      {Array.from({ length: 12 }, (_, column) => <i key={column} className={on.has(row + ':' + column) ? 'on' : undefined} />)}</div>)}
  </div>
}

export function Profile({ person, token, session }: { person: ProfileData; token: string; session: DeviceSession }) {
  const queryClient = useQueryClient()
  const online = useOnline()
  const navigate = useNavigate()
  const dialog = useRef<HTMLDialogElement>(null)
  const editButton = useRef<HTMLButtonElement>(null)
  const [form, setForm] = useState(() => editableProfile(person))
  const save = useMutation({
    networkMode: 'always',
    mutationFn: () => api.updateProfile(token, form),
    onSuccess: result => {
      queryClient.setQueryData(['profile'], result)
      dialog.current?.close()
      if (!person.onboarded) navigate('/')
    },
  })
  function set<K extends keyof ProfileInput>(key: K, value: ProfileInput[K]) {
    if (!save.isPending) save.reset()
    setForm(previous => ({ ...previous, [key]: value }))
  }
  function setSkill(index: number, fields: Partial<Skill>) {
    set('skills', form.skills.map((skill, current) => current === index ? { ...skill, ...fields } : skill))
  }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (online && !save.isPending) save.mutate()
  }
  const details = ([['Interests', person.interests], ['Project preferences', person.preferences]] as const)
    .filter(([, value]) => value.trim())
  const slots = person.slots.filter(id => weeklySlots[id]).sort((a, b) => weeklySlots[a].day - weeklySlots[b].day
    || weeklySlots[a].start.localeCompare(weeklySlots[b].start))
  const days = weekdays.filter((_, index) => slots.some(id => weeklySlots[id].day === index))

  return <div className="page profile-page">
    <header className="page-title"><h1>{person.onboarded ? 'Your profile' : 'Set up your profile'}</h1></header>
    <section className="profile-summary panel" aria-label="Saved profile">
      <div className="profile-cover" aria-hidden="true" />
      <div className="profile-summary-head">
        <Avatar name={person.name} size="profile-avatar" />
        <div className="profile-name"><h2>{person.name}</h2>
          <p className="muted">{person.discoverable ? 'Visible in teammate search' : 'Hidden from teammate search'}</p>
        </div>
        <button className="icon-button profile-edit-button" type="button" ref={editButton}
          aria-label="Edit profile" title="Edit profile" aria-haspopup="dialog" onClick={() => {
            setForm(editableProfile(person))
            save.reset()
            dialog.current?.showModal()
          }}><Pencil size={18} aria-hidden="true" /></button>
      </div>
      <div className="profile-body">
      {person.bio.trim() && <p className="profile-bio">{person.bio}</p>}
      <dl className="profile-details">
        {details.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
        {!!person.skills.length && <div><dt>Skills</dt><dd><ul className="profile-skill-list">
          {person.skills.map(skill => <li key={skill.name + ':' + skill.learning}>
            <div><strong>{skill.name}</strong><span>{skillLevel(skill.proficiency)}{skill.learning ? ' · Learning' : ''}</span></div>
            <Level value={skill.proficiency} small />
          </li>)}
        </ul></dd></div>}
        {!!person.portfolio.length && <div><dt>Portfolio</dt><dd><ul className="profile-links">
          {person.portfolio.map((url, index) => <li key={index}><a href={url} target="_blank" rel="noopener noreferrer">
            <span>{url.replace(/^https?:\/\//i, '')}</span><ArrowUpRight size={15} aria-hidden="true" />
          </a></li>)}
        </ul></dd></div>}
        {!!slots.length && <div><dt>Availability</dt><dd><Heatmap slots={slots} /><details className="profile-times">
          <summary>{slots.length * 2} hours a week · {days.join(', ')}</summary>
          <ul>{slots.map(slot => <li key={slot}>{slotLabel(slot)}</li>)}</ul><small>{timezone}</small>
        </details></dd></div>}
      </dl>
      </div>
    </section>
    {save.isSuccess && <State>Profile saved.</State>}
    <DeviceSettings session={session} person={person} onProfile={profile => queryClient.setQueryData(['profile'], profile)} />
    <dialog className="profile-dialog" ref={dialog} aria-labelledby="edit-profile-title" onClose={() => editButton.current?.focus()}
      onCancel={event => { if (save.isPending) event.preventDefault() }}>
      <form className="profile-form" onSubmit={submit}>
        <header className="profile-dialog-header"><h2 id="edit-profile-title">Edit profile</h2></header>
        <div className="profile-edit-body" inert={save.isPending}>
            <section className="form-section">
              <h3>About you</h3>
              <label>Name<input name="name" autoComplete="name" required maxLength={80} value={form.name} onChange={event => set('name', event.target.value)} /></label>
              <label>Bio<textarea name="bio" maxLength={500} rows={3} value={form.bio} onChange={event => set('bio', event.target.value)} /></label>
              <div className="input-grid">
                <label>Interests<input name="interests" maxLength={200} placeholder="For example, design or education…" value={form.interests}
                  onChange={event => set('interests', event.target.value)} /></label>
                <label>Project preferences<input name="preferences" maxLength={300} placeholder="For example, weekend projects…" value={form.preferences}
                  onChange={event => set('preferences', event.target.value)} /></label>
              </div>
              <label className="check-label"><input type="checkbox" checked={form.discoverable}
                onChange={event => set('discoverable', event.target.checked)} /> Let students find my profile in teammate search</label>
            </section>
            <section className="form-section">
              <h3>Skills</h3>
              <ProficiencyGuide />
              {form.skills.map((skill, index) => <div className="skill-editor" key={index}>
                <label>Skill<input required maxLength={80} value={skill.name} onChange={event => setSkill(index, { name: event.target.value })} /></label>
                <label>Proficiency<select value={skill.proficiency} onChange={event => setSkill(index, { proficiency: Number(event.target.value) })}>
                  {skillLevels.map(level => <option key={level.value} value={level.value}>{level.label}</option>)}
                </select></label>
                <label>Goal<select value={skill.learning ? 'learn' : 'contribute'} onChange={event => setSkill(index, { learning: event.target.value === 'learn' })}>
                  <option value="contribute">Contribute</option><option value="learn">Learn</option>
                </select></label>
                <button type="button" className="icon-button" aria-label={'Remove skill ' + (index + 1)}
                  onClick={() => set('skills', form.skills.filter((_, current) => current !== index))}><Trash2 size={17} /></button>
              </div>)}
              <button type="button" className="button secondary fit" disabled={form.skills.length >= 24}
                onClick={() => set('skills', [...form.skills, { name: '', proficiency: 3, learning: false }])}><Plus size={16} /> Add skill</button>
            </section>
            <section className="form-section">
              <h3>Portfolio links</h3>
              {form.portfolio.map((url, index) => <div className="input-with-action" key={index}>
                <label>Link {index + 1}<input required type="url" value={url} placeholder="https://"
                  onChange={event => set('portfolio', form.portfolio.map((item, current) => current === index ? event.target.value : item))} /></label>
                <button type="button" className="icon-button" aria-label={'Remove link ' + (index + 1)}
                  onClick={() => set('portfolio', form.portfolio.filter((_, current) => current !== index))}><Trash2 size={17} /></button>
              </div>)}
              <button type="button" className="button secondary fit" disabled={form.portfolio.length >= 6}
                onClick={() => set('portfolio', [...form.portfolio, ''])}><Link2 size={16} /> Add link</button>
            </section>
            <section className="form-section"><h3>Weekly availability</h3><Availability slots={form.slots} onChange={value => set('slots', value)} /></section>
            {save.error && <State error>{save.error.message}</State>}
        </div>
        <footer className="profile-dialog-footer">
          {!online && <span className="muted" role="status">Connect to save changes.</span>}
          <div className="form-actions">
            <button className="button secondary" type="button" disabled={save.isPending} onClick={() => dialog.current?.close()}>Cancel</button>
            <button className="button primary" disabled={save.isPending || !online}>{save.isPending ? 'Saving…' : 'Save profile'}</button>
          </div>
        </footer>
      </form>
    </dialog>
  </div>
}
