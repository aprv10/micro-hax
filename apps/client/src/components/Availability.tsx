import { Plus, X } from 'lucide-react'
import { timezone, weeklySlots } from '../lib/weeklySlots'

const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
const blocksByDay = days.map((_, day) => weeklySlots.filter(slot => slot.day === day)
  .sort((a, b) => a.start.localeCompare(b.start) || a.id - b.id))

type Range = { start: number; end: number }
type Slot = (typeof weeklySlots)[number]

function selectedRanges(blocks: Slot[], selected: Set<number>) {
  const ranges: Range[] = []
  blocks.forEach((block, index) => {
    if (!selected.has(block.id)) return
    const previous = ranges.at(-1)
    if (previous?.end === index - 1 && blocks[index - 1].end === block.start) previous.end = index
    else ranges.push({ start: index, end: index })
  })
  return ranges
}

function endTime(block: Slot) {
  return block.end + (block.end <= block.start ? ' next day' : '')
}

export function Availability({ slots, onChange }: { slots: number[]; onChange: (slots: number[]) => void }) {
  const selected = new Set(slots)
  function change(remove: Slot[], add: Slot[]) {
    const next = new Set(selected)
    remove.forEach(slot => next.delete(slot.id))
    add.forEach(slot => next.add(slot.id))
    onChange([...next].sort((a, b) => a - b))
  }

  return <div className="availability">
    <div className="availability-head">
      <span className="muted">Local time · {timezone}</span>
      <span className="muted" role="status">{slots.length * 2} hours a week</span>
    </div>
    <div className="availability-week">
      {days.map((day, index) => {
        const blocks = blocksByDay[index]
        const ranges = selectedRanges(blocks, selected)
        const unused = blocks.filter(slot => !selected.has(slot.id))
        const separate = unused.filter(slot => !blocks.some(other => selected.has(other.id)
          && (other.end === slot.start || other.start === slot.end)))
        const choices = separate.length ? separate : unused
        const next = choices.find(slot => slot.start >= '09:00' && slot.start < '18:00') ?? choices[0]
        return <div className="availability-day" key={day} role="group" aria-label={day}>
          <label className="availability-day-label">
            <input type="checkbox" checked={ranges.length > 0} onChange={event => {
              if (!event.target.checked) change(blocks, [])
              else if (next) change([], [next])
            }} />
            <span>{day}</span>
          </label>
          <div className="availability-ranges">
            {!ranges.length && <span className="muted">Unavailable</span>}
            {ranges.map((range, rangeIndex) => {
              const startLimit = (ranges[rangeIndex - 1]?.end ?? -1) + 1
              const endLimit = (ranges[rangeIndex + 1]?.start ?? blocks.length) - 1
              const remove = blocks.slice(range.start, range.end + 1)
              const initial = blocks.slice(startLimit, range.end + 1)
              const final = blocks.slice(range.start, endLimit + 1)
              return <div className="availability-range" key={rangeIndex}>
                <select aria-label={`${day} start time${ranges.length > 1 ? ' ' + (rangeIndex + 1) : ''}`} value={range.start}
                  onChange={event => change(remove, blocks.slice(Number(event.target.value), range.end + 1))}>
                  {initial.map((slot, option) => <option key={slot.id} value={startLimit + option}>{slot.start}</option>)}
                </select>
                <span aria-hidden="true">–</span>
                <select aria-label={`${day} end time${ranges.length > 1 ? ' ' + (rangeIndex + 1) : ''}`} value={range.end}
                  onChange={event => change(remove, blocks.slice(range.start, Number(event.target.value) + 1))}>
                  {final.map((slot, option) => <option key={slot.id} value={range.start + option}>{endTime(slot)}</option>)}
                </select>
                <button type="button" className="icon-button" aria-label={`Remove ${day} hours ${rangeIndex + 1}`}
                  onClick={() => change(remove, [])}><X size={16} aria-hidden="true" /></button>
              </div>
            })}
          </div>
          {ranges.length > 0 && next && <button type="button" className="icon-button availability-add"
            aria-label={`Add ${day} hours`} onClick={() => change([], [next])}><Plus size={18} aria-hidden="true" /></button>}
        </div>
      })}
    </div>
    <p className="muted">Formation finds shared time in two-hour blocks.</p>
  </div>
}
