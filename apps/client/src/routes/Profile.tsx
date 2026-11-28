import { useState } from 'react'
import type { FormEvent } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Link2, Plus, Trash2 } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { Availability } from '../components/Availability'
import { Avatar, State } from '../components/common'
import { ProficiencyGuide } from '../components/ProficiencyGuide'
import { api } from '../lib/api'
import type { Profile as ProfileData, ProfileInput, Skill } from '../lib/api'
import { skillLevels } from '../lib/skillLevels'

export function Profile({ person, token }: { person: ProfileData; token: string }) {
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const [form, setForm] = useState<ProfileInput>(() => {
    const { id, onboarded, ...rest } = person
    return { ...rest, skills: rest.skills.map(({ name, proficiency, learning }) => ({ name, proficiency, learning })) }
  })
  const save = useMutation({
    networkMode: 'always',
    mutationFn: () => api.updateProfile(token, form),
    onSuccess: result => {
      queryClient.setQueryData(['profile'], result)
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
    save.mutate()
  }
  return <div className="page form-page">
    <header className="page-title"><div><h1>{person.onboarded ? 'Your profile' : 'Set up your profile'}</h1>
      <p>Tell future teammates what you bring and when you can work together.</p></div></header>
    <form className="stack" onSubmit={submit}>
      <section className="panel form-section">
        <div className="identity-title"><Avatar name={form.name} size="avatar-large" /><div><h2>About you</h2><p className="muted">The basics for your project workspace.</p></div></div>
        <label>Name<input required maxLength={80} value={form.name} onChange={event => set('name', event.target.value)} /></label>
        <label>Bio<textarea maxLength={500} rows={3} value={form.bio} onChange={event => set('bio', event.target.value)} /></label>
        <div className="input-grid">
          <label>Interests<input maxLength={200} placeholder="Design, education, sustainability" value={form.interests}
            onChange={event => set('interests', event.target.value)} /></label>
          <label>Project preferences<input maxLength={300} placeholder="Weekend projects or a longer commitment" value={form.preferences}
            onChange={event => set('preferences', event.target.value)} /></label>
        </div>
        <label className="check-label"><input type="checkbox" checked={form.discoverable}
          onChange={event => set('discoverable', event.target.checked)} /> Show my profile in teammate search when it is available</label>
      </section>
      <section className="panel form-section">
        <div><h2>Skills</h2><p className="muted">List skills you can contribute and skills you want to learn.</p></div>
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
      <section className="panel form-section">
        <div><h2>Portfolio</h2><p className="muted">Optional links to your projects, designs, research or code.</p></div>
        {form.portfolio.map((url, index) => <div className="input-with-action" key={index}>
          <label>Link {index + 1}<input required type="url" value={url} placeholder="https://"
            onChange={event => set('portfolio', form.portfolio.map((item, current) => current === index ? event.target.value : item))} /></label>
          <button type="button" className="icon-button" aria-label={'Remove link ' + (index + 1)}
            onClick={() => set('portfolio', form.portfolio.filter((_, current) => current !== index))}><Trash2 size={17} /></button>
        </div>)}
        <button type="button" className="button secondary fit" disabled={form.portfolio.length >= 6}
          onClick={() => set('portfolio', [...form.portfolio, ''])}><Link2 size={16} /> Add link</button>
      </section>
      <section className="panel form-section"><h2>Weekly availability</h2><Availability slots={form.slots} onChange={value => set('slots', value)} /></section>
      {save.error && <State error>{save.error.message}</State>}
      {save.isSuccess && <State>Profile saved.</State>}
      <div className="form-actions"><button className="button primary" disabled={save.isPending}>{save.isPending ? 'Saving…' : 'Save profile'}</button></div>
    </form>
  </div>
}
