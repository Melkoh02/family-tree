import type { ParentKind } from '../../family/types.ts'
import { type Blocks, centreOf, type Hop } from './blocks.ts'
import * as m from './metrics.ts'
import type { Union } from './unions.ts'

export interface Segment {
  x1: number
  y1: number
  x2: number
  y2: number
  dashed: boolean
  unionId: string
  /** Children this piece of line leads to. */
  childIds: string[]
}

export interface TreeLabel {
  x: number
  y: number
  text: string
  unionId: string
  /** Stands on the line between two partners, so `y` is its bottom. Anywhere else, `y` is its middle. */
  isBetweenPartners?: boolean
}

export interface Routes {
  rowTops: number[]
  height: number
  segments: Segment[]
  /** Where a vertical line passes over a horizontal line of another family. */
  crossings: { x: number; y: number }[]
  labels: TreeLabel[]
}

interface Top {
  x: number
  /** Distance from the top of the row where the line starts. */
  startY: number
}

interface Bottom {
  x: number
  childId?: string
  dashed: boolean
  /** The person this line ends at, or nothing when it continues through the row. */
  arrivesAt?: string
  label?: string
}

/** Every line belonging to one union, or to one long line, in one gap between rows. */
interface Net {
  union: Union
  tops: Top[]
  bottoms: Bottom[]
  barDashed: boolean
  lane: number
}

const KIND_LABELS: Record<ParentKind, string> = { birth: '', adoptive: 'Adopted', step: 'Step-parent', foster: 'Fostered' }

export function describeUnion({ partnership }: Union): string {
  if (!partnership) return ''
  const { ending, endYear, startYear, type } = partnership
  if (ending) return [ending === 'divorced' ? 'Divorced' : 'Separated', endYear].filter(Boolean).join(' ')
  return [type === 'married' ? 'Married' : 'Partners', startYear].filter(Boolean).join(' ')
}

const spread = (index: number, count: number, gap: number) => (index - (count - 1) / 2) * gap
const span = (net: Net) => {
  const xs = [...net.tops, ...net.bottoms].map((end) => end.x)
  return [Math.min(...xs), Math.max(...xs)] as const
}
const hasBar = (net: Net) => span(net)[1] - span(net)[0] > 0.5

/** Puts bars that overlap in separate lanes, so lines of different families never run on top of each other. */
function assignLanes(nets: Net[]): number {
  const bars = nets.filter(hasBar)
  const overlaps = (a: Net, b: Net) => {
    const [aMin, aMax] = span(a)
    const [bMin, bMax] = span(b)
    return aMin < bMax + 12 && bMin < aMax + 12
  }
  /** `a` comes down where `b` goes on down: `a` has to end above the point where `b` starts. */
  const mustBeAbove = (a: Net, b: Net) =>
    a.tops.some((top) => b.bottoms.some((bottom) => Math.abs(top.x - bottom.x) < m.LINE_CLEARANCE))
  const crossingsIfAbove = (a: Net, b: Net) => {
    const [aMin, aMax] = span(a)
    const [bMin, bMax] = span(b)
    return (
      a.bottoms.filter((bottom) => bottom.x > bMin && bottom.x < bMax).length +
      b.tops.filter((top) => top.x > aMin && top.x < aMax).length
    )
  }

  const remaining = new Set(bars)
  const placed: Net[] = []
  while (remaining.size > 0) {
    let best: Net | undefined
    let bestCost = Infinity
    for (const net of remaining) {
      let cost = 0
      for (const other of remaining) {
        if (other === net || !overlaps(net, other)) continue
        if (mustBeAbove(other, net)) cost += 10_000
        cost += crossingsIfAbove(net, other) - crossingsIfAbove(other, net)
      }
      if (cost < bestCost) {
        bestCost = cost
        best = net
      }
    }
    const net = best!
    remaining.delete(net)
    // Two lines that each have to be above the other: move the ends of one sideways along their cards.
    if (bestCost >= 5_000)
      for (const other of remaining)
        for (const top of other.tops)
          for (const bottom of net.bottoms)
            if (Math.abs(top.x - bottom.x) < m.LINE_CLEARANCE) bottom.x = top.x + (bottom.x < top.x ? -1 : 1) * m.LINE_CLEARANCE * 1.5
    net.lane = Math.max(-1, ...placed.filter((other) => overlaps(net, other)).map((other) => other.lane)) + 1
    placed.push(net)
  }
  return Math.max(-1, ...bars.map((net) => net.lane)) + 1
}

function buildNets({ blockOf, hops, rows }: Blocks) {
  const centre = (item: string) => centreOf(blockOf, item)
  const labels: { x: number; row: number; text: string; unionId: string; beside: boolean }[] = []
  const partnerLines: { row: number; x1: number; x2: number; union: Union }[] = []

  const grouped = new Map<string, Hop[]>()
  for (const hop of hops) {
    const key = `${hop.union.id}|${hop.row}|${hop.from.join()}`
    grouped.set(key, [...(grouped.get(key) ?? []), hop])
  }

  const netsByRow: Net[][] = rows.map(() => [])
  const leavingCard = new Map<string, { top: Top; towards: number; label?: string; unionId: string; row: number }[]>()
  const arriving = new Map<string, { bottom: Bottom; from: number }[]>()

  for (const group of grouped.values()) {
    const { union, row, from } = group[0]
    const isEnded = union.partnership?.ending !== undefined
    const net: Net = { union, tops: [], bottoms: [], barDashed: isEnded, lane: 0 }
    const isUnionItself = from.length === union.parentIds.length && !group[0].to?.startsWith(`${union.id}/${from[0]}/`)
    const [a, b] = [...from].sort((p, q) => centre(p) - centre(q))
    const block = blockOf.get(a)!
    const areNeighbours = b !== undefined && blockOf.get(b) === block && Math.abs(block.items.indexOf(a) - block.items.indexOf(b)) === 1
    const text = isUnionItself ? describeUnion(union) : ''
    const middle = from.reduce((sum, item) => sum + centre(item), 0) / from.length

    if (areNeighbours) {
      partnerLines.push({ row, x1: centre(a) + m.CARD_WIDTH / 2, x2: centre(b) - m.CARD_WIDTH / 2, union })
      if (text) labels.push({ x: middle, row, text, unionId: union.id, beside: true })
      if (group[0].to !== undefined) net.tops.push({ x: middle, startY: m.PARTNER_LINE_Y })
    } else {
      // The label goes under whichever partner has fewer other relationships.
      const labelled = from.find((item) => blockOf.get(item)!.items[0] === item || blockOf.get(item)!.items.at(-1) === item) ?? a
      for (const item of from) {
        const isPassage = blockOf.get(item)!.isPassage
        const top = { x: centre(item), startY: isPassage ? 0 : m.CARD_HEIGHT }
        net.tops.push(top)
        if (isPassage) continue
        const towards = from.length > 1 ? middle : (group.reduce((sum, hop) => sum + centre(hop.to!), 0) / group.length)
        const entry = { top, towards, label: item === labelled ? text : undefined, unionId: union.id, row }
        leavingCard.set(item, [...(leavingCard.get(item) ?? []), entry])
      }
    }
    for (const { to, childId } of group) {
      if (to === undefined) continue
      const isPassage = blockOf.get(to)!.isPassage
      const child = union.children.find((other) => other.id === childId)
      const kind = child?.kind ?? 'birth'
      const bottom: Bottom = {
        x: centre(to),
        childId,
        dashed: child ? kind !== 'birth' : isEnded,
        arrivesAt: isPassage ? undefined : to,
        label: isPassage || !KIND_LABELS[kind] ? undefined : [KIND_LABELS[kind], child?.startYear].filter(Boolean).join(' '),
      }
      net.bottoms.push(bottom)
      if (!isPassage) arriving.set(to, [...(arriving.get(to) ?? []), { bottom, from: middle }])
    }
    if (net.tops.length > 0) netsByRow[row].push(net)
  }

  // Several lines meeting one card get their own places along its edge.
  for (const entries of leavingCard.values()) {
    entries.sort((a, b) => a.towards - b.towards)
    entries.forEach(({ top, label, unionId, row }, i) => {
      top.x += spread(i, entries.length, m.PARENT_PORT_GAP)
      if (label) labels.push({ x: top.x, row, text: label, unionId, beside: false })
    })
  }
  const labelLevel = new Map<Bottom, number>()
  for (const entries of arriving.values()) {
    entries.sort((a, b) => a.from - b.from)
    const gap = entries.length === 2 ? 60 : 84 / Math.max(1, entries.length - 1)
    entries.forEach(({ bottom, from }, i) => {
      if (entries.length > 1) bottom.x += spread(i, entries.length, gap)
      // An almost straight line becomes straight.
      else if (Math.abs(from - bottom.x) < 10) bottom.x = from
    })
    entries.filter(({ bottom }) => bottom.label).forEach(({ bottom }, i) => labelLevel.set(bottom, entries.length > 2 ? i : 0))
  }
  return { netsByRow, partnerLines, labels, labelLevel }
}

/** Turns arranged blocks into lines and labels, giving each gap between rows the height it needs. */
export function routeLines(blocks: Blocks): Routes {
  const { netsByRow, partnerLines, labels: unionLabels, labelLevel } = buildNets(blocks)
  const segments: Segment[] = []
  const crossings: Routes['crossings'] = []
  const labels: TreeLabel[] = []
  const rowTops: number[] = []

  let top = 0
  netsByRow.forEach((nets, row) => {
    rowTops.push(top)
    const lanes = assignLanes(nets)
    const firstLane = top + m.CARD_HEIGHT + m.UNION_LABEL_ZONE
    const levels = nets.flatMap((net) => net.bottoms).filter((bottom) => bottom.label).map((bottom) => labelLevel.get(bottom)! + 1)
    const nextTop = firstLane + Math.max(0, lanes - 1) * m.LANE_HEIGHT + Math.max(0, ...levels) * m.CHILD_LABEL_HEIGHT + m.CHILD_ZONE

    for (const { x1, x2, union } of partnerLines.filter((line) => line.row === row)) {
      const y = top + m.PARTNER_LINE_Y
      const childIds = union.children.map((child) => child.id)
      segments.push({ x1, y1: y, x2, y2: y, dashed: union.partnership?.ending !== undefined, unionId: union.id, childIds })
    }

    const bars: { net: Net; min: number; max: number; y: number }[] = []
    const verticals: { net: Net; x: number; y1: number; y2: number }[] = []
    for (const net of nets) {
      const y = firstLane + net.lane * m.LANE_HEIGHT
      const childIds = net.bottoms.flatMap((bottom) => bottom.childId ?? [])
      const add = (x1: number, y1: number, x2: number, y2: number, dashed: boolean, ids: string[]) =>
        segments.push({ x1, y1, x2, y2, dashed, unionId: net.union.id, childIds: ids })

      for (const { x, startY } of net.tops) {
        add(x, top + startY, x, y, startY === m.CARD_HEIGHT && net.tops.length > 1 && net.barDashed, childIds)
        verticals.push({ net, x, y1: top + startY, y2: y })
      }
      for (const { x, dashed, childId, label } of net.bottoms) {
        add(x, y, x, nextTop, dashed, childId ? [childId] : [])
        verticals.push({ net, x, y1: y, y2: nextTop })
        if (label) {
          const level = labelLevel.get(net.bottoms.find((bottom) => bottom.x === x && bottom.label === label)!)!
          labels.push({ x, y: nextTop - 10 - m.CHILD_LABEL_HEIGHT * (level + 0.5), text: label, unionId: net.union.id })
        }
      }
      if (!hasBar(net)) continue

      const [min, max] = span(net)
      bars.push({ net, min, max, y })
      const topMin = Math.min(...net.tops.map((end) => end.x))
      const topMax = Math.max(...net.tops.map((end) => end.x))
      const stops = [...new Set([...net.tops, ...net.bottoms].map((end) => end.x))].sort((a, b) => a - b)
      for (let i = 0; i + 1 < stops.length; i++) {
        const [from, to] = [stops[i], stops[i + 1]]
        const served = to <= topMin ? net.bottoms.filter((end) => end.x <= from) : from >= topMax ? net.bottoms.filter((end) => end.x >= to) : undefined
        add(from, y, to, y, served ? served.every((end) => end.dashed) : net.barDashed, served ? served.flatMap((end) => end.childId ?? []) : childIds)
      }
    }
    for (const bar of bars)
      for (const { net, x, y1, y2 } of verticals)
        if (net !== bar.net && x > bar.min + 0.5 && x < bar.max - 0.5 && y1 < bar.y && y2 > bar.y) crossings.push({ x, y: bar.y })

    for (const label of unionLabels.filter((entry) => entry.row === row)) {
      const y = label.beside ? top + m.PARTNER_LINE_Y - 6 : top + m.CARD_HEIGHT + 18
      labels.push({ x: label.x, y, text: label.text, unionId: label.unionId, isBetweenPartners: label.beside })
    }
    top = row === netsByRow.length - 1 && nets.length === 0 ? top + m.CARD_HEIGHT : nextTop
  })

  // Lines that pass through a row without stopping.
  for (const [row, rowBlocks] of blocks.rows.entries())
    for (const block of rowBlocks) {
      if (!block.isPassage) continue
      const hop = blocks.hops.find((other) => other.to === block.items[0])!
      const child = hop.union.children.find((other) => other.id === hop.childId)
      const x = centreOf(blocks.blockOf, block.items[0])
      const dashed = child ? child.kind !== 'birth' : hop.union.partnership?.ending !== undefined
      segments.push({ x1: x, y1: rowTops[row], x2: x, y2: rowTops[row] + m.CARD_HEIGHT, dashed, unionId: hop.union.id, childIds: child ? [child.id] : hop.union.children.map((other) => other.id) })
    }
  return { rowTops, height: top, segments, crossings, labels }
}
