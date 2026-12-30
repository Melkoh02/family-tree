import { type Block, type Blocks, centreOf, type Link, setItems } from './blocks.ts'
import { CARD_GAP } from './metrics.ts'

const SWEEPS = 24
const SETTLING_PASSES = 160

interface Ends {
  above: Link[]
  below: Link[]
}

/**
 * Moves the blocks of a row as close as possible to where they want to be without overlapping or
 * changing order (weighted isotonic regression).
 */
function settleRow(row: Block[], wanted: number[], weights: number[]) {
  const pools: { sum: number; weight: number; count: number }[] = []
  const offsets: number[] = []
  let offset = 0
  row.forEach((block, i) => {
    offsets.push(offset)
    pools.push({ sum: (wanted[i] - offset) * weights[i], weight: weights[i], count: 1 })
    offset += block.width + CARD_GAP
    while (pools.length > 1) {
      const last = pools[pools.length - 1]
      const previous = pools[pools.length - 2]
      if (previous.sum / previous.weight <= last.sum / last.weight) break
      pools.pop()
      previous.sum += last.sum
      previous.weight += last.weight
      previous.count += last.count
    }
  })
  let i = 0
  for (const pool of pools)
    for (let n = 0; n < pool.count; n++, i++) row[i].left = pool.sum / pool.weight + offsets[i]
}

/** Orders every row to avoid crossing lines, then finds horizontal positions that keep lines short. */
export function arrangeBlocks({ rows, blockOf, links }: Blocks, couples: Set<string>) {
  const upperX = (link: Link) => link.from.reduce((sum, item) => sum + centreOf(blockOf, item), 0) / link.from.length
  const lowerX = (link: Link) => centreOf(blockOf, link.to)

  const ends = new Map<Block, Ends>(rows.flat().map((block) => [block, { above: [], below: [] }]))
  const linksBelowRow: Link[][] = rows.map(() => [])
  for (const link of links) {
    ends.get(blockOf.get(link.to)!)!.above.push(link)
    for (const block of new Set(link.from.map((item) => blockOf.get(item)!))) ends.get(block)!.below.push(link)
    linksBelowRow[blockOf.get(link.from[0])!.row].push(link)
  }

  const averagePull = (block: Block, use: 'above' | 'below' | 'both') => {
    const { above, below } = ends.get(block)!
    const pulls = [
      ...(use === 'below' ? [] : above.map((link) => upperX(link) - lowerX(link))),
      ...(use === 'above' ? [] : below.map((link) => lowerX(link) - upperX(link))),
    ]
    const count = pulls.length
    return { pull: count ? pulls.reduce((sum, pull) => sum + pull, 0) / count : 0, count }
  }

  const countCrossings = () => {
    let crossings = 0
    for (const rowLinks of linksBelowRow) {
      const spans = rowLinks.map((link) => [upperX(link), lowerX(link)])
      for (let i = 0; i < spans.length; i++)
        for (let j = i + 1; j < spans.length; j++)
          if ((spans[i][0] - spans[j][0]) * (spans[i][1] - spans[j][1]) < 0) crossings++
    }
    return crossings
  }

  const place = (row: Block[], use: 'above' | 'below' | 'both') => {
    const pulls = row.map((block) => averagePull(block, use))
    settleRow(row, row.map((block, i) => block.left + pulls[i].pull), row.map((block, i) => (block.isPassage ? 4 : 1) * (pulls[i].count + 0.01)))
  }

  /** Crossings between the lines of two neighbours if `a` is to the left of `b`. */
  const crossingsInOrder = (a: Block, b: Block) => {
    let crossings = 0
    for (const [side, farEnd] of [['above', upperX], ['below', lowerX]] as const) {
      const bEnds = ends.get(b)![side].map(farEnd)
      for (const link of ends.get(a)![side]) {
        const aEnd = farEnd(link)
        for (const bEnd of bEnds) if (aEnd > bEnd + 0.01) crossings++
      }
    }
    return crossings
  }
  const swapNeighbours = (row: Block[]) => {
    for (let i = 0; i + 1 < row.length; i++) {
      const [a, b] = [row[i], row[i + 1]]
      if (crossingsInOrder(b, a) < crossingsInOrder(a, b)) [row[i], row[i + 1]] = [b, a]
    }
  }
  const crossingsInside = (block: Block) => {
    let crossings = 0
    const { above, below } = ends.get(block)!
    for (const group of [above, below])
      for (let i = 0; i < group.length; i++)
        for (let j = i + 1; j < group.length; j++)
          if ((upperX(group[i]) - upperX(group[j])) * (lowerX(group[i]) - lowerX(group[j])) < 0) crossings++
    return crossings
  }
  const flipIfBetter = (block: Block) => {
    if (block.items.length < 2) return
    const before = crossingsInside(block)
    if (before === 0) return
    setItems(block, [...block.items].reverse(), couples)
    if (crossingsInside(block) >= before) setItems(block, [...block.items].reverse(), couples)
  }

  for (const row of rows) settleRow(row, row.map(() => 0), row.map(() => 1))

  const capture = () => rows.map((row) => row.map((block) => ({ block, items: block.items, left: block.left })))
  let best = capture()
  let fewest = countCrossings()
  for (let sweep = 0; sweep < SWEEPS && fewest > 0; sweep++) {
    const down = sweep % 2 === 0
    for (const row of down ? rows : [...rows].reverse()) {
      const use = down ? 'above' : 'below'
      const wanted = new Map(
        row.map((block) => {
          const { pull, count } = averagePull(block, use)
          return [block, block.left + block.width / 2 + (count ? pull : averagePull(block, 'both').pull)]
        }),
      )
      row.sort((a, b) => wanted.get(a)! - wanted.get(b)!)
      place(row, use)
      row.forEach(flipIfBetter)
      swapNeighbours(row)
      place(row, 'both')
    }
    const crossings = countCrossings()
    if (crossings < fewest) {
      fewest = crossings
      best = capture()
    }
  }
  best.forEach((row, r) => {
    rows[r] = row.map(({ block, items, left }) => {
      setItems(block, items, couples)
      block.left = left
      return block
    })
  })

  for (let pass = 0; pass < SETTLING_PASSES; pass++)
    for (const row of pass % 2 === 0 ? rows : [...rows].reverse()) place(row, 'both')
}
