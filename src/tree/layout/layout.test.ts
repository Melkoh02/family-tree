import { describe, expect, it } from 'vitest'
import { createFamily } from '../../family/samples/builder.ts'
import { samples } from '../../family/samples/index.ts'
import { createLargeFamily } from '../../family/samples/large.ts'
import type { Family } from '../../family/types.ts'
import { layoutTree, type PlacedPerson, type TreeLayout } from './index.ts'
import { CARD_HEIGHT, CARD_WIDTH } from './metrics.ts'

const families: [string, Family][] = [
  ...samples.map(({ label, family }) => [label, family] as [string, Family]),
  ...Array.from({ length: 25 }, (_, i) => [`generated family ${i + 1}`, createLargeFamily(40 + i * 18, i + 100)] as [string, Family]),
]

const byId = (layout: TreeLayout) => new Map(layout.people.map((placed) => [placed.person.id, placed]))
const position = (layout: TreeLayout, id: string) => byId(layout).get(id)!
const names = (pairs: [PlacedPerson, PlacedPerson][]) => pairs.map((pair) => pair.map((placed) => placed.person.id))

describe.each(families)('%s', (_, family) => {
  const layout = layoutTree(family)
  const people = byId(layout)

  it('shows everyone, without overlapping cards', () => {
    expect(layout.people).toHaveLength(family.people.length)
    const overlapping: [PlacedPerson, PlacedPerson][] = []
    layout.people.forEach((a, i) =>
      layout.people.slice(i + 1).forEach((b) => {
        if (Math.abs(a.x - b.x) < CARD_WIDTH + 20 && Math.abs(a.y - b.y) < CARD_HEIGHT) overlapping.push([a, b])
      }),
    )
    expect(names(overlapping)).toEqual([])
  })

  it('puts parents above their children', () => {
    const wrong = family.parentLinks.filter(({ parentId, childId }) => people.get(parentId)!.row >= people.get(childId)!.row)
    expect(wrong).toEqual([])
  })

  it('keeps lines off the cards', () => {
    const hits = layout.segments.flatMap((segment) =>
      layout.people
        .filter(({ x, y }) => {
          const [left, right] = [Math.min(segment.x1, segment.x2), Math.max(segment.x1, segment.x2)]
          return right > x + 1 && left < x + CARD_WIDTH - 1 && segment.y2 > y + 1 && segment.y1 < y + CARD_HEIGHT - 1
        })
        .map(({ person }) => `${segment.unionId} over ${person.id}`),
    )
    expect(hits).toEqual([])
  })

  it('never runs lines of two families on top of each other', () => {
    const shared: string[] = []
    const { segments } = layout
    for (const a of segments)
      for (const b of segments) {
        if (a.unionId >= b.unionId) continue
        const bothVertical = a.x1 === a.x2 && b.x1 === b.x2 && Math.abs(a.x1 - b.x1) < 5
        const bothHorizontal = a.y1 === a.y2 && b.y1 === b.y2 && Math.abs(a.y1 - b.y1) < 5
        const overlap = bothVertical
          ? Math.min(a.y2, b.y2) - Math.max(a.y1, b.y1)
          : bothHorizontal
            ? Math.min(a.x2, b.x2) - Math.max(a.x1, b.x1)
            : 0
        if (overlap > 1) shared.push(`${a.unionId} and ${b.unionId}`)
      }
    expect(shared).toEqual([])
  })

  it('leads a line to every child from each set of parents', () => {
    const missing = family.parentLinks.filter(({ childId, parentId, kind }) => {
      if (kind === 'step') return false
      const { x, y } = people.get(childId)!
      return !layout.segments.some(
        (segment) =>
          segment.childIds.includes(childId) &&
          layout.unionParents.get(segment.unionId)!.includes(parentId) &&
          segment.y2 === y && segment.x2 > x && segment.x2 < x + CARD_WIDTH,
      )
    })
    expect(missing).toEqual([])
  })
})

describe('partners', () => {
  const layout = layoutTree(samples.find(({ id }) => id === 'marriages')!.family)
  const distance = (a: string, b: string) => Math.abs(position(layout, a).x - position(layout, b).x)

  it('puts the last two of three partners on either side', () => {
    expect(distance('hector', 'sunita')).toBe(204)
    expect(distance('hector', 'joan')).toBe(204)
    expect(position(layout, 'hector').y).toBe(position(layout, 'miriam').y)
  })

  it('says how partners are together above the line that joins them, away from the line to their children', () => {
    const couple = layoutTree(createFamily('Couple').person('Ada Bell').person('Max Orr').person('Ida Orr').couple('ada', 'max', { ending: 'separated' }).children(['ada', 'max'], ['ida']).family)
    const [label] = couple.labels
    const line = couple.segments.find(({ y1, y2 }) => y1 === y2)!
    expect(label).toMatchObject({ text: 'Separated', isBetweenPartners: true, x: (line.x1 + line.x2) / 2 })
    expect(label.y).toBeLessThan(line.y1)
  })

  it('names every partnership', () => {
    expect(layout.labels.map(({ text }) => text)).toEqual(expect.arrayContaining(['Divorced 1978', 'Divorced 1989', 'Married 1995']))
  })
})

describe('adoption', () => {
  const layout = layoutTree(samples.find(({ id }) => id === 'adoptions')!.family)
  const linesTo = (id: string) => {
    const { x, y } = position(layout, id)
    return layout.segments.filter((segment) => segment.childIds.includes(id) && segment.y2 === y && segment.x1 === segment.x2 && segment.x2 > x && segment.x2 < x + CARD_WIDTH)
  }

  it('gives a child with birth and adoptive parents two separate lines', () => {
    expect(linesTo('sam').map(({ dashed }) => dashed).sort()).toEqual([false, true])
  })

  it('gives a parent who adopted alone their own line', () => {
    expect(linesTo('ravi').map(({ unionId }) => unionId).sort()).toEqual(['leila+omar', 'otis'])
  })

  it('draws one line from a couple when one is the birth parent and the other adopted', () => {
    const family = createFamily('Step').person('Ada Bell').person('Max Orr').person('Ida Bell').couple('ada', 'max')
      .children(['ada'], ['ida']).children(['max'], ['ida'], 'adoptive').family
    expect([...layoutTree(family).unionParents.keys()]).toEqual(['ada+max'])
  })

  it('draws no extra line for a step-parent', () => {
    expect(linesTo('otis')).toHaveLength(1)
  })
})

describe('unusual data', () => {
  it('draws one person', () => {
    expect(layoutTree(createFamily('One').person('Ada Bell').family).people).toHaveLength(1)
  })

  it('draws an empty tree', () => {
    expect(layoutTree(createFamily('None').family).people).toEqual([])
  })

  it('draws unrelated people', () => {
    expect(layoutTree(createFamily('Two').person('Ada Bell').person('Max Orr').family).people).toHaveLength(2)
  })

  it('refuses someone who is their own ancestor', () => {
    const loop = createFamily('Loop').person('Ada Bell').person('Max Orr').children(['ada'], ['max']).children(['max'], ['ada'])
    expect(() => layoutTree(loop.family)).toThrow('own ancestor')
  })

  it('handles a partner from an earlier generation of the same line', () => {
    const family = createFamily('Skip').person('Ada Bell').person('Max Bell').person('Ida Bell').person('Ben Bell')
      .children(['ada'], ['max']).children(['max'], ['ida']).children(['ada', 'ida'], ['ben']).family
    const layout = layoutTree(family)
    expect(position(layout, 'ben').row).toBe(3)
  })
})
