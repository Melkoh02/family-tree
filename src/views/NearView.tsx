import { type ReactNode, useEffect, useMemo, useRef } from 'react'
import { PersonPortrait } from '../avatar/PersonPortrait.tsx'
import { fullName, lifeYears } from '../family/people.ts'
import { relativesOf } from '../family/relatives.ts'
import type { Family, Person } from '../family/types.ts'
import { shortName } from '../family/words.ts'
import { KIND_NOTES, partnershipNote } from '../person/notes.ts'

interface NearViewProps {
  family: Family
  centre: Person
  /** Moves the view to someone else. */
  onCentre: (id: string) => void
  /** Who the view was about before, to go back to. */
  previous?: Person
  onBack: () => void
  isSelected: boolean
  onSelect: (id: string) => void
  /** Left out when the family can't be changed. */
  onAddParent?: (childId: string) => void
  onShowWhole: () => void
}

/** One person with their closest family around them, for screens too narrow for a whole tree. */
export function NearView({ family, centre, onCentre, previous, onBack, isSelected, onSelect, onAddParent, onShowWhole }: NearViewProps) {
  const { parents, siblings, groups } = useMemo(() => relativesOf(family, centre.id), [family, centre])
  const canAddParent = onAddParent && parents.filter(({ link }) => link.kind === 'birth' || link.kind === 'adoptive').length < 2
  const viewRef = useRef<HTMLDivElement>(null)
  // Not returned: newer browsers give back a promise, which React would take for a clean-up.
  useEffect(() => void viewRef.current!.scrollTo(0, 0), [centre.id])

  const card = (person: Person, note?: string) => (
    <li key={person.id}>
      <button type="button" className="near-card" aria-label={[fullName(person), note, lifeYears(person)].filter(Boolean).join(', ')} onClick={() => onCentre(person.id)}>
        <PersonPortrait person={person} />
        <strong>{shortName(person)}</strong>
        {note && <span>{note}</span>}
      </button>
    </li>
  )
  const row = (label: string, children: ReactNode) => <ul className="near-row" aria-label={label}>{children}</ul>

  return (
    <section className="near" aria-label="Family tree">
      <div className="near-scroll" ref={viewRef}>
        {(parents.length > 0 || canAddParent) && (
          <>
            {row('Parents', (
              <>
                {parents.map(({ person, link }) => card(person, KIND_NOTES[link.kind]))}
                {canAddParent && <li><button type="button" className="near-card near-add" onClick={() => onAddParent(centre.id)}><span className="near-gap" aria-hidden="true">+</span><strong>Add parent</strong></button></li>}
              </>
            ))}
            <span className="near-stem" />
          </>
        )}

        <button type="button" className="near-centre" aria-pressed={isSelected} onClick={() => onSelect(centre.id)}>
          <PersonPortrait person={centre} />
          <span>
            <strong>{fullName(centre)}</strong>
            <span>{lifeYears(centre)}</span>
            <span className="near-more">{isSelected ? 'Hide details' : 'Show details'}</span>
          </span>
        </button>

        {groups.map(({ partner, partnership, children }) => (
          <section key={partnership?.id ?? partner?.id ?? 'alone'} className="near-group">
            <span className="near-stem" data-ended={partnership?.ending && true} />
            {partner && (
              <button type="button" className="near-partner" onClick={() => onCentre(partner.id)}>
                <PersonPortrait person={partner} />
                <span>
                  <strong>{fullName(partner)}</strong>
                  <span>{partnership ? partnershipNote(partnership) : 'Other parent'}</span>
                </span>
              </button>
            )}
            {children.length > 0 && (
              <>
                {partner && <span className="near-stem" />}
                {row(partner ? `Children with ${shortName(partner)}` : 'Children', children.map(({ person, link }) => card(person, KIND_NOTES[link.kind])))}
              </>
            )}
          </section>
        ))}

        {siblings.length > 0 && (
          <section className="near-siblings">
            <h2>Brothers and sisters</h2>
            {row('Brothers and sisters', siblings.map(({ person, isHalf }) => card(person, isHalf ? 'Half' : '')))}
          </section>
        )}
      </div>
      <footer className="tree-bar">
        {previous ? <button type="button" className="link-button" onClick={onBack}>Back to {shortName(previous)}</button> : <p>Tap anyone to move to them</p>}
        <button type="button" className="link-button" onClick={onShowWhole}>Whole tree</button>
      </footer>
    </section>
  )
}
