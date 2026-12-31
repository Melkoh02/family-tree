import { useMemo, useState } from 'react'
import { PersonPortrait } from '../avatar/PersonPortrait.tsx'
import { fullName } from '../family/people.ts'
import { createRelationshipFinder, relationshipSentence } from '../family/relationship.ts'
import type { Family, Person } from '../family/types.ts'
import { shortName } from '../family/words.ts'
import { layoutPath, type PlacedStep } from './pathLayout.ts'
import { PersonSelect } from './PersonSelect.tsx'

interface RelatedViewProps {
  family: Family
  /** Who to start with. */
  firstId?: string
  secondId?: string
  selectedId?: string
  onSelect: (id: string) => void
}

const COLUMN = 116
const ROW = 158
const PORTRAIT = 72

export function RelatedView({ family, firstId, secondId, selectedId, onSelect }: RelatedViewProps) {
  const [ids, setIds] = useState([firstId ?? '', secondId ?? ''])
  const [first, second] = ids.map((id) => family.people.find((person) => person.id === id))
  const finder = useMemo(() => createRelationshipFinder(family), [family])

  return (
    <section className="view related" aria-label="How are they related?">
      <div className="related-question">
        <PersonSelect label="How is" people={family.people} value={first?.id ?? ''} placeholder="Choose someone" onChange={(id) => setIds([id, ids[1]])} />
        <PersonSelect label="related to" people={family.people} value={second?.id ?? ''} placeholder="Choose someone" onChange={(id) => setIds([ids[0], id])} />
        <div role="status">{first && second && <Answer finder={finder} first={first} second={second} />}</div>
      </div>
      {first && second && first !== second && <Path steps={layoutPath(finder(first.id, second.id).path)} finder={finder} selectedId={selectedId} onSelect={onSelect} />}
    </section>
  )
}

type Finder = ReturnType<typeof createRelationshipFinder>

function Answer({ finder, first, second }: { finder: Finder; first: Person; second: Person }) {
  if (first === second) return <p>That’s the same person twice.</p>
  const relationship = finder(first.id, second.id)
  const other = finder(second.id, first.id)
  return (
    <>
      <h2>{relationshipSentence(first, second, relationship)}</h2>
      {relationship.detail && <p>{relationship.detail}</p>}
      {other.term && other.term !== relationship.term && <p className="hint">The other way round, {relationshipSentence(second, first, other)}.</p>}
    </>
  )
}

/** The people between the two, with parents above children. */
function Path({ steps, finder, selectedId, onSelect }: { steps: PlacedStep[]; finder: Finder; selectedId?: string; onSelect: (id: string) => void }) {
  if (steps.length === 0) return null
  const start = steps[0].person
  const columns = Math.max(...steps.map(({ column }) => column)) + 1
  const rows = Math.max(...steps.map(({ row }) => row)) + 1
  const x = ({ column }: PlacedStep) => column * COLUMN + COLUMN / 2
  const y = ({ row }: PlacedStep) => row * ROW + PORTRAIT / 2

  // Lines turn beside the person where the way turns, and run behind the names, which hide them.
  const lines = steps.slice(1).map((step, i) => {
    const from = steps[i]
    const turnsAtStep = steps[i + 2] && steps[i + 2].column !== step.column
    return step.via === 'partner' || turnsAtStep ? `M${x(from)} ${y(from)}V${y(step)}H${x(step)}` : `M${x(from)} ${y(from)}H${x(step)}V${y(step)}`
  })

  return (
    <div className="related-scroll">
      <div className="related-path" style={{ width: columns * COLUMN, height: rows * ROW }}>
        <svg width={columns * COLUMN} height={rows * ROW} aria-hidden="true"><path d={lines.join('')} /></svg>
        {steps.map((step, i) => {
          const { person, partner } = step
          const note = i > 0 && i < steps.length - 1 ? finder(person.id, start.id).term : undefined
          return (
            <div key={person.id} className="related-step" data-end={i === 0 || i === steps.length - 1 || undefined} style={{ left: step.column * COLUMN, top: step.row * ROW }}>
              <span className="related-portraits">
                {[person, partner].map((shown) => shown && (
                  <button key={shown.id} type="button" aria-label={fullName(shown)} aria-pressed={shown.id === selectedId} onClick={() => onSelect(shown.id)}><PersonPortrait person={shown} /></button>
                ))}
              </span>
              <span className="related-name">
                <strong>{partner ? `${shortName(person)} and ${shortName(partner)}` : shortName(person)}</strong>
                {note && !partner && <span>{shortName(start)}’s {note}</span>}
              </span>
            </div>
          )
        })}
      </div>
    </div>
  )
}
