import { Plus, Trash2 } from 'lucide-react'
import type { Skill } from '../lib/api'
import { skillLevels } from '../lib/skillLevels'
import { ProficiencyGuide } from './ProficiencyGuide'

export function ProfileSkills({ skills, onChange }: { skills: Skill[]; onChange: (skills: Skill[]) => void }) {
  function patch(index: number, fields: Partial<Skill>) {
    onChange(skills.map((skill, current) => current === index ? { ...skill, ...fields } : skill))
  }
  return <div className="profile-skill-groups">
    <ProficiencyGuide />
    <div className="profile-skill-group">
      {skills.map((skill, index) => !skill.learning && <div className="profile-skill-row" key={index}>
        <label>Skill name<input required maxLength={80} pattern={".*\\S.*"} placeholder="For example, React…"
          value={skill.name} onChange={event => patch(index, { name: event.target.value })} /></label>
        <label>Proficiency<select
          value={skill.proficiency} onChange={event => patch(index, { proficiency: Number(event.target.value) })}>
          {skillLevels.map(level => <option key={level.value} value={level.value}>{level.label}</option>)}
        </select></label>
        <button type="button" className="icon-button" aria-label={'Remove ' + (skill.name || 'skill ' + (index + 1))}
          onClick={() => onChange(skills.filter((_, current) => current !== index))}><Trash2 size={17} /></button>
      </div>)}
      <button className="button secondary fit" type="button" disabled={skills.length >= 24}
        onClick={() => onChange([...skills, { name: '', proficiency: 3, learning: false }])}>
        <Plus size={16} aria-hidden="true" /> Add a skill you offer
      </button>
    </div>
  </div>
}
