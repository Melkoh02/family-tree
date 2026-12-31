import { type Ref, useCallback, useImperativeHandle, useMemo, useRef, useState } from 'react'
import type { Family } from '../family/types.ts'
import { layoutTree } from './layout/index.ts'
import { PersonCard } from './PersonCard.tsx'
import { PrintedTree } from './PrintedTree.tsx'
import { TreeLines } from './TreeLines.tsx'
import { useTreeZoom } from './useTreeZoom.ts'
import { ZoomControls } from './ZoomControls.tsx'
import './tree.css'

export interface TreeViewHandle {
  showPerson: (id: string) => void
}

interface TreeViewProps {
  family: Family
  /** Above the tree when it is printed. */
  title: string
  /** Changes when a different tree or part of it is opened, which resets the view. */
  viewKey: string
  selectedId?: string
  /** The person using the app, whose card says so. */
  selfId?: string
  onSelect: (id: string) => void
  /** On phones, goes back to seeing one person at a time. */
  onShowNear?: () => void
  ref?: Ref<TreeViewHandle>
}

const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`

export function TreeView({ family, title, viewKey, selectedId, selfId, onSelect, onShowNear, ref }: TreeViewProps) {
  const layout = useMemo(() => layoutTree(family), [family])
  const [isPrinting, setIsPrinting] = useState(false)
  const stopPrinting = useCallback(() => setIsPrinting(false), [])
  const viewportRef = useRef<HTMLDivElement>(null)
  const contentRef = useRef<HTMLDivElement>(null)
  const { percent, zoomBy, showAll, showPerson } = useTreeZoom(viewportRef, contentRef, layout, viewKey, selectedId)
  useImperativeHandle(ref, () => ({ showPerson }), [showPerson])

  return (
    <section className="tree" aria-label="Family tree">
      <div className="tree-viewport" ref={viewportRef}>
        <div className="tree-content" ref={contentRef} style={{ width: layout.width, height: layout.height }}>
          <TreeLines layout={layout} selectedId={selectedId} />
          {layout.labels.map(({ x, y, text, unionId, isBetweenPartners }) => (
            <span key={`${unionId}-${x}-${y}`} className="line-label" data-narrow={isBetweenPartners || undefined} style={{ left: x, top: y }}>
              {text}
            </span>
          ))}
          {layout.people.map((placed) => (
            <PersonCard key={placed.person.id} placed={placed} isSelected={placed.person.id === selectedId} isYou={placed.person.id === selfId} onSelect={onSelect} />
          ))}
        </div>
      </div>
      <footer className="tree-bar">
        <p>
          {plural(layout.people.length, 'person', 'people')}, {plural(layout.generationCount, 'generation', 'generations')}
        </p>
        {onShowNear && <button type="button" className="link-button" onClick={onShowNear}>One at a time</button>}
        <button type="button" className="link-button tree-print" onClick={() => setIsPrinting(true)}>Print</button>
        <ZoomControls percent={percent} zoomBy={zoomBy} showAll={showAll} />
      </footer>
      {isPrinting && <PrintedTree title={title} layout={layout} onDone={stopPrinting} />}
    </section>
  )
}
