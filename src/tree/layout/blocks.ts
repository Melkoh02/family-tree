import { CARD_GAP, CARD_WIDTH, PARTNER_GAP, PASSAGE_WIDTH } from './metrics.ts'
import type { Union } from './unions.ts'

/** People who must stay next to each other in a row, or a passage for a line crossing the row. */
export interface Block {
  row: number
  items: string[]
  isPassage: boolean
  /** Centre of each item, measured from the left edge of the block. */
  centres: Map<string, number>
  width: number
  left: number
}

/** Something in one row joined to something in the next. The upper end is the middle of `from`. */
export interface Link {
  from: string[]
  to: string
}

/** A step of a line's way through one gap between rows. */
export interface Hop {
  union: Union
  /** Row above the gap. */
  row: number
  from: string[]
  to?: string
  childId?: string
}

export interface Blocks {
  rows: Block[][]
  blockOf: Map<string, Block>
  links: Link[]
  hops: Hop[]
}

export const centreOf = (blockOf: Map<string, Block>, item: string) => {
  const block = blockOf.get(item)!
  return block.left + block.centres.get(item)!
}

const pairKey = (a: string, b: string) => (a < b ? `${a}+${b}` : `${b}+${a}`)

export function setItems(block: Block, items: string[], couples: Set<string>) {
  block.items = items
  block.centres = new Map()
  let x = 0
  items.forEach((item, index) => {
    const itemWidth = block.isPassage ? PASSAGE_WIDTH : CARD_WIDTH
    if (index > 0) x += couples.has(pairKey(items[index - 1], item)) ? PARTNER_GAP : CARD_GAP
    block.centres.set(item, x + itemWidth / 2)
    x += itemWidth
  })
  block.width = x
}

/**
 * Lines up everyone linked by partnerships. Someone with several partners stands between the latest
 * (on the right) and the one before (on the left); earlier partners stand further out.
 */
function linePartnersUp(start: string, partnersOf: Map<string, string[]>): string[] {
  const seen = new Set([start])
  const queue = [start]
  for (const id of queue)
    for (const partner of partnersOf.get(id) ?? [])
      if (!seen.has(partner)) {
        seen.add(partner)
        queue.push(partner)
      }
  const degree = (id: string) => partnersOf.get(id)?.length ?? 0
  const middle = queue.reduce((best, id) => (degree(id) > degree(best) ? id : best))

  const line = [middle]
  const placed = new Set(line)
  const takeLatest = (id: string) => {
    const partner = partnersOf.get(id)?.findLast((other) => !placed.has(other))
    if (partner) placed.add(partner)
    return partner
  }
  const extend = (side: 'left' | 'right') => {
    for (;;) {
      const next = takeLatest(side === 'right' ? line.at(-1)! : line[0])
      if (!next) return
      if (side === 'right') line.push(next)
      else line.unshift(next)
    }
  }
  extend('right')
  extend('left')
  while (line.length < queue.length) {
    const index = line.findIndex((id) => partnersOf.get(id)!.some((other) => !placed.has(other)))
    const next = takeLatest(line[index])!
    const side = index < line.length / 2 ? 'left' : 'right'
    if (side === 'right') line.push(next)
    else line.unshift(next)
    extend(side)
  }
  return line
}

/** Arranges people into blocks per row, in a sensible first order, and splits long lines into hops. */
export function buildBlocks(personIds: string[], unions: Union[], generations: Map<string, number>) {
  const row = (id: string) => generations.get(id)!
  const rows: Block[][] = Array.from({ length: Math.max(...generations.values()) + 1 }, () => [])
  const blockOf = new Map<string, Block>()

  const partnersOf = new Map<string, string[]>()
  const couples = new Set<string>()
  const byDate = [...unions].sort((a, b) => (a.partnership?.startYear ?? 0) - (b.partnership?.startYear ?? 0))
  for (const { parentIds } of byDate) {
    const [a, b] = parentIds
    if (!b || row(a) !== row(b)) continue
    couples.add(pairKey(a, b))
    partnersOf.set(a, [...(partnersOf.get(a) ?? []), b])
    partnersOf.set(b, [...(partnersOf.get(b) ?? []), a])
  }

  const unionsOfParent = new Map<string, Union[]>()
  const unionsOfChild = new Map<string, Union[]>()
  for (const union of unions) {
    for (const id of union.parentIds) unionsOfParent.set(id, [...(unionsOfParent.get(id) ?? []), union])
    for (const { id } of union.children) unionsOfChild.set(id, [...(unionsOfChild.get(id) ?? []), union])
  }

  // Walking the family depth first starts relatives close together.
  const place = (first: string) => {
    const stack = [first]
    while (stack.length > 0) {
      const id = stack.pop()!
      if (blockOf.has(id)) continue
      const block: Block = { row: row(id), items: [], isPassage: false, centres: new Map(), width: 0, left: 0 }
      setItems(block, linePartnersUp(id, partnersOf), couples)
      rows[block.row].push(block)
      for (const item of block.items) blockOf.set(item, block)
      const next = block.items.flatMap((item) => [
        ...(unionsOfParent.get(item) ?? []).flatMap((union) => union.children.map((child) => child.id)),
        ...(unionsOfChild.get(item) ?? []).flatMap((union) => union.parentIds),
      ])
      stack.push(...next.reverse())
    }
  }
  for (const id of [...personIds].sort((a, b) => row(a) - row(b))) place(id)

  const links: Link[] = []
  const hops: Hop[] = []
  const addPassage = (id: string, passageRow: number) => {
    const block: Block = { row: passageRow, items: [], isPassage: true, centres: new Map(), width: 0, left: 0 }
    setItems(block, [id], couples)
    rows[passageRow].push(block)
    blockOf.set(id, block)
    return id
  }
  for (const union of unions) {
    const unionRow = Math.max(...union.parentIds.map(row))
    // A parent in a higher row than the other reaches down to the lower one's row.
    const from = union.parentIds.map((parentId) => {
      let end = parentId
      for (let r = row(parentId); r < unionRow; r++) {
        const passage = addPassage(`${union.id}/${parentId}/${r + 1}`, r + 1)
        links.push({ from: [end], to: passage })
        hops.push({ union, row: r, from: [end], to: passage })
        end = passage
      }
      return end
    })
    if (union.children.length === 0) hops.push({ union, row: unionRow, from })
    for (const child of union.children) {
      let ends = from
      for (let r = unionRow; r < row(child.id); r++) {
        const isLast = r + 1 === row(child.id)
        const to = isLast ? child.id : addPassage(`${union.id}/${child.id}/${r + 1}`, r + 1)
        links.push({ from: ends, to })
        hops.push({ union, row: r, from: ends, to, childId: child.id })
        ends = [to]
      }
    }
  }
  return { blocks: { rows, blockOf, links, hops } satisfies Blocks, couples }
}
