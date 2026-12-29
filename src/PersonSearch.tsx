import { useId, useState } from 'react'
import { findPeople, fullName, lifeYears } from './family/people.ts'
import type { Person } from './family/types.ts'

const MAX_RESULTS = 7

export function PersonSearch({ people, onPick }: { people: Person[]; onPick: (id: string) => void }) {
  const [query, setQuery] = useState('')
  const inputId = useId()
  const found = findPeople(people, query)

  const pick = (id: string) => {
    setQuery('')
    onPick(id)
  }

  return (
    <form
      className="search"
      onSubmit={(event) => {
        event.preventDefault()
        if (found[0]) pick(found[0].id)
      }}
      onKeyDown={(event) => event.key === 'Escape' && setQuery('')}
    >
      <label htmlFor={inputId} className="visually-hidden">Find a person</label>
      <input id={inputId} type="search" placeholder="Find a person" autoComplete="off" value={query} onChange={(event) => setQuery(event.target.value)} />
      {query.trim() && (
        <div className="search-results">
          <p role="status">
            {found.length === 0 ? `Nobody called “${query.trim()}”` : found.length > MAX_RESULTS ? `First ${MAX_RESULTS} of ${found.length}` : `${found.length} found`}
          </p>
          <ul>
            {found.slice(0, MAX_RESULTS).map((person) => (
              <li key={person.id}>
                <button type="button" onClick={() => pick(person.id)}>
                  {fullName(person)} <span>{lifeYears(person)}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </form>
  )
}
