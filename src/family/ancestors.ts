import type { Family, Person } from './types.ts'
import { wordFor } from './words.ts'

export type Line = 'birth' | 'adoptive'

/** A place among someone's ancestors. Places nobody fills have a child when their child is known. */
export interface Ancestor {
  person?: Person
  child?: Person
}

export const FAN_GENERATIONS = 3

/** Ancestors by generation: two parents, four grandparents and so on, with parents next to each other. */
export function ancestorsOf(family: Family, id: string, line: Line = 'birth', generations = FAN_GENERATIONS): Ancestor[][] {
  const byId = new Map(family.people.map((person) => [person.id, person]))
  const linksOf = new Map<string, Family['parentLinks']>()
  for (const link of family.parentLinks) linksOf.set(link.childId, [...(linksOf.get(link.childId) ?? []), link])

  const parentsOf = (childId: string): Person[] => {
    const parents = (kind: Line) => (linksOf.get(childId) ?? []).filter((link) => link.kind === kind).map(({ parentId }) => byId.get(parentId)!)
    const chosen = parents(line)
    const others = parents(line === 'birth' ? 'adoptive' : 'birth')
    // One of each is a couple, such as a mother and the partner who adopted her child.
    const pair = chosen.length === 0 ? others : chosen.length === 1 && others.length === 1 ? [...chosen, ...others] : chosen
    return pair.slice(0, 2).sort((a, b) => Number(wordFor(a, '0', '2', '1')) - Number(wordFor(b, '0', '2', '1')))
  }

  const rows: Ancestor[][] = []
  let below: Ancestor[] = [{ person: byId.get(id) }]
  for (let i = 0; i < generations; i++) {
    below = below.flatMap(({ person: child }): Ancestor[] => {
      if (!child) return [{}, {}]
      const parents = parentsOf(child.id)
      // A lone mother keeps her usual place, on the right.
      const places = parents.length === 1 && parents[0].avatar?.sex === 'female' ? [undefined, parents[0]] : [parents[0], parents[1]]
      return places.map((person) => ({ person, child }))
    })
    rows.push(below)
  }
  return rows
}

export const countKnown = (rows: Ancestor[][]) => rows.flat().filter(({ person }) => person).length

/** Whether someone here has both birth and adoptive parents to choose between. */
export function hasTwoLines({ parentLinks }: Family): boolean {
  const kinds = new Map<string, number>()
  for (const { childId, kind } of parentLinks) if (kind === 'birth' || kind === 'adoptive') kinds.set(childId, (kinds.get(childId) ?? 0) + 1)
  return [...kinds.values()].some((count) => count > 2)
}
