import { useMemo, useState } from 'react'
import { PersonPortrait } from '../avatar/PersonPortrait.tsx'
import { ageText, birthOf, isLiving, missingBirth } from '../family/ages.ts'
import { formatDate } from '../family/dates.ts'
import { GROUPINGS, type Grouping, groupPeople } from '../family/groups.ts'
import { fullName, lifeYears } from '../family/people.ts'
import type { Family, Person } from '../family/types.ts'
import { describeFamily } from '../family/words.ts'
import { useToday } from './useToday.ts'

interface ListViewProps {
  family: Family
  /** What to show at first. */
  filter?: Filter
  selectedId?: string
  onSelect: (id: string) => void
  /** Left out when the family can't be changed. */
  onEdit?: (id: string) => void
  /** Goes through the people on show one by one, starting with the chosen person. */
  onFill?: (what: Fill, ids: string[]) => void
}

export type Fill = 'details' | 'avatars'

export type Filter = 'everyone' | 'living' | 'missing'

export function ListView({ family, filter: firstFilter = 'everyone', selectedId, onSelect, onEdit, onFill }: ListViewProps) {
  const [filter, setFilter] = useState(firstFilter)
  const [grouping, setGrouping] = useState<Grouping>('generation')
  const today = useToday()
  const groups = useMemo(() => groupPeople(family, grouping), [family, grouping])
  const relations = useMemo(() => new Map(family.people.map((person) => [person.id, describeFamily(family, person)])), [family])

  const passes: Record<Filter, (person: Person) => boolean> = {
    everyone: () => true,
    living: (person) => isLiving(person, today),
    missing: (person) => missingBirth(person) !== undefined,
  }
  const shown = groups.map((group) => ({ ...group, people: group.people.filter(passes[filter]) })).filter(({ people }) => people.length > 0)

  const addMissing = (person: Person) => {
    const missing = missingBirth(person)
    return missing && onEdit && (
      <button type="button" className="link-button" aria-label={`${missing} for ${fullName(person)}`} onClick={() => onEdit(person.id)}>{missing}</button>
    )
  }

  const ids = shown.flatMap(({ people }) => people.map(({ id }) => id))

  return (
    <section className="view list" aria-label="List of people">
      <div className="view-bar">
        <div className="view-filters" role="group" aria-label="Show">
          {([['everyone', 'Everyone'], ['living', 'Living'], ['missing', 'Missing dates']] as const).map(([id, label]) => (
            <button key={id} type="button" aria-pressed={filter === id} onClick={() => setFilter(id)}>
              {label}, {family.people.filter(passes[id]).length}
            </button>
          ))}
        </div>
        <label className="view-select">
          <span>Group by</span>
          <select value={grouping} onChange={(event) => setGrouping(event.target.value as Grouping)}>
            {GROUPINGS.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
          </select>
        </label>
      </div>
      {onFill && ids.length > 0 && (
        <div className="list-fill">
          <span>One after another:</span>
          <button type="button" className="link-button" onClick={() => onFill('details', ids)}>Fill in details</button>
          <button type="button" className="link-button" onClick={() => onFill('avatars', ids)}>Choose avatars</button>
        </div>
      )}
      {shown.length === 0 && <p className="view-empty">{filter === 'missing' ? 'Everyone has a birth date.' : 'Nobody here.'}</p>}
      {shown.map(({ title, people }) => (
        <section key={title}>
          <h2>{title}</h2>
          <table>
            <thead>
              <tr>
                <th scope="col">Name</th>
                <th scope="col">Born</th>
                <th scope="col">Age</th>
                <th scope="col">Family</th>
              </tr>
            </thead>
            <tbody>
              {people.map((person) => (
                <tr key={person.id} data-selected={person.id === selectedId || undefined}>
                  <td>
                    <button type="button" className="list-person" aria-pressed={person.id === selectedId} onClick={() => onSelect(person.id)}>
                      <PersonPortrait person={person} />
                      <span>
                        <strong>{fullName(person)}</strong>
                        <span className="list-years">{lifeYears(person)}</span>
                      </span>
                    </button>
                  </td>
                  <td><span className="list-born">{formatDate(birthOf(person))}</span> {addMissing(person)}</td>
                  <td>{ageText(person, today)}</td>
                  <td>{relations.get(person.id)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      ))}
    </section>
  )
}
