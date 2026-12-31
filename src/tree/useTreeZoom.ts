import { select } from 'd3-selection'
import 'd3-transition'
import { zoom, type ZoomBehavior, zoomIdentity, type ZoomTransform } from 'd3-zoom'
import { type RefObject, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { TreeLayout } from './layout/index.ts'
import { CARD_HEIGHT, CARD_WIDTH } from './layout/metrics.ts'

/** What can be panned and zoomed: a tree, or anything else with people in places. */
type Area = Pick<TreeLayout, 'width' | 'height'> & { people: Pick<TreeLayout['people'][number], 'person' | 'x' | 'y'>[] }

const MAX_SCALE = 2
/** Below this, names on the cards are too small to read. */
const READABLE_SCALE = 0.3
const START_SCALE = 0.75
const EDGE = 200

function isInside(element: Element, container: Element): boolean {
  const [inner, outer] = [element.getBoundingClientRect(), container.getBoundingClientRect()]
  return inner.left >= outer.left && inner.right <= outer.right && inner.top >= outer.top && inner.bottom <= outer.bottom
}

const detailAt = (scale: number) => (scale >= 0.65 ? 'full' : scale >= READABLE_SCALE ? 'name' : 'portrait')
const duration = () => (matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 350)

/** Pans and zooms the tree by moving its element directly, so React does not render on every frame. */
export function useTreeZoom(viewportRef: RefObject<HTMLDivElement | null>, contentRef: RefObject<HTMLDivElement | null>, layout: Area, viewKey: string, focusId?: string) {
  const behaviour = useRef<ZoomBehavior<HTMLDivElement, unknown>>(null)
  const transform = useRef<ZoomTransform>(zoomIdentity)
  const [percent, setPercent] = useState(100)
  const focusRef = useRef(focusId)
  useLayoutEffect(() => {
    focusRef.current = focusId
  }, [focusId])

  const moveTo = useCallback((next: ZoomTransform, animate: boolean) => {
    const viewport = select(viewportRef.current!)
    if (animate && duration()) behaviour.current!.transform(viewport.transition().duration(duration()) as never, next)
    else behaviour.current!.transform(viewport, next)
  }, [viewportRef])

  const fitted = useCallback(() => {
    const { clientWidth, clientHeight } = viewportRef.current!
    const scale = Math.min(1, clientWidth / layout.width, clientHeight / layout.height)
    return zoomIdentity.translate((clientWidth - layout.width * scale) / 2, Math.max(0, (clientHeight - layout.height * scale) / 2)).scale(scale)
  }, [layout, viewportRef])

  const centredOn = useCallback((id: string, scale: number) => {
    const placed = layout.people.find(({ person }) => person.id === id)
    if (!placed) return undefined
    const { clientWidth, clientHeight } = viewportRef.current!
    return zoomIdentity
      .translate(clientWidth / 2 - (placed.x + CARD_WIDTH / 2) * scale, clientHeight / 2 - (placed.y + CARD_HEIGHT / 2) * scale)
      .scale(scale)
  }, [layout, viewportRef])

  useLayoutEffect(() => {
    const content = contentRef.current!
    const viewport = select(viewportRef.current!)
    behaviour.current = zoom<HTMLDivElement, unknown>()
      // Dragging someone who can be moved does not move everything else.
      .filter((event: MouseEvent) => (!event.ctrlKey || event.type === 'wheel') && !event.button && (event.type === 'wheel' || !(event.target as Element).closest('[data-draggable]')))
      .on('zoom', ({ transform: next }: { transform: ZoomTransform }) => {
        transform.current = next
        content.style.transform = `translate(${next.x}px, ${next.y}px) scale(${next.k})`
        const detail = detailAt(next.k)
        if (content.dataset.detail !== detail) content.dataset.detail = detail
      })
      .on('end', ({ transform: next }: { transform: ZoomTransform }) => {
        content.style.setProperty('--line-width', `${Math.min(12, Math.max(2, 1.5 / next.k))}px`)
        setPercent(Math.round(next.k * 100))
      })
    viewport.call(behaviour.current).on('dblclick.zoom', null)
    return () => {
      viewport.on('.zoom', null)
    }
  }, [contentRef, viewportRef])

  // Opening another tree starts whole if its names stay readable, and otherwise around one person.
  // Changes to the tree already open leave the view where it is.
  const openedKey = useRef<string>(null)
  useLayoutEffect(() => {
    const whole = fitted()
    behaviour.current!
      .scaleExtent([Math.min(whole.k, READABLE_SCALE) * 0.9, MAX_SCALE])
      .translateExtent([[-EDGE, -EDGE], [layout.width + EDGE, layout.height + EDGE]])
    if (openedKey.current === viewKey) return
    openedKey.current = viewKey
    const start = focusRef.current ?? layout.people[0]?.person.id
    moveTo(whole.k >= READABLE_SCALE || !start ? whole : (centredOn(start, START_SCALE) ?? whole), false)
  }, [layout, viewKey, fitted, centredOn, moveTo])

  // When the space for the tree changes, keep its middle in the middle, and the chosen person in view.
  useEffect(() => {
    const viewport = viewportRef.current!
    let [width, height] = [viewport.clientWidth, viewport.clientHeight]
    const observer = new ResizeObserver(() => {
      const [nextWidth, nextHeight] = [viewport.clientWidth, viewport.clientHeight]
      if (nextWidth === width && nextHeight === height) return
      const { x, y, k } = transform.current
      moveTo(zoomIdentity.translate(x + (nextWidth - width) / 2, y + (nextHeight - height) / 2).scale(k), false)
      ;[width, height] = [nextWidth, nextHeight]
      const chosen = focusRef.current && viewport.querySelector(`[data-person="${CSS.escape(focusRef.current)}"]`)
      const next = chosen && !isInside(chosen, viewport) && centredOn(focusRef.current!, k)
      if (next) moveTo(next, false)
    })
    observer.observe(viewport)
    return () => observer.disconnect()
  }, [viewportRef, centredOn, moveTo])

  // Moving with the keyboard brings the focused card into view.
  useEffect(() => {
    const viewport = viewportRef.current!
    const onFocus = (event: FocusEvent) => {
      const card = (event.target as Element).closest<HTMLElement>('[data-person]')
      viewport.scrollTo(0, 0)
      if (!card?.matches(':focus-visible')) return
      if (isInside(card, viewport)) return
      const next = centredOn(card.dataset.person!, transform.current.k)
      if (next) moveTo(next, true)
    }
    viewport.addEventListener('focusin', onFocus)
    return () => viewport.removeEventListener('focusin', onFocus)
  }, [viewportRef, centredOn, moveTo])

  const zoomBy = useCallback((factor: number) => {
    const viewport = select(viewportRef.current!)
    if (duration()) behaviour.current!.scaleBy(viewport.transition().duration(duration()) as never, factor)
    else behaviour.current!.scaleBy(viewport, factor)
  }, [viewportRef])
  const showAll = useCallback(() => moveTo(fitted(), true), [fitted, moveTo])
  const showPerson = useCallback((id: string) => {
    const next = centredOn(id, Math.max(START_SCALE, transform.current.k))
    if (next) moveTo(next, true)
  }, [centredOn, moveTo])

  return { percent, zoomBy, showAll, showPerson }
}
