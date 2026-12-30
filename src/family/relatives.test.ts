import { describe, expect, it } from 'vitest'
import { relativesOf } from './relatives.ts'
import type { Family, ParentKind } from './types.ts'

const family = (couples: [string, string][], links: [child: string, parent: string, kind?: ParentKind][]): Family => ({
  name: 'Test',
  people: [...new Set([...couples.flat(), ...links.flatMap(([child, parent]) => [child, parent])])].map((id) => ({ id, givenName: id, familyName: '' })),
  partnerships: couples.map((partnerIds, i) => ({ id: `${i}`, partnerIds, type: 'married' })),
  parentLinks: links.map(([childId, parentId, kind = 'birth']) => ({ childId, parentId, kind })),
})
const ids = (list: { person: { id: string } }[]) => list.map(({ person }) => person.id)

describe('relativesOf', () => {
  it('groups children by the partner they were had with', () => {
    const { groups } = relativesOf(
      family([['ana', 'ben'], ['ana', 'carl']], [['x', 'ana'], ['x', 'ben'], ['y', 'ana'], ['y', 'carl'], ['z', 'ana']]),
      'ana',
    )
    expect(groups.map(({ partner, children }) => [partner?.id, ids(children)])).toEqual([['ben', ['x']], ['carl', ['y']], [undefined, ['z']]])
  })

  it('groups children of two parents who were never a couple', () => {
    const { groups } = relativesOf(family([], [['x', 'ana'], ['x', 'ben'], ['y', 'ana'], ['y', 'ben']]), 'ana')
    expect(groups.map(({ partner, children }) => [partner?.id, ids(children)])).toEqual([['ben', ['x', 'y']]])
  })

  it('tells half-siblings from siblings', () => {
    const { siblings } = relativesOf(family([], [['x', 'ana'], ['x', 'ben'], ['y', 'ana'], ['y', 'ben'], ['z', 'ana'], ['z', 'carl']]), 'x')
    expect(siblings.map(({ person, isHalf }) => [person.id, isHalf])).toEqual([['y', false], ['z', true]])
  })

  it('does not guess half-siblings when a parent is unknown', () => {
    expect(relativesOf(family([], [['x', 'ana'], ['x', 'ben'], ['y', 'ana']]), 'x').siblings[0].isHalf).toBe(false)
  })

  it('does not count children of step-parents as siblings', () => {
    expect(relativesOf(family([], [['x', 'ana'], ['x', 'ben', 'step'], ['y', 'ben']]), 'x').siblings).toEqual([])
  })

  it('lists parents of every kind', () => {
    const { parents } = relativesOf(family([], [['x', 'ana'], ['x', 'ben', 'adoptive']]), 'x')
    expect(parents.map(({ person, link }) => [person.id, link.kind])).toEqual([['ana', 'birth'], ['ben', 'adoptive']])
  })
})
