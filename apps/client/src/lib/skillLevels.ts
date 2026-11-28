export const skillLevels = [
  { value: 1, label: 'Beginner', description: 'Learning the fundamentals.' },
  { value: 2, label: 'Basic', description: 'Can do simple tasks with help.' },
  { value: 3, label: 'Intermediate', description: 'Can do routine work independently.' },
  { value: 4, label: 'Advanced', description: 'Can handle complex work independently.' },
  { value: 5, label: 'Expert', description: 'Can guide others and solve unfamiliar problems.' },
]

export function skillLevel(value: number) {
  return skillLevels.find(level => level.value === value)?.label ?? 'Unspecified'
}
