import { type CSSProperties, type PointerEvent, type ReactNode, useMemo, useRef, useState } from 'react'
import { PersonPortrait } from '../avatar/PersonPortrait.tsx'
import { colourNames, OTHER_COLOUR } from '../family/colours.ts'
import { fullName, lifeYears } from '../family/people.ts'
import type { Family, Person } from '../family/types.ts'
import { shortName } from '../family/words.ts'
import { useTreeZoom } from '../tree/useTreeZoom.ts'
import { ZoomControls } from '../tree/ZoomControls.tsx'
import { PersonSelect } from './PersonSelect.tsx'
import { usePhone } from './usePhone.ts'
import { layoutWeb, linksIn, MAX_IN_WEB, NODE_SIZE, NODE_WIDTH, peopleAround, type WebLayout, type WebLink } from './webLayout.ts'

interface WebViewProps {
  family: Family
  /** Who a large family is shown around. Left out, whoever has the most links. */
  centreId?: string
  onCentre: (id: string) => void
  selectedId?: string
  onSelect: (id: string) => void
}

/** The family as people joined by lines. A large one shows only the people around someone. */
export function WebView({ family, centreId, onCentre, selectedId, onSelect }: WebViewProps) {
  const isPhone = usePhone()
  const isLarge = family.people.length > MAX_IN_WEB
  const best = useMemo(() => {
    const counts = new Map<string, Set<string>>(family.people.map(({ id }) => [id, new Set()]))
    for (const { ends: [a, b] } of linksIn(family)) {
      counts.get(a)!.add(b)
      counts.get(b)!.add(a)
    }
    return family.people.map((person) => ({ person, count: counts.get(person.id)!.size })).reduce((most, next) => (next.count > most.count ? next : most))
  }, [family])
  const centre = family.people.find(({ id }) => id === centreId) ?? best.person
  const shown = useMemo(() => (isLarge ? peopleAround(family, centre.id) : family), [family, centre, isLarge])
  const layout = useMemo(() => layoutWeb(shown, isPhone), [shown, isPhone])
  const colours = useMemo(() => colourNames(shown), [shown])

  return (
    <section className="view web" aria-label="Web of people">
      <div className="view-bar">
        {isLarge ? (
          <>
            <PersonSelect label="Around" people={family.people} value={centre.id} onChange={onCentre} />
            <p>The {shown.people.length} closest of {family.people.length} people</p>
          </>
        ) : (
          <p>{best.count > 1 && <><strong>{shortName(best.person)}</strong> is linked to {best.count} people, more than anyone else. </>}Drag anyone to move them.</p>
        )}
      </div>
      <WebCanvas
        // Moved people go back to their places when others are shown.
        key={`${isPhone} ${shown.people.map(({ id }) => id).join()}`}
        layout={layout}
        colours={colours}
        focusId={isLarge ? centre.id : undefined}
        selectedId={selectedId}
        onSelect={onSelect}
        legend={
          <>
            {[...colours].map(([name, colour]) => <span key={name}><i className="web-name" style={{ borderColor: colour }} />{name}</span>)}
            {shown.people.some(({ familyName }) => !colours.has(familyName)) && <span><i className="web-name" style={{ borderColor: OTHER_COLOUR }} />Others</span>}
            {([['couple', 'Together'], ['ended', 'Apart'], ['birth', 'Parent and child'], ['other', 'Adoptive, step or foster']] as const)
              .filter(([kind]) => layout.links.some((link) => link.kind === kind))
              .map(([kind, label]) => <span key={kind}><svg width="34" height="10" aria-hidden="true"><LinkLine kind={kind} from={{ x: 0, y: 5 }} to={{ x: 34, y: 5 }} /></svg>{label}</span>)}
          </>
        }
      />
    </section>
  )
}

interface Point {
  x: number
  y: number
}

function LinkLine({ kind, from, to, isSelected }: { kind: WebLink['kind']; from: Point; to: Point; isSelected?: boolean }) {
  const line = { x1: from.x, y1: from.y, x2: to.x, y2: to.y }
  return (
    <g className="web-link" data-kind={kind} data-selected={isSelected || undefined}>
      <line {...line} />
      {/* A thin gap down the middle turns one thick line into two. */}
      {kind === 'couple' && <line {...line} className="web-gap" />}
    </g>
  )
}

interface WebCanvasProps {
  layout: WebLayout
  colours: Map<string, string>
  focusId?: string
  selectedId?: string
  onSelect: (id: string) => void
  legend: ReactNode
}

function WebCanvas({ layout, colours, focusId, selectedId, onSelect, legend }: WebCanvasProps) {
  const viewportRef = useRef<HTMLDivElement>(null)
  const contentRef = useRef<HTMLDivElement>(null)
  const [moved, setMoved] = useState<Record<string, Point>>({})
  const { percent, zoomBy, showAll } = useTreeZoom(viewportRef, contentRef, layout, 'web', focusId ?? selectedId)

  const places = new Map(layout.people.map(({ person, x, y }) => [person.id, moved[person.id] ?? { x, y }]))
  const middle = (id: string) => {
    const { x, y } = places.get(id)!
    return { x: x + NODE_WIDTH / 2, y: y + NODE_SIZE / 2 }
  }
  const links = layout.links.map((link) => ({ ...link, isSelected: selectedId !== undefined && link.ends.includes(selectedId) }))

  return (
    <>
      <div className="tree-viewport" ref={viewportRef}>
        <div className="tree-content" ref={contentRef} style={{ width: layout.width, height: layout.height }}>
          <svg className="web-lines" width={layout.width} height={layout.height} aria-hidden="true">
            {links.sort((a, b) => Number(a.isSelected) - Number(b.isSelected)).map(({ id, ends, kind, isSelected }) => (
              <LinkLine key={id} kind={kind} from={middle(ends[0])} to={middle(ends[1])} isSelected={isSelected} />
            ))}
          </svg>
          {layout.people.map(({ person }) => (
            <WebPerson
              key={person.id}
              person={person}
              place={places.get(person.id)!}
              colour={colours.get(person.familyName) ?? OTHER_COLOUR}
              isSelected={person.id === selectedId}
              onSelect={onSelect}
              onMove={(place) => setMoved((current) => ({ ...current, [person.id]: place }))}
            />
          ))}
        </div>
      </div>
      <footer className="tree-bar">
        <div className="web-legend">{legend}</div>
        <ZoomControls percent={percent} zoomBy={zoomBy} showAll={showAll} />
      </footer>
    </>
  )
}

interface WebPersonProps {
  person: Person
  place: Point
  colour: string
  isSelected: boolean
  onSelect: (id: string) => void
  onMove: (place: Point) => void
}

/** Pointers move a little during a click, so this many pixels do not count as dragging. */
const STILL = 5

function WebPerson({ person, place, colour, isSelected, onSelect, onMove }: WebPersonProps) {
  const drag = useRef<{ x: number; y: number; place: Point; scale: number; hasMoved: boolean }>(undefined)

  const start = (event: PointerEvent<HTMLButtonElement>) => {
    if (event.button !== 0) return
    const button = event.currentTarget
    button.setPointerCapture(event.pointerId)
    drag.current = { x: event.clientX, y: event.clientY, place, scale: button.getBoundingClientRect().width / button.offsetWidth, hasMoved: false }
  }
  const move = (event: PointerEvent) => {
    const from = drag.current
    if (!from || !event.buttons) return
    const [dx, dy] = [event.clientX - from.x, event.clientY - from.y]
    if (!from.hasMoved && Math.hypot(dx, dy) < STILL) return
    from.hasMoved = true
    onMove({ x: from.place.x + dx / from.scale, y: from.place.y + dy / from.scale })
  }

  return (
    <button
      type="button"
      className="web-person"
      data-person={person.id}
      data-draggable
      style={{ left: place.x, top: place.y, '--family': colour } as CSSProperties}
      aria-pressed={isSelected}
      aria-label={[fullName(person), lifeYears(person)].filter(Boolean).join(', ')}
      onPointerDown={start}
      onPointerMove={move}
      onClick={() => {
        const wasDragged = drag.current?.hasMoved
        drag.current = undefined
        if (!wasDragged) onSelect(person.id)
      }}
    >
      <PersonPortrait person={person} />
      <strong>{shortName(person)}</strong>
    </button>
  )
}
