import { type CSSProperties, useMemo, useState } from 'react'
import { PersonPortrait } from '../avatar/PersonPortrait.tsx'
import { type Ancestor, ancestorsOf, countKnown, hasTwoLines, type Line } from '../family/ancestors.ts'
import { colourNames, OTHER_COLOUR } from '../family/colours.ts'
import { fullName, lifeYears } from '../family/people.ts'
import type { Family } from '../family/types.ts'
import { shortName } from '../family/words.ts'
import { PersonSelect } from './PersonSelect.tsx'
import { usePhone } from './usePhone.ts'

interface FanViewProps {
  family: Family
  /** Whose ancestors to show. Left out, whoever has the most. */
  centreId?: string
  onCentre: (id: string) => void
  selectedId?: string
  onSelect: (id: string) => void
  /** Left out when the family can't be changed. */
  onAddParent?: (childId: string) => void
}

const RINGS = [90, 230, 370, 510]
const WIDTH = 1040
const HEIGHT = 530
const [CX, CY] = [WIDTH / 2, 520]
const TITLES = ['Parents', 'Grandparents', 'Great-grandparents']

/** A point on the fan. The angle goes from 0 on the left to 1 on the right. */
const point = (radius: number, angle: number) => [CX - radius * Math.cos(Math.PI * angle), CY - radius * Math.sin(Math.PI * angle)]

function wedge(inner: number, outer: number, from: number, to: number): string {
  const [a, b, c, d] = [point(outer, from), point(outer, to), point(inner, to), point(inner, from)].map((corner) => corner.join(' '))
  return `M${a}A${outer} ${outer} 0 0 1 ${b}L${c}A${inner} ${inner} 0 0 0 ${d}Z`
}

export function FanView({ family, centreId, onCentre, selectedId, onSelect, onAddParent }: FanViewProps) {
  const isPhone = usePhone()
  const [line, setLine] = useState<Line>('birth')
  const fallback = useMemo(() => {
    const counts = family.people.map((person) => ({ person, known: countKnown(ancestorsOf(family, person.id)) }))
    return counts.reduce((best, next) => (next.known > best.known || (next.known === best.known && (next.person.birthYear ?? 0) > (best.person.birthYear ?? 0)) ? next : best)).person
  }, [family])
  const centre = family.people.find(({ id }) => id === centreId) ?? fallback
  const rows = useMemo(() => ancestorsOf(family, centre.id, line), [family, centre, line])
  const colours = useMemo(() => colourNames(family), [family])
  const known = countKnown(rows)

  const add = ({ child }: Ancestor) => child && (
    onAddParent
      ? <button type="button" className="link-button" onClick={() => onAddParent(child.id)}>Add {shortName(child)}’s parent</button>
      : <span>{shortName(child)}’s parent is not known</span>
  )

  return (
    <section className="view" aria-label="Fan of ancestors">
      <div className="view-bar">
        <PersonSelect label="Ancestors of" people={family.people} value={centre.id} onChange={onCentre} />
        {hasTwoLines(family) && (
          <label className="view-select">
            <span>Through</span>
            <select value={line} onChange={(event) => setLine(event.target.value as Line)}>
              <option value="birth">Birth parents</option>
              <option value="adoptive">Adoptive parents</option>
            </select>
          </label>
        )}
        <p>{known} of {rows.flat().length} known, going back three generations</p>
      </div>
      {isPhone ? (
        rows.map((row, i) => {
          const places = row.filter(({ person, child }) => person || child)
          return places.length > 0 && (
            <section key={TITLES[i]} className="ancestors">
              <h2>{TITLES[i]}</h2>
              <ul>
                {places.map((place, k) => (
                  <li key={place.person?.id ?? `${place.child!.id}-${k}`}>
                    {place.person ? (
                      <button type="button" className="list-person" aria-pressed={place.person.id === selectedId} onClick={() => onSelect(place.person!.id)}>
                        <PersonPortrait person={place.person} />
                        <span><strong>{fullName(place.person)}</strong><span>{lifeYears(place.person)}</span></span>
                      </button>
                    ) : add(place)}
                  </li>
                ))}
              </ul>
            </section>
          )
        })
      ) : (
        <div className="fan-scroll">
          <div className="fan">
            <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} aria-hidden="true">
              <path className="fan-centre" d={wedge(0, RINGS[0], 0, 1)} />
              {rows.flatMap((row, ring) =>
                row.map(({ person, child }, i) => (
                  <path
                    key={`${ring}-${i}`}
                    className={person ? 'fan-known' : 'fan-open'}
                    data-faint={(!person && !child) || undefined}
                    data-selected={(person && person.id === selectedId) || undefined}
                    style={person && ({ '--family': colours.get(person.familyName) ?? OTHER_COLOUR } as CSSProperties)}
                    d={wedge(RINGS[ring] + (person ? 1 : 4), RINGS[ring + 1] - (person ? 1 : 4), i / row.length + (person ? 0 : 0.004), (i + 1) / row.length - (person ? 0 : 0.004))}
                  />
                )),
              )}
            </svg>
            <FanPlace isCentre x={CX} y={CY - 42} isSelected={centre.id === selectedId} place={{ person: centre }} onSelect={onSelect} />
            {rows.flatMap((row, ring) =>
              row.map((place, i) => {
                const [x, y] = point((RINGS[ring] + RINGS[ring + 1]) / 2, (i + 0.5) / row.length)
                return place.person
                  ? <FanPlace key={`${ring}-${i}`} x={x} y={y} isSelected={place.person.id === selectedId} place={place} onSelect={onSelect} />
                  : place.child && <div key={`${ring}-${i}`} className="fan-place" style={{ left: `${(x / WIDTH) * 100}%`, top: `${(y / HEIGHT) * 100}%` }}>{add(place)}</div>
              }),
            )}
          </div>
        </div>
      )}
    </section>
  )
}

interface FanPlaceProps {
  x: number
  y: number
  place: Ancestor
  isCentre?: boolean
  isSelected: boolean
  onSelect: (id: string) => void
}

function FanPlace({ x, y, place: { person }, isCentre, isSelected, onSelect }: FanPlaceProps) {
  return (
    <button
      type="button"
      className={`fan-place fan-person ${isCentre ? 'fan-centre-person' : ''}`}
      style={{ left: `${(x / WIDTH) * 100}%`, top: `${(y / HEIGHT) * 100}%` }}
      aria-pressed={isSelected}
      aria-label={[fullName(person!), lifeYears(person!)].filter(Boolean).join(', ')}
      onClick={() => onSelect(person!.id)}
    >
      <PersonPortrait person={person!} />
      <strong>{shortName(person!)}</strong>
      <span>{lifeYears(person!)}</span>
    </button>
  )
}
