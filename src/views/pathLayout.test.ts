import { describe, expect, it } from 'vitest'
import { createRelationshipFinder } from '../family/relationship.ts'
import { halvorsen } from '../family/samples/halvorsen.ts'
import { samples } from '../family/samples/index.ts'
import { layoutPath } from './pathLayout.ts'

describe('layoutPath', () => {
  const places = (a: string, b: string) => layoutPath(createRelationshipFinder(halvorsen)(a, b).path).map(({ person, column, row }) => [person.id, column, row])

  it.each([
    ['maya', 'noor', [['maya', 0, 1], ['ingrid', 1, 0], ['tomas', 2, 1], ['noor', 2, 2]]],
    ['noor', 'emil', [['noor', 0, 3], ['tomas', 0, 2], ['ingrid', 0, 1], ['emil', 0, 0]]],
    ['kofi', 'paul', [['kofi', 0, 0], ['daniel', 0, 1], ['ingrid', 1, 1], ['paul', 2, 1]]],
  ])('places the way from %s to %s', (a, b, expected) => expect(places(a, b)).toEqual(expected))

  it.each(samples)('never puts two people in one place in "$label"', ({ family }) => {
    const finder = createRelationshipFinder(family)
    const people = family.people.slice(0, 25)
    for (const a of people)
      for (const b of people) {
        if (a === b) continue
        const placed = layoutPath(finder(a.id, b.id).path)
        expect(new Set(placed.map(({ column, row }) => `${column} ${row}`)).size).toBe(placed.length)
      }
  })
})
