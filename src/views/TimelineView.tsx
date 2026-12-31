import { type CSSProperties, memo, useMemo, useState } from 'react'
import { PersonPortrait } from '../avatar/PersonPortrait.tsx'
import { colourNames, OTHER_COLOUR } from '../family/colours.ts'
import { dayInYear, type HistoryEvent, historyOf, type Life, livesOf } from '../family/history.ts'
import { fullName, lifeYears } from '../family/people.ts'
import type { Family } from '../family/types.ts'
import { usePhone } from './usePhone.ts'
import { useToday } from './useToday.ts'

interface TimelineViewProps {
  family: Family
  selectedId?: string
  onSelect: (id: string) => void
}

const ROW = 42

export function TimelineView({ family, selectedId, onSelect }: TimelineViewProps) {
  const isPhone = usePhone()
  const today = useToday()
  const lives = useMemo(() => livesOf(family, today), [family, today])
  const events = useMemo(() => historyOf(family), [family])

  if (lives.length === 0 && events.length === 0)
    return (
      <section className="view" aria-label="Timeline">
        <p className="view-empty">Add birth years, and everyone’s lives appear here side by side.</p>
      </section>
    )
  return isPhone || lives.length === 0
    ? <EventList events={events} onSelect={onSelect} />
    : <LifeBars family={family} lives={lives} events={events} thisYear={today.year} selectedId={selectedId} onSelect={onSelect} />
}

function EventList({ events, onSelect }: { events: HistoryEvent[]; onSelect: (id: string) => void }) {
  const newestFirst = [...events].reverse()
  return (
    <section className="view" aria-label="Timeline">
      <ol className="events">
        {newestFirst.map((event, i) => (
          <li key={event.id}>
            <strong className="event-year">
              {newestFirst[i - 1]?.year === event.year ? <span className="visually-hidden">{event.year}</span> : event.year}
            </strong>
            <span className="event-people">
              {event.people.slice(0, 3).map((person) => (
                <button key={person.id} type="button" aria-label={fullName(person)} onClick={() => onSelect(person.id)}><PersonPortrait person={person} /></button>
              ))}
            </span>
            <span className="event-text">{event.text}<span>{dayInYear(event)}</span></span>
          </li>
        ))}
      </ol>
    </section>
  )
}

interface LifeBarsProps extends TimelineViewProps {
  lives: Life[]
  events: HistoryEvent[]
  thisYear: number
}

function LifeBars({ family, lives, events, thisYear, selectedId, onSelect }: LifeBarsProps) {
  const [year, setYear] = useState(thisYear)
  const start = Math.floor(Math.min(...lives.map(({ from }) => from)) / 10) * 10
  const span = Math.max(1, thisYear - start)
  const at = (value: number) => `${((value - start) / span) * 100}%`

  // Centuries of family would otherwise have labels on top of each other.
  const step = span > 400 ? 100 : span > 260 ? 50 : span > 120 ? 20 : 10
  const ticks = Array.from({ length: Math.floor(span / step) + 1 }, (_, i) => start + i * step)

  const alive = lives.filter(({ from, to, fades }) => !fades && from <= year && year <= to)
  const happened = events.filter((event) => event.year === year).map(({ text }) => text)
  const summary = [
    ...happened.slice(0, 2).map((text) => (/[.!?…]$/.test(text) ? text : `${text}.`)),
    happened.length > 2 && `And ${happened.length - 2} more.`,
    `${alive.length} ${alive.length === 1 ? 'person is' : 'people are'} alive, at ${alive.length === 1 ? 'this age' : 'these ages'}.`,
  ].filter(Boolean).join(' ')
  const undated = family.people.length - lives.length

  return (
    <section className="view timeline" aria-label="Timeline">
      <div className="timeline-inner">
        <header>
          <p className="timeline-summary"><strong>{year}</strong> <span role="status">{summary}</span></p>
          <div className="timeline-scale">
            <input type="range" aria-label="Year" min={start} max={start + span} value={year} onChange={(event) => setYear(Number(event.target.value))} />
            <div className="timeline-years" aria-hidden="true">
              {ticks.map((tick) => <span key={tick} style={{ left: at(tick) }}>{tick}</span>)}
            </div>
          </div>
        </header>
        <div className="timeline-scale timeline-rows" style={{ height: lives.length * ROW }}>
          {ticks.map((tick) => <span key={tick} className="timeline-grid" style={{ left: at(tick) }} />)}
          <Bars family={family} lives={lives} start={start} span={span} selectedId={selectedId} onSelect={onSelect} />
          <span className="timeline-now" style={{ left: at(year) }} />
          {lives.map((life, i) => alive.includes(life) && (
            <span key={life.person.id} className="timeline-age" data-first={year - life.from < span * 0.035 || undefined} style={{ left: at(year), top: i * ROW + 8 }}>
              {(life.person.birthPrecision ?? 'exact') === 'exact' ? '' : '~'}{year - life.from}
            </span>
          ))}
        </div>
        <footer>
          <span>Filled dots: together</span>
          <span>Open dots: apart</span>
          <span>Dark edge: the end of a life</span>
          {family.stories?.some(({ year: storyYear }) => storyYear) && <span>Diamonds: stories</span>}
          {lives.some(({ fades }) => fades) && <span>Fading: date not known</span>}
          {undated > 0 && <span>{undated} {undated === 1 ? 'person has' : 'people have'} no dates yet</span>}
        </footer>
      </div>
    </section>
  )
}

interface BarsProps extends TimelineViewProps {
  lives: Life[]
  start: number
  span: number
}

/** Kept apart from the slider, so that moving it does not draw every portrait again. */
const Bars = memo(function Bars({ family, lives, start, span, selectedId, onSelect }: BarsProps) {
  const percent = (value: number) => ((value - start) / span) * 100
  const colours = colourNames(family)
  // Names go before the portrait when there is room, always in long histories, where they would cover most of a life.
  const lateFrom = span > 120 ? 18 : 45
  const rowOf = new Map(lives.map(({ person }, i) => [person.id, i]))
  const couples = family.partnerships.flatMap(({ id, partnerIds, startYear, endYear, ending }) => {
    const rows = partnerIds.map((partnerId) => rowOf.get(partnerId)).filter((row) => row !== undefined).sort((a, b) => a - b)
    if (rows.length < 2) return []
    return [{ id: `${id}-start`, year: startYear, rows, isOver: false }, { id: `${id}-end`, year: ending && endYear, rows, isOver: true }]
      .filter((mark): mark is typeof mark & { year: number } => typeof mark.year === 'number' && mark.year >= start && mark.year <= start + span)
  })

  const stories = (family.stories ?? []).flatMap(({ id, year, personIds }) =>
    year === undefined || year < start || year > start + span ? [] : personIds.flatMap((personId) => {
      const row = rowOf.get(personId)
      return row === undefined ? [] : [{ id: `${id}-${personId}`, year, row }]
    }))

  return (
    <>
      {lives.map(({ person, from, to, fades, hasDied }, i) => (
        <div
          key={person.id}
          className="life"
          data-late={percent(from) > lateFrom || undefined}
          data-fades={fades}
          data-ended={(hasDied && !fades) || fades === 'start' || undefined}
          style={{ top: i * ROW, left: `${percent(from)}%`, width: `${percent(to) - percent(from)}%`, '--family': colours.get(person.familyName) ?? OTHER_COLOUR } as CSSProperties}
        >
          <button type="button" aria-pressed={person.id === selectedId} aria-label={[fullName(person), lifeYears(person)].filter(Boolean).join(', ')} onClick={() => onSelect(person.id)}>
            <PersonPortrait person={person} />
            <strong>{fullName(person)}</strong>
          </button>
        </div>
      ))}
      {stories.map(({ id, year, row }) => <span key={id} className="story-mark" style={{ left: `${percent(year)}%`, top: row * ROW + ROW - 7 }} />)}
      {couples.map(({ id, year, rows: [top, bottom], isOver }) => (
        <span
          key={id}
          className="couple-mark"
          data-over={isOver || undefined}
          // A line past other people's rows would look like theirs.
          data-apart={bottom - top > 1 || undefined}
          style={{ left: `${percent(year)}%`, top: top * ROW + ROW / 2, height: (bottom - top) * ROW }}
        />
      ))}
    </>
  )
})
