import { skillLevels } from '../lib/skillLevels'

export function ProficiencyGuide() {
  return <details className="proficiency-guide">
    <summary>What do the proficiency labels mean?</summary>
    <dl>
      {skillLevels.map(level => <div key={level.value}><dt>{level.label}</dt><dd>{level.description}</dd></div>)}
    </dl>
  </details>
}
