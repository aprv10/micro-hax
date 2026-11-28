import { useEffect, useRef, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, ArrowRight, Check, LogOut, Moon, Sun } from 'lucide-react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom'
import { Availability } from '../components/Availability'
import { Brand, State } from '../components/common'
import { ProfileSkills } from '../components/ProfileSkills'
import { api, ApiError } from '../lib/api'
import type { Profile, ProfileInput } from '../lib/api'
import { native } from '../lib/auth'
import { skillLevel } from '../lib/skillLevels'
import { slotLabel } from '../lib/weeklySlots'

const draftPrefix = 'formation.onboarding.'
export const onboardingStart = '/onboarding/about'
const steps = [
  { slug: 'about', title: 'About you', question: 'What should we call you?', hint: 'This is the name your teammates will see.' },
  { slug: 'skills', title: 'Skills', question: 'What do you want to work on?', hint: 'Add skills you can offer or want to learn. You can skip this step.' },
  { slug: 'availability', title: 'Availability', question: 'When can you work together?', hint: 'Choose a few times each week to find teammates who are free at the same time.' },
  { slug: 'review', title: 'Review', question: 'Review your profile', hint: 'Check your details and choose whether other students can find you.' },
] as const

export function clearOnboardingDrafts() {
  if (native) return
  try {
    const keys = Array.from({ length: sessionStorage.length }, (_, index) => sessionStorage.key(index))
    keys.filter(key => key?.startsWith(draftPrefix)).forEach(key => { if (key) sessionStorage.removeItem(key) })
  } catch {
    // Setup still works if the browser blocks storage.
  }
}

function readDraft(person: Profile): ProfileInput {
  const { id, onboarded, ...saved } = person
  const defaults = { ...saved, name: ['New student', 'New member'].includes(saved.name) ? '' : saved.name, discoverable: false }
  if (native) return defaults
  try {
    const stored = sessionStorage.getItem(draftPrefix + id)
    return stored ? JSON.parse(stored) as ProfileInput : defaults
  } catch {
    return defaults
  }
}

export function Onboarding({ person, token, dark, toggleTheme, logout, afterSetup }: {
  person: Profile; token: string; dark: boolean; toggleTheme: () => void; logout: () => Promise<void>; afterSetup: string
}) {
  const navigate = useNavigate()
  const route = useLocation()
  const query = useQueryClient()
  const [form, setForm] = useState(() => readDraft(person))
  const [showExtras, setShowExtras] = useState(Boolean(form.bio || form.interests))
  const [signoutError, setSignoutError] = useState('')
  const [validation, setValidation] = useState('')
  const heading = useRef<HTMLHeadingElement>(null)
  const step = steps.findIndex(current => '/onboarding/' + current.slug === route.pathname)
  const info = steps[step]
  const save = useMutation({
    mutationFn: () => api.updateProfile(token, form),
    networkMode: 'always',
    onSuccess: updated => {
      clearOnboardingDrafts()
      query.setQueryData(['profile'], updated)
    },
  })
  useEffect(() => {
    heading.current?.focus({ preventScroll: true })
    window.scrollTo(0, 0)
  }, [step])
  useEffect(() => {
    if (native) return
    try {
      sessionStorage.setItem(draftPrefix + person.id, JSON.stringify(form))
    } catch {
      // The draft remains in memory.
    }
  }, [form, person.id])

  function set<K extends keyof ProfileInput>(key: K, value: ProfileInput[K]) {
    setValidation('')
    save.reset()
    setForm(previous => ({ ...previous, [key]: value }))
  }

  function go(position: number) {
    setValidation('')
    save.reset()
    navigate('/onboarding/' + steps[position].slug, { state: route.state })
  }

  if (!info || (step > 0 && !form.name.trim())) return <Navigate to={onboardingStart} state={route.state} replace />

  return <main className="sign-in onboarding">
    <header className="signin-header"><Brand /><div className="header-actions">
      <button className="icon-button" aria-label="Toggle theme" onClick={toggleTheme}>{dark ? <Sun size={18} /> : <Moon size={18} />}</button>
      <button className="icon-button" aria-label="Sign out" onClick={() => {
        setSignoutError('')
        void logout().catch(error => setSignoutError(error.message))
      }}><LogOut size={17} /></button>
    </div></header>
    <div className="onboarding-body">
      <div className="onboarding-flow">
        <Link className="back-link onboarding-back" to={afterSetup}>
          <ArrowLeft size={16} aria-hidden="true" /> {afterSetup === '/' ? 'Back to workspace' : 'Back to invite'}
        </Link>
        <nav aria-label="Profile setup progress">
          <ol className="onboarding-steps">
            {steps.map((item, index) => <li key={item.slug} aria-current={index === step ? 'step' : undefined}>
              <span aria-hidden="true">{index < step ? <Check size={13} /> : index + 1}</span>{item.title}
            </li>)}
          </ol>
        </nav>
        <form className="panel form-section onboarding-card" onSubmit={event => {
          event.preventDefault()
          if (step === 1 && new Set(form.skills.map(skill => skill.name.trim().replace(/\s+/g, ' ').toLowerCase() + ':' + skill.learning)).size < form.skills.length) {
            setValidation('Add each skill once under the same goal.')
            return
          }
          if (step < steps.length - 1) go(step + 1)
          else save.mutate()
        }}>
          <header className="onboarding-heading">
            <h1 ref={heading} tabIndex={-1}>{info.question}</h1><p className="muted">{info.hint}</p>
          </header>
          {step === 0 && <>
            <label>Name<input name="name" autoComplete="name" required maxLength={80} pattern={".*\\S.*"}
              value={form.name} onChange={event => set('name', event.target.value)} /></label>
            <details className="onboarding-extra" open={showExtras} onToggle={event => setShowExtras(event.currentTarget.open)}>
              <summary>Add a bio or interests <span>Optional</span></summary>
              <div>
                <label>Bio<textarea name="bio" rows={3} maxLength={500}
                  value={form.bio} onChange={event => set('bio', event.target.value)} /></label>
                <label>Interests<input name="interests" maxLength={200} placeholder="For example, design or education…"
                  value={form.interests} onChange={event => set('interests', event.target.value)} /></label>
              </div>
            </details>
          </>}
          {step === 1 && <ProfileSkills skills={form.skills} onChange={skills => set('skills', skills)} />}
          {step === 2 && <Availability slots={form.slots} onChange={slots => set('slots', slots)} />}
          {step === 3 && <>
            <dl className="onboarding-review">
              <div><dt>About you</dt><dd>{form.name}{form.bio && <span>{form.bio}</span>}{form.interests && <span>{form.interests}</span>}</dd>
                <button type="button" className="text-button" aria-label="Edit about you" onClick={() => go(0)}>Edit</button></div>
              <div><dt>Skills</dt><dd>{form.skills.length ? form.skills.map(skill => skill.name + ' · ' + skillLevel(skill.proficiency) +
                (skill.learning ? ' (learning)' : '')).join(', ') : 'No skills added'}</dd>
                <button type="button" className="text-button" aria-label="Edit skills" onClick={() => go(1)}>Edit</button></div>
              <div><dt>Availability</dt><dd>{form.slots.length ? form.slots.length * 2 + ' hours a week' : 'No schedule added'}
                {form.slots.length > 0 && <details className="onboarding-times"><summary>See selected times</summary>
                  <ul>{[...form.slots].sort((a, b) => a - b).map(slot => <li key={slot}>{slotLabel(slot)}</li>)}</ul>
                </details>}</dd>
                <button type="button" className="text-button" aria-label="Edit availability" onClick={() => go(2)}>Edit</button></div>
            </dl>
            <label className="check-label"><input type="checkbox" checked={form.discoverable} disabled={save.isPending}
              onChange={event => set('discoverable', event.target.checked)} /> Let other students find me when they search for teammates</label>
          </>}
          {validation && <State error>{validation}</State>}
          {signoutError && <State error>{signoutError}</State>}
          {save.error && <State error>{save.error.message}
            {save.error instanceof ApiError && save.error.status === 422 && <button type="button" className="text-button" onClick={() => go(1)}>Review skills</button>}
          </State>}
          <div className="onboarding-actions">
            {step > 0 && <button className="button secondary" type="button" disabled={save.isPending} onClick={() => go(step - 1)}><ArrowLeft size={16} /> Back</button>}
            <button className="button primary" disabled={save.isPending}>{step === 3
              ? save.isPending ? 'Saving…' : 'Finish setup'
              : <>Continue <ArrowRight size={16} /></>}</button>
          </div>
        </form>
      </div>
    </div>
  </main>
}
