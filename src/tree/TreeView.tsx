import { type Ref, useImperativeHandle, useMemo, useRef } from 'react'
import type { Family } from '../family/types.ts'
import { layoutTree } from './layout/index.ts'
import { PersonCard } from './PersonCard.tsx'
import { TreeLines } from './TreeLines.tsx'
import { useTreeZoom } from './useTreeZoom.ts'
import './tree.css'

export interface TreeViewHandle {
  showPerson: (id: string) => void
}

interface TreeViewProps {
  family: Family
  /** Changes when a different tree or part of it is opened, which resets the view. */
  viewKey: string
  selectedId?: string
  onSelect: (id: string) => void
  ref?: Ref<TreeViewHandle>
}

const plural = (count: number, one: string, many: string) => `${count} ${count === 1 ? one : many}`

export function TreeView({ family, viewKey, selectedId, onSelect, ref }: TreeViewProps) {
  const layout = useMemo(() => layoutTree(family), [family])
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
            <PersonCard key={placed.person.id} placed={placed} isSelected={placed.person.id === selectedId} onSelect={onSelect} />
          ))}
        </div>
      </div>
      <footer className="tree-bar">
        <p>
          {plural(layout.people.length, 'person', 'people')}, {plural(layout.generationCount, 'generation', 'generations')}
        </p>
        <div className="zoom-controls">
          <button type="button" onClick={() => zoomBy(1 / 1.4)} aria-label="Zoom out">−</button>
          <output aria-label="Zoom level">{percent}%</output>
          <button type="button" onClick={() => zoomBy(1.4)} aria-label="Zoom in">+</button>
          <button type="button" onClick={showAll}>Show all</button>
        </div>
      </footer>
    </section>
  )
}
