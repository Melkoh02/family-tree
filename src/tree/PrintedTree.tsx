import { useEffect } from 'react'
import { createPortal } from 'react-dom'
import type { TreeLayout } from './layout/index.ts'
import { PersonCard } from './PersonCard.tsx'
import { TreeLines } from './TreeLines.tsx'

/** Room for the tree on a landscape page, which fits on both A4 and Letter paper. */
const PAGE = { width: 960, height: 600 }

/** The whole tree on one page, only for the printer. Opens the print window, and is gone after it closes. */
export function PrintedTree({ title, layout, onDone }: { title: string; layout: TreeLayout; onDone: () => void }) {
  useEffect(() => {
    addEventListener('afterprint', onDone)
    // Lets the page draw first. In a timer, because the print window stops everything until it closes.
    const timer = setTimeout(() => print())
    return () => {
      clearTimeout(timer)
      removeEventListener('afterprint', onDone)
    }
  }, [onDone])

  const scale = Math.min(1, PAGE.width / layout.width, PAGE.height / layout.height)
  return createPortal(
    <div className="printed-tree" aria-hidden="true">
      <h1>{title}</h1>
      <div style={{ width: layout.width * scale, height: layout.height * scale }}>
        <div className="tree-content" data-detail="full" style={{ width: layout.width, height: layout.height, transform: `scale(${scale})` }}>
          <TreeLines layout={layout} />
          {layout.labels.map(({ x, y, text, unionId, isBetweenPartners }) => (
            <span key={`${unionId}-${x}-${y}`} className="line-label" data-narrow={isBetweenPartners || undefined} style={{ left: x, top: y }}>{text}</span>
          ))}
          {layout.people.map((placed) => <PersonCard key={placed.person.id} placed={placed} isSelected={false} isYou={false} onSelect={() => {}} />)}
        </div>
      </div>
    </div>,
    document.body,
  )
}
