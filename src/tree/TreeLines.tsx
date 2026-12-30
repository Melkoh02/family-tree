import { memo } from 'react'
import type { TreeLayout } from './layout/index.ts'
import type { Segment } from './layout/route.ts'

const isVertical = (segment: Segment) => segment.x1 === segment.x2
const toPath = (segments: Segment[]) => segments.map(({ x1, y1, x2, y2 }) => `M${x1} ${y1}L${x2} ${y2}`).join('')

/** Lines are merged into a few paths, so a large tree stays cheap to draw. */
function LinePaths({ segments, className }: { segments: Segment[]; className?: string }) {
  return (
    <>
      <path className={className} d={toPath(segments.filter((segment) => !segment.dashed))} />
      <path className={className} data-dashed d={toPath(segments.filter((segment) => segment.dashed))} />
    </>
  )
}

export const TreeLines = memo(function TreeLines({ layout, selectedId }: { layout: TreeLayout; selectedId?: string }) {
  const { segments, crossings, unionParents, width, height } = layout
  const selected = selectedId
    ? segments.filter(({ unionId, childIds }) => childIds.includes(selectedId) || unionParents.get(unionId)!.includes(selectedId))
    : []
  return (
    <svg className="lines" width={width} height={height} aria-hidden="true">
      <LinePaths segments={segments.filter((segment) => !isVertical(segment))} />
      <LinePaths segments={selected.filter((segment) => !isVertical(segment))} className="line-selected" />
      {/* A break in the horizontal line shows that the vertical one passes over it. */}
      <path className="line-break" d={crossings.map(({ x, y }) => `M${x} ${y - 5}V${y + 5}`).join('')} />
      <LinePaths segments={segments.filter(isVertical)} />
      <LinePaths segments={selected.filter(isVertical)} className="line-selected" />
    </svg>
  )
})
