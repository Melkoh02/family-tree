import type { Family, Person } from '../../family/types.ts'
import { arrangeBlocks } from './arrange.ts'
import { buildBlocks, centreOf } from './blocks.ts'
import { assignGenerations } from './generations.ts'
import { CARD_WIDTH, MARGIN } from './metrics.ts'
import { routeLines, type Segment, type TreeLabel } from './route.ts'
import { buildUnions } from './unions.ts'

export interface PlacedPerson {
  person: Person
  /** Top left corner of the card. */
  x: number
  y: number
  row: number
}

export interface TreeLayout {
  people: PlacedPerson[]
  segments: Segment[]
  crossings: { x: number; y: number }[]
  labels: TreeLabel[]
  /** Parents by union, to find the lines that belong to someone. */
  unionParents: Map<string, string[]>
  generationCount: number
  width: number
  height: number
}

export function layoutTree(family: Family): TreeLayout {
  const personIds = family.people.map((person) => person.id)
  if (personIds.length === 0)
    return { people: [], segments: [], crossings: [], labels: [], unionParents: new Map(), generationCount: 0, width: 0, height: 0 }

  const unions = buildUnions(family)
  const generations = assignGenerations(personIds, unions)
  const { blocks, couples } = buildBlocks(personIds, unions, generations)
  arrangeBlocks(blocks, couples)

  const everyBlock = blocks.rows.flat()
  const left = Math.min(...everyBlock.map((block) => block.left))
  for (const block of everyBlock) block.left += MARGIN - left
  const right = Math.max(...everyBlock.map((block) => block.left + block.width))

  const { rowTops, height, segments, crossings, labels } = routeLines(blocks)
  const down = (y: number) => y + MARGIN
  return {
    people: family.people.map((person) => {
      const row = generations.get(person.id)!
      return { person, x: centreOf(blocks.blockOf, person.id) - CARD_WIDTH / 2, y: down(rowTops[row]), row }
    }),
    segments: segments.map((segment) => ({ ...segment, y1: down(segment.y1), y2: down(segment.y2) })),
    crossings: crossings.map(({ x, y }) => ({ x, y: down(y) })),
    labels: labels.map((label) => ({ ...label, y: down(label.y) })),
    unionParents: new Map(unions.map((union) => [union.id, union.parentIds])),
    generationCount: rowTops.length,
    width: right + MARGIN,
    height: down(height) + MARGIN,
  }
}
