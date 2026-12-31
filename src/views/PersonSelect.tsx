import { useMemo } from 'react'
import { fullName } from '../family/people.ts'
import type { Person } from '../family/types.ts'

interface PersonSelectProps {
  label: string
  people: Person[]
  value: string
  onChange: (id: string) => void
}

export function PersonSelect({ label, people, value, onChange }: PersonSelectProps) {
  const sorted = useMemo(() => people.map((person) => ({ id: person.id, name: fullName(person) })).sort((a, b) => a.name.localeCompare(b.name)), [people])
  return (
    <label className="view-select">
      <span>{label}</span>
      <select value={value} onChange={(event) => onChange(event.target.value)}>
        {sorted.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
      </select>
    </label>
  )
}
