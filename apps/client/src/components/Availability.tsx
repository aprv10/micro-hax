import { useState } from 'react'
import { slotLabel, timezone, weekdays, weeklySlots } from '../lib/weeklySlots'

export function Availability({ slots, onChange }: { slots: number[]; onChange: (slots: number[]) => void }) {
  const [activeDay, setDay] = useState(0)
  return <div className="availability">
    <p className="muted">Choose two-hour blocks in your local time ({timezone}).</p>
    <div className="day-picker" role="group" aria-label="Availability day">
      {weekdays.map((day, index) => <button type="button" className="chip-button" key={day}
        aria-pressed={activeDay === index} onClick={() => setDay(index)}>
        {day}{slots.some(slot => weeklySlots[slot].day === index) && <span className="day-dot" />}
      </button>)}
    </div>
    <div className="slot-grid" role="group" aria-label={weekdays[activeDay] + ' time blocks'}>
      {weeklySlots.filter(slot => slot.day === activeDay).sort((a, b) => a.start.localeCompare(b.start)).map(slot =>
        <button type="button" className="chip-button" key={slot.id} title={slotLabel(slot.id)}
          aria-label={slotLabel(slot.id)} aria-pressed={slots.includes(slot.id)}
          onClick={() => onChange(slots.includes(slot.id) ? slots.filter(value => value !== slot.id) : [...slots, slot.id])}>
          {slot.start}
        </button>
      )}
    </div>
    <span className="muted">{slots.length * 2} hours selected per week</span>
  </div>
}
