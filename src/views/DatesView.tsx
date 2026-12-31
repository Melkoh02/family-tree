import { useMemo, useState } from 'react'
import { PersonPortrait } from '../avatar/PersonPortrait.tsx'
import { isLiving } from '../family/ages.ts'
import { writeCalendar } from '../family/calendar.ts'
import { MONTHS } from '../family/dates.ts'
import { fullName } from '../family/people.ts'
import type { Family } from '../family/types.ts'
import { type Occasion, type OccasionKind, upcomingOccasions } from '../family/upcoming.ts'
import { safeFileName, saveFile } from '../ui/saveFile.ts'
import { useToday } from './useToday.ts'

interface DatesViewProps {
  family: Family
  onSelect: (id: string) => void
  /** Opens the list of people without a full birth date. */
  onShowMissing: () => void
}

const KINDS: { id: OccasionKind; label: string }[] = [
  { id: 'birthday', label: 'Birthdays' },
  { id: 'anniversary', label: 'Anniversaries' },
  { id: 'remembrance', label: 'Remembrance' },
]

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const weekday = ({ date: { year, month, day } }: Occasion) => WEEKDAYS[new Date(Date.UTC(year, month - 1, day)).getUTCDay()]
const when = (days: number) => (days === 0 ? 'Today' : days === 1 ? 'Tomorrow' : `In ${days} days`)

/** What comes round in the next year, soonest first. */
export function DatesView({ family, onSelect, onShowMissing }: DatesViewProps) {
  const today = useToday()
  const [hidden, setHidden] = useState<OccasionKind[]>([])
  const occasions = useMemo(() => upcomingOccasions(family, today), [family, today])
  const shown = occasions.filter(({ kind }) => !hidden.includes(kind))
  const unknown = family.people.filter((person) => isLiving(person, today) && (person.birthMonth === undefined || person.birthDay === undefined)).length

  const months: { title: string; occasions: Occasion[] }[] = []
  for (const occasion of shown) {
    const title = `${MONTHS[occasion.date.month - 1]} ${occasion.date.year}`
    if (months.at(-1)?.title === title) months.at(-1)!.occasions.push(occasion)
    else months.push({ title, occasions: [occasion] })
  }

  return (
    <section className="view" aria-label="Dates">
      <div className="view-bar">
        <div className="view-filters" role="group" aria-label="Show">
          {KINDS.map(({ id, label }) => (
            <button
              key={id}
              type="button"
              aria-pressed={!hidden.includes(id)}
              onClick={() => setHidden((current) => (current.includes(id) ? current.filter((kind) => kind !== id) : [...current, id]))}
            >
              {label}, {occasions.filter(({ kind }) => kind === id).length}
            </button>
          ))}
        </div>
        {shown.length > 0 && (
          <button type="button" className="button" onClick={() => saveFile(`${safeFileName(family.name)} dates.ics`, writeCalendar(family.name, shown), 'text/calendar')}>
            Save for my calendar
          </button>
        )}
      </div>
      {shown.length > 0 && <p className="hint">Open the saved file with your phone’s or computer’s calendar, and these come round every year.</p>}
      {occasions.length === 0 && <p className="view-empty">Add the day and month to birth dates and weddings, and they appear here.</p>}
      {unknown > 0 && (
        <p className="dates-unknown">
          {unknown === 1 ? 'One living person has' : `${unknown} living people have`} no birthday yet. <button type="button" className="link-button" onClick={onShowMissing}>See who</button>
        </p>
      )}
      {months.map(({ title, occasions: inMonth }) => (
        <section key={title}>
          <h2>{title}</h2>
          <ul className="occasions">
            {inMonth.map((occasion) => (
              <li key={occasion.id} data-today={occasion.inDays === 0 || undefined}>
                <span className="occasion-day"><strong>{occasion.date.day}</strong>{weekday(occasion)}</span>
                <span className="event-people">
                  {occasion.people.map((person) => (
                    <button key={person.id} type="button" aria-label={fullName(person)} onClick={() => onSelect(person.id)}><PersonPortrait person={person} /></button>
                  ))}
                </span>
                <span className="occasion-text">{occasion.text}</span>
                <span className="occasion-when">{when(occasion.inDays)}</span>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </section>
  )
}
