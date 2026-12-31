import { describe, expect, it } from 'vitest'
import { halvorsen } from '../family/samples/halvorsen.ts'
import { samples } from '../family/samples/index.ts'
import { layoutWeb, linksIn, MAX_IN_WEB, peopleAround } from './webLayout.ts'

describe('peopleAround', () => {
  const { family } = samples.find(({ id }) => id === 'large')!

  it('keeps a large family small enough to read', () => {
    for (const { id } of family.people.slice(0, 60)) {
      const { people } = peopleAround(family, id)
      expect(people.length).toBeLessThanOrEqual(MAX_IN_WEB)
      expect(people.some((person) => person.id === id)).toBe(true)
    }
  })

  it('always shows the closest people, however many', () => {
    expect(peopleAround(halvorsen, 'ingrid', 2).people.map(({ id }) => id).sort()).toEqual(['daniel', 'emil', 'ingrid', 'leo', 'maya', 'paul', 'ruth', 'tomas'])
  })
})

describe('linksIn', () => {
  it('shows a couple who married again as together', () => {
    const couple = (id: string, ending?: 'divorced') => ({ id, partnerIds: ['a', 'b'] as [string, string], type: 'married' as const, ending })
    expect(linksIn({ name: '', people: [], partnerships: [couple('1', 'divorced'), couple('2')], parentLinks: [] }).map(({ kind }) => kind)).toEqual(['couple'])
  })
})

describe('layoutWeb', () => {
  it.each(samples.filter(({ id }) => id !== 'large'))('keeps people apart in "$label"', ({ family }) => {
    const { people, width, height } = layoutWeb(family)
    for (const [i, a] of people.entries()) {
      expect(a.x >= 0 && a.y >= 0 && a.x < width && a.y < height).toBe(true)
      for (const b of people.slice(i + 1)) expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(110)
    }
  })

  it('has nothing to draw for nobody', () => expect(layoutWeb({ name: '', people: [], partnerships: [], parentLinks: [] }).people).toEqual([]))
})
