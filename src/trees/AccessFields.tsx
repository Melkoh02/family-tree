import { useState } from 'react'
import { type Part, partOf } from '../family/parts.ts'
import { fullName } from '../family/people.ts'
import type { Family } from '../family/types.ts'
import { detailsOf, NAMES_ONLY, NO_LIMITS, type ShareLimits, savedLimits } from './limits.ts'
import { MEMBER_ROLES, type MemberRole } from './sharing.ts'

export interface Access {
  role: MemberRole
  limits?: ShareLimits
}

type Scope = 'everyone' | 'kept' | Part['kind']

interface AccessFieldsProps {
  family: Family
  /** Where to start. */
  access: Access
  /** Called with undefined while the choice can't be saved, such as a line without its ends. */
  onChange: (access: Access | undefined) => void
  /** Who to suggest as the ends of a line. */
  line?: { from?: string; to?: string }
  /** Starts with everyone between those two chosen. */
  startsWithLine?: boolean
}

const SCOPES: { id: Exclude<Scope, 'kept'>; label: string }[] = [
  { id: 'everyone', label: 'Everyone' },
  { id: 'line', label: 'Everyone between two people' },
  { id: 'ancestors', label: 'Someone and their ancestors' },
  { id: 'descendants', label: 'Someone and their descendants' },
]

/** What someone may do with a tree, and how much of it they see. */
export function AccessFields({ family, access, onChange, line, startsWithLine }: AccessFieldsProps) {
  const [role, setRole] = useState(access.role)
  const [limits, setLimits] = useState(access.limits ?? NO_LIMITS)
  const [isCustom, setIsCustom] = useState(detailsOf(limits) === 'custom')
  const [kept] = useState(access.limits?.people)
  const [scope, setScope] = useState<Scope>(kept ? 'kept' : startsWithLine ? 'line' : 'everyone')
  const [ends, setEnds] = useState([line?.from ?? '', line?.to ?? ''])

  const peopleIn = (nextScope: Scope, [first, second]: string[]): string[] | undefined => {
    if (nextScope === 'everyone') return undefined
    if (nextScope === 'kept') return kept
    if (nextScope === 'line') return first && second ? partOf(family, { kind: 'line', from: first, to: second }) : []
    return first ? partOf(family, { kind: nextScope, of: first }) : []
  }
  const people = peopleIn(scope, ends)
  const chosen = people && family.people.filter(({ id }) => people.includes(id))

  const update = (next: { role?: MemberRole; limits?: ShareLimits; scope?: Scope; ends?: string[] }) => {
    const nextRole = next.role ?? role
    const nextLimits = next.limits ?? limits
    const nextScope = next.scope ?? scope
    const nextEnds = next.ends ?? ends
    setRole(nextRole)
    setLimits(nextLimits)
    setScope(nextScope)
    setEnds(nextEnds)
    if (nextRole === 'editor') return onChange({ role: 'editor' })
    const { people: _, ...details } = nextLimits
    const nextPeople = peopleIn(nextScope, nextEnds)
    onChange(nextPeople?.length === 0 ? undefined : { role: nextRole, limits: savedLimits(nextPeople ? { ...details, people: nextPeople } : details) })
  }

  const names = family.people.map((person) => ({ id: person.id, name: fullName(person) })).sort((a, b) => a.name.localeCompare(b.name))
  const picker = (label: string, index: 0 | 1) => (
    <label className="field">
      {label}
      <select value={ends[index]} onChange={(event) => update({ ends: index === 0 ? [event.target.value, ends[1]] : [ends[0], event.target.value] })}>
        <option value="" disabled>Choose someone</option>
        {names.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
      </select>
    </label>
  )
  const check = (label: string, key: 'places' | 'stories') => (
    <label className="check">
      <input type="checkbox" checked={limits[key]} onChange={(event) => update({ limits: { ...limits, [key]: event.target.checked } })} />
      {label}
    </label>
  )

  return (
    <div className="access">
      <div className="field-row">
        <label className="field">
          They
          <select value={role} onChange={(event) => update({ role: event.target.value as MemberRole })}>
            {MEMBER_ROLES.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
          </select>
        </label>
        {role === 'viewer' && (
          <label className="field">
            What they see
            <select
              value={isCustom ? 'custom' : detailsOf(limits)}
              onChange={(event) => {
                const next = event.target.value
                setIsCustom(next === 'custom')
                if (next !== 'custom') update({ limits: next === 'all' ? NO_LIMITS : NAMES_ONLY })
              }}
            >
              <option value="all">All details</option>
              <option value="names">Only names and relationships</option>
              <option value="custom">Let me choose</option>
            </select>
          </label>
        )}
      </div>
      {role === 'editor' && <p className="hint">Someone who can edit always sees the whole tree.</p>}
      {role === 'viewer' && isCustom && (
        <>
          <div className="field-row">
            <label className="field">
              Dates
              <select value={limits.dates} onChange={(event) => update({ limits: { ...limits, dates: event.target.value as ShareLimits['dates'] } })}>
                <option value="all">Full dates</option>
                <option value="years">Only years</option>
                <option value="none">No dates</option>
              </select>
            </label>
            <label className="field">
              Living people
              <select value={limits.living} onChange={(event) => update({ limits: { ...limits, living: event.target.value as ShareLimits['living'] } })}>
                <option value="same">Same as everyone</option>
                <option value="names">Only their names</option>
                <option value="hidden">Hide who they are</option>
              </select>
            </label>
          </div>
          <div className="access-checks">
            {check('Places', 'places')}
            {check('Stories', 'stories')}
          </div>
          {limits.living !== 'same' && <p className="hint">People count as living until the tree says they died, or they were born more than 110 years ago.</p>}
        </>
      )}
      {role === 'viewer' && (
        <>
          <label className="field">
            Which people
            <select value={scope} onChange={(event) => update({ scope: event.target.value as Scope })}>
              {kept && <option value="kept">The {kept.length} chosen before</option>}
              {SCOPES.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
            </select>
          </label>
          {scope === 'line' && <div className="field-row">{picker('From', 0)}{picker('To', 1)}</div>}
          {(scope === 'ancestors' || scope === 'descendants') && picker('Who', 0)}
          {scope === 'line' && ends.every(Boolean) && chosen?.length === 0 && <p className="hint">Nothing in this tree links them.</p>}
          {chosen && chosen.length > 0 && (
            <details className="access-people">
              <summary>{chosen.length} {chosen.length === 1 ? 'person' : 'people'}</summary>
              <p>{chosen.map(fullName).join(', ')}</p>
              <p className="hint">People you add later are not shared until you choose again.</p>
            </details>
          )}
        </>
      )}
    </div>
  )
}
