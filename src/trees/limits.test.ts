import { describe, expect, it } from 'vitest'
import { partOf } from '../family/parts.ts'
import type { Family, Person } from '../family/types.ts'
import { describeLimits, NAMES_ONLY, NO_LIMITS, savedLimits } from './limits.ts'

const person = (id: string): Person => ({ id, givenName: id, familyName: '' })
/** Gran and Gramps had Mum and Uncle. Mum had Me with Dad, whose parent is Nana. Uncle had Cousin. */
const family: Family = {
  name: 'Test',
  people: ['gran', 'gramps', 'mum', 'uncle', 'dad', 'nana', 'me', 'cousin', 'alone'].map(person),
  partnerships: [{ id: 'p1', partnerIds: ['gran', 'gramps'], type: 'married' }, { id: 'p2', partnerIds: ['mum', 'dad'], type: 'married' }],
  parentLinks: [['mum', 'gran'], ['mum', 'gramps'], ['uncle', 'gran'], ['uncle', 'gramps'], ['me', 'mum'], ['me', 'dad'], ['dad', 'nana'], ['cousin', 'uncle']].map(([childId, parentId]) => ({ childId, parentId, kind: 'birth' })),
}

describe('a part of a family', () => {
  it('is everyone between two people, with both of the ancestors they share', () => {
    expect(partOf(family, { kind: 'line', from: 'me', to: 'cousin' })).toEqual(['gran', 'gramps', 'mum', 'uncle', 'me', 'cousin'])
    expect(partOf(family, { kind: 'line', from: 'me', to: 'gran' })).toEqual(['gran', 'mum', 'me'])
    expect(partOf(family, { kind: 'line', from: 'me', to: 'alone' })).toEqual([])
  })

  it('is someone with their ancestors, or their descendants and who they had them with', () => {
    expect(partOf(family, { kind: 'ancestors', of: 'mum' })).toEqual(['gran', 'gramps', 'mum'])
    expect(partOf(family, { kind: 'descendants', of: 'mum' })).toEqual(['mum', 'dad', 'me'])
    expect(partOf(family, { kind: 'descendants', of: 'cousin' })).toEqual(['cousin'])
  })
})

describe('limits', () => {
  it('are only saved when something is left out', () => {
    expect(savedLimits(NO_LIMITS)).toBeUndefined()
    expect(savedLimits({ ...NO_LIMITS, people: ['me'] })).toEqual({ ...NO_LIMITS, people: ['me'] })
  })

  it('are described in words', () => {
    expect(describeLimits(undefined)).toBe('Sees everything')
    expect(describeLimits({ ...NAMES_ONLY, people: ['me'] })).toBe('Sees 1 person, only names and relationships')
    expect(describeLimits({ dates: 'years', living: 'hidden', places: false, stories: true })).toBe('Sees everyone, only years, living people hidden, no places')
  })
})
