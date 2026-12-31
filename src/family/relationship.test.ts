import { describe, expect, it } from 'vitest'
import { createRelationshipFinder, relationshipSentence } from './relationship.ts'
import { halvorsen } from './samples/halvorsen.ts'
import { samples } from './samples/index.ts'
import type { Family, ParentKind, Partnership } from './types.ts'

const between = createRelationshipFinder(halvorsen)

describe('relationships in the Halvorsen family', () => {
  it.each([
    ['maya', 'noor', 'half-aunt'],
    ['noor', 'maya', 'half-niece'],
    ['emil', 'noor', 'great-grandfather'],
    ['noor', 'emil', 'great-granddaughter'],
    ['emil', 'maya', 'grandfather'],
    ['lars', 'ingrid', 'brother'],
    ['lars', 'maya', 'uncle'],
    ['lars', 'noor', 'great-uncle'],
    ['tomas', 'maya', 'half-brother'],
    ['leo', 'ingrid', 'adopted son'],
    ['daniel', 'leo', 'adoptive father'],
    ['ingrid', 'daniel', 'wife'],
    ['paul', 'ingrid', 'former husband'],
    ['ruth', 'daniel', 'mother-in-law'],
    ['daniel', 'ruth', 'son-in-law'],
    ['daniel', 'lars', 'brother-in-law'],
    ['daniel', 'tomas', 'stepfather'],
    ['tomas', 'daniel', 'stepson'],
    ['ruth', 'paul', 'former wife’s mother'],
    ['paul', 'maya', 'mother’s former husband'],
    ['elif', 'maya', 'sister-in-law'],
    ['maya', 'elif', 'sister-in-law'],
  ])('%s is to %s: %s', (a, b, term) => expect(between(a, b).term).toBe(term))

  it('explains and shows the way', () => {
    const { path, detail } = between('maya', 'noor')
    expect(path.map(({ person, via }) => [person.id, via])).toEqual([['maya', undefined], ['ingrid', 'parent'], ['tomas', 'child'], ['noor', 'child']])
    expect(detail).toBe('The closest ancestor they share is Ingrid.')
    expect(between('lars', 'ingrid').detail).toBe('Both are children of Emil and Ruth.')
    expect(between('lars', 'maya').path[1].partner?.id).toBe('ruth')
  })

  it('links people who are not related', () => {
    const result = between('kofi', 'paul')
    expect(result.term).toBeUndefined()
    expect(result.path.map(({ person }) => person.id)).toEqual(['kofi', 'daniel', 'ingrid', 'paul'])
    const [kofi, paul] = ['kofi', 'paul'].map((id) => halvorsen.people.find((person) => person.id === id)!)
    expect(relationshipSentence(kofi, paul, result)).toBe('Kofi and Paul are linked, but not related')
  })
})

describe('other families', () => {
  const build = (links: [child: string, parent: string, kind?: ParentKind][], couples: [string, string, Partial<Partnership>?][] = [], extra: string[] = []): Family => ({
    name: '',
    people: [...new Set([...links.flatMap(([child, parent]) => [child, parent]), ...couples.flatMap(([a, b]) => [a, b]), ...extra])].map((id) => ({ id, givenName: id, familyName: '' })),
    partnerships: couples.map(([a, b, details], i) => ({ id: `${i}`, partnerIds: [a, b], type: 'married', ...details })),
    parentLinks: links.map(([childId, parentId, kind = 'birth']) => ({ childId, parentId, kind })),
  })
  // Two lines down from the same couple.
  const cousins = createRelationshipFinder(build([
    ['a1', 'x'], ['a1', 'y'], ['b1', 'x'], ['b1', 'y'], ['a2', 'a1'], ['b2', 'b1'], ['a3', 'a2'], ['b3', 'b2'], ['b4', 'b3'],
  ], [['x', 'y']]))

  it.each([
    ['a2', 'b2', 'first cousin'],
    ['a3', 'b3', 'second cousin'],
    ['a2', 'b3', 'first cousin once removed'],
    ['b4', 'a2', 'first cousin twice removed'],
    ['a1', 'b2', 'aunt or uncle'],
    ['a1', 'b3', 'great-aunt or great-uncle'],
    ['b3', 'a1', 'great-niece or great-nephew'],
    ['a1', 'b1', 'sibling'],
    ['x', 'a1', 'parent'],
    ['b4', 'x', 'great-great-grandchild'],
  ])('%s is to %s: %s', (a, b, term) => expect(cousins(a, b).term).toBe(term))

  it('names partners first, and says so when they are also related', () => {
    const finder = createRelationshipFinder(build([['a', 'p'], ['b', 'q'], ['p', 'g'], ['q', 'g']], [['a', 'b']]))
    expect(finder('a', 'b')).toMatchObject({ term: 'spouse', detail: 'a is also b’s first cousin.' })
  })

  it('knows step and foster family', () => {
    const finder = createRelationshipFinder(build([['c', 'm'], ['d', 'f'], ['c', 's', 'step'], ['c', 'h', 'foster']], [['m', 'f']]))
    expect([finder('s', 'c').term, finder('c', 's').term, finder('h', 'c').term, finder('c', 'd').term]).toEqual(['step-parent', 'stepchild', 'foster parent', 'stepsibling'])
  })

  it('says when nothing links two people', () => {
    const family = build([['a', 'b']], [], ['z'])
    const result = createRelationshipFinder(family)('a', 'z')
    expect(result.path).toEqual([])
    expect(relationshipSentence(family.people[0], family.people[2], result)).toBe('Nothing in this tree links a and z')
  })

  it.each(samples)('finds a joined-up way between everyone in "$label"', ({ family }) => {
    const finder = createRelationshipFinder(family)
    const linked = new Set([
      ...family.parentLinks.flatMap(({ childId, parentId }) => [`${childId} parent ${parentId}`, `${parentId} child ${childId}`]),
      ...family.partnerships.flatMap(({ partnerIds: [a, b] }) => [`${a} partner ${b}`, `${b} partner ${a}`]),
    ])
    const people = family.people.slice(0, 25)
    for (const a of people)
      for (const b of people) {
        if (a === b) continue
        const { path } = finder(a.id, b.id)
        if (path.length === 0) continue
        expect([path[0].person.id, path.at(-1)!.person.id]).toEqual([a.id, b.id])
        for (const [i, { person, via }] of path.entries()) if (i > 0) expect(linked).toContain(`${path[i - 1].person.id} ${via} ${person.id}`)
      }
  })
})
