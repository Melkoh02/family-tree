import { memo } from 'react'
import { PersonPortrait } from '../avatar/PersonPortrait.tsx'
import { fullName, lifeYears } from '../family/people.ts'
import type { PlacedPerson } from './layout/index.ts'

interface PersonCardProps {
  placed: PlacedPerson
  isSelected: boolean
  /** The person using the app. */
  isYou: boolean
  onSelect: (id: string) => void
}

export const PersonCard = memo(function PersonCard({ placed, isSelected, isYou, onSelect }: PersonCardProps) {
  const { person, x, y } = placed
  return (
    <button
      type="button"
      className="card"
      style={{ left: x, top: y }}
      data-person={person.id}
      aria-pressed={isSelected}
      aria-label={[fullName(person), isYou && 'you', lifeYears(person)].filter(Boolean).join(', ')}
      onClick={() => onSelect(person.id)}
    >
      <PersonPortrait person={person} />
      {isYou && <span className="card-you" aria-hidden="true">You</span>}
      <span className="card-caption">
        <strong className="card-name">
          {person.givenName || person.familyName ? (
            <>{person.givenName} <span className="card-family">{person.familyName}</span></>
          ) : 'Unknown'}
        </strong>
        <span className="card-years">{lifeYears(person)}</span>
      </span>
    </button>
  )
})
