import type { ReactNode } from 'react'
import { PersonPortrait } from '../avatar/PersonPortrait.tsx'
import { formatDate } from '../family/dates.ts'
import { fullName, lifeYears } from '../family/people.ts'
import { relativesOf } from '../family/relatives.ts'
import type { Family, ParentKind, Partnership, Person } from '../family/types.ts'
import type { FamilyLink } from './LinkDialog.tsx'
import './person.css'

const KIND_NOTES: Record<ParentKind, string> = { birth: '', adoptive: 'Adoptive', step: 'Step', foster: 'Foster' }

function partnershipNote(partnership: Partnership): string {
  const start = formatDate({ year: partnership.startYear, month: partnership.startMonth, day: partnership.startDay, precision: partnership.startPrecision })
  const end = formatDate({ year: partnership.endYear, month: partnership.endMonth, day: partnership.endDay, precision: partnership.endPrecision })
  const note = `${partnership.type === 'married' ? 'Married' : 'Partners'} ${start}`.trim()
  return partnership.ending ? `${note}, ${partnership.ending} ${end}`.trim() : note
}

interface PersonPanelProps {
  family: Family
  person: Person
  /** Buttons for what can be done with this person. */
  actions: ReactNode
  onSelect: (id: string) => void
  /** Left out when the family can't be changed. */
  onChangeLink?: (link: FamilyLink) => void
  onClose: () => void
}

/** Someone's details and immediate family, beside the tree. */
export function PersonPanel({ family, person, actions, onSelect, onChangeLink, onClose }: PersonPanelProps) {
  const { parents, siblings, groups } = relativesOf(family, person.id)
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
          {(born || person.birthPlace) && <p>Born {[born, person.birthPlace].filter(Boolean).join(', ')}</p>}
          {(died || person.deathPlace || person.isDeceased) && <p>Died {[died, person.deathPlace].filter(Boolean).join(', ')}</p>}
        </div>
        <button type="button" className="panel-close" aria-label="Close" onClick={onClose}>×</button>
      </header>
      <div className="person-actions">{actions}</div>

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
