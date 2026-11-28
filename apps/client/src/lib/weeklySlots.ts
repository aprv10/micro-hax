export const weekdays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
const formatter = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
export const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone?.split('/').at(-1)?.replaceAll('_', ' ') ?? 'local time'

const utcMonday = new Date()
utcMonday.setUTCHours(0, 0, 0, 0)
utcMonday.setUTCDate(utcMonday.getUTCDate() - ((utcMonday.getUTCDay() + 6) % 7))

export const weeklySlots = Array.from({ length: 84 }, (_, id) => {
  const start = new Date(utcMonday.getTime() + id * 7_200_000)
  const end = new Date(start.getTime() + 7_200_000)
  return { id, day: (start.getDay() + 6) % 7, start: formatter.format(start), end: formatter.format(end) }
})

export function slotLabel(id: number) {
  const slot = weeklySlots[id]
  return weekdays[slot.day] + ' ' + slot.start + '–' + slot.end
}
