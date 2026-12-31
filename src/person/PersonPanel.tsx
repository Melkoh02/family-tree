import { type ReactNode, useMemo } from 'react'
import { PersonPortrait } from '../avatar/PersonPortrait.tsx'
import { formatDate } from '../family/dates.ts'
import { fullName, lifeYears } from '../family/people.ts'
import { createRelationshipFinder } from '../family/relationship.ts'
import { relativesOf } from '../family/relatives.ts'
import type { Family, Person, Story } from '../family/types.ts'
import type { FamilyLink } from './LinkDialog.tsx'
import { KIND_NOTES, partnershipNote } from './notes.ts'
import { Stories } from './Stories.tsx'
import './person.css'

interface PersonPanelProps {
  family: Family
  person: Person
  /** The person using the app, if they are in this tree. */
  selfId?: string
  /** Buttons for what can be done with this person. */
  actions: ReactNode
  onSelect: (id: string) => void
  /** Left out when the family can't be changed. */
  onChangeLink?: (link: FamilyLink) => void
  /** Opens a story to change it, or a new one when left empty. */
  onStory?: (story?: Story) => void
  onClose: () => void
}

/** Someone's details and immediate family, beside the tree. */
export function PersonPanel({ family, person, selfId, actions, onSelect, onChangeLink, onStory, onClose }: PersonPanelProps) {
  const { parents, siblings, groups } = relativesOf(family, person.id)
  const toYou = useMemo(() => {
    if (!selfId || !family.people.some(({ id }) => id === selfId)) return undefined
    if (person.id === selfId) return 'This is you'
    const { term } = createRelationshipFinder(family)(person.id, selfId)
    return term && `Your ${term}`
  }, [family, person.id, selfId])
  const born = formatDate({ year: person.birthYear, month: person.birthMonth, day: person.birthDay, precision: person.birthPrecision })
  const died = formatDate({ year: person.deathYear, month: person.deathMonth, day: person.deathDay, precision: person.deathPrecision })

  const row = (relative: Person, note?: string, link?: FamilyLink) => (
    <li key={relative.id} className="relative">
      <button type="button" className="relative-person" onClick={() => onSelect(relative.id)}>
        <PersonPortrait person={relative} />
        <span>
          <strong>{fullName(relative)}</strong>
          <span>{[note, lifeYears(relative)].filter(Boolean).join(' · ')}</span>
        </span>
      </button>
      {link && onChangeLink && (
        <button type="button" className="link-button" aria-label={`Change link with ${fullName(relative)}`} onClick={() => onChangeLink(link)}>Change</button>
      )}
    </li>
  )

  return (
    <aside className="person-panel" aria-label={fullName(person)}>
      <header>
        <div className="person-print">
          <PersonPortrait person={person} />
        </div>
        <div>
          <h2>{fullName(person)}</h2>
          {toYou && <p className="to-you">{toYou}</p>}
          {(born || person.birthPlace) && <p>Born {[born, person.birthPlace].filter(Boolean).join(', ')}</p>}
          {(died || person.deathPlace || person.isDeceased) && <p>Died {[died, person.deathPlace].filter(Boolean).join(', ')}</p>}
        </div>
        <button type="button" className="panel-close" aria-label="Close" onClick={onClose}>×</button>
      </header>
      <div className="person-actions">{actions}</div>
      <Stories family={family} person={person} onSelect={onSelect} onStory={onStory} />

      {parents.length > 0 && (
        <section>
          <h3>Parents</h3>
          <ul>{parents.map(({ person: parent, link }) => row(parent, KIND_NOTES[link.kind], { parentLink: link }))}</ul>
        </section>
      )}
      {groups.map(({ partner, partnership, children }) => (
        <section key={partnership?.id ?? partner?.id ?? 'alone'}>
          <h3>{partnership ? 'Partner' : partner ? 'Other parent' : 'Children'}</h3>
          {partner && <ul>{row(partner, partnership && partnershipNote(partnership), partnership && { partnership })}</ul>}
          {children.length > 0 && (
            <>
              {partner && <h4>Children together</h4>}
              <ul>{children.map(({ person: child, link }) => row(child, KIND_NOTES[link.kind], { parentLink: link }))}</ul>
            </>
          )}
        </section>
      ))}
      {siblings.length > 0 && (
        <section>
          <h3>Brothers and sisters</h3>
          <ul>{siblings.map(({ person: sibling, isHalf }) => row(sibling, isHalf ? 'Half' : ''))}</ul>
        </section>
      )}
    </aside>
  )
}
