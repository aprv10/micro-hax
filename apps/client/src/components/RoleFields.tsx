import { Plus, Trash2 } from 'lucide-react'
import type { RoleInput } from '../lib/api'
import { skillLevels } from '../lib/skillLevels'

export const emptyRole: RoleInput = { name: '', capacity: 1, skills: [] }

export function RoleFields({ role, index, onChange, onClose, occupied = 0 }: {
  role: RoleInput; index: number; onChange: (changes: Partial<RoleInput>) => void
  onClose?: () => void; occupied?: number
}) {
  return <fieldset className="role-fieldset">
    <legend>{role.name.trim() || 'Role ' + (index + 1)}</legend>
    <div className="input-with-action">
      <label>Role name<input required maxLength={80} placeholder="Frontend developer" value={role.name}
        readOnly={occupied > 0} onChange={event => onChange({ name: event.target.value })} /></label>
      <label className="openings-input">Total places<input required type="number" min={Math.max(1, occupied)} max={11}
        value={role.capacity || ''} onChange={event => onChange({ capacity: Number(event.target.value) })} /></label>
      {onClose && <button className="icon-button" type="button" aria-label={'Remove role ' + (role.name || (index + 1))}
        onClick={onClose}><Trash2 size={17} /></button>}
    </div>
    {occupied > 0 && <p className="muted">You can change the total places. Keep the name and skills while someone has joined or is waiting to reply.</p>}
    {role.skills.map((skill, skillIndex) => <div className={'skill-editor' + (occupied ? ' skill-editor-fixed' : '')} key={skillIndex}>
      <label>Skill<input required maxLength={80} value={skill.name} readOnly={occupied > 0}
        onChange={event => onChange({ skills: role.skills.map(
          (item, current) => current === skillIndex ? { ...item, name: event.target.value } : item) })} /></label>
      <label>Minimum proficiency<select value={skill.minimum} disabled={occupied > 0}
        onChange={event => onChange({ skills: role.skills.map(
          (item, current) => current === skillIndex ? { ...item, minimum: Number(event.target.value) } : item) })}>
        {skillLevels.map(level => <option key={level.value} value={level.value}>{level.label}</option>)}
      </select></label>
      <label>Importance<select value={skill.mandatory ? 'required' : 'preferred'} disabled={occupied > 0}
        onChange={event => onChange({ skills: role.skills.map(
          (item, current) => current === skillIndex ? { ...item, mandatory: event.target.value === 'required' } : item) })}>
        <option value="required">Required</option><option value="preferred">Preferred</option>
      </select></label>
      {!occupied && <button className="icon-button" type="button" aria-label={'Remove requirement ' + (skillIndex + 1)}
        onClick={() => onChange({ skills: role.skills.filter((_, current) => current !== skillIndex) })}><Trash2 size={17} /></button>}
    </div>)}
    {!occupied && <button type="button" className="button secondary fit" disabled={role.skills.length >= 12} onClick={() => onChange({
      skills: [...role.skills, { name: '', minimum: 3, mandatory: true }],
    })}><Plus size={16} /> Add skill requirement</button>}
  </fieldset>
}
