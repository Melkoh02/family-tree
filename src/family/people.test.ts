import { describe, expect, it } from 'vitest'
import { closeFamily, findPeople, fullName, lifeYears } from './people.ts'
import { halvorsen } from './samples/halvorsen.ts'
import { marriages } from './samples/marriages.ts'

const ids = (family: typeof halvorsen) => family.people.map((person) => person.id).sort()

describe('closeFamily', () => {
  it('keeps ancestors, siblings, partners and descendants', () => {
    expect(ids(closeFamily(halvorsen, 'maya'))).toEqual(['daniel', 'emil', 'grace', 'ingrid', 'kofi', 'leo', 'maya', 'paul', 'ruth', 'tomas'])
  })

  it('leaves out the other families of former partners', () => {
    const close = ids(closeFamily(marriages, 'hector'))
    expect(close).toEqual(expect.arrayContaining(['miriam', 'joan', 'sunita', 'elena', 'freya']))
    expect(close).not.toContain('walter')
    expect(close).not.toContain('claire')
  })
})

describe('findPeople', () => {
  it('matches words in any order', () => {
    expect(findPeople(halvorsen.people, 'novak to').map(fullName)).toEqual(['Tomas Novak'])
  })

  it('finds nobody for an empty search', () => {
    expect(findPeople(halvorsen.people, '  ')).toEqual([])
  })
})

describe('lifeYears', () => {
  const person = { id: 'a', givenName: 'Ada', familyName: 'Bell' }

  it('covers people with missing years', () => {
    expect(lifeYears({ ...person, birthYear: 1900, deathYear: 1980 })).toBe('1900 – 1980')
    expect(lifeYears({ ...person, birthYear: 1990 })).toBe('Born 1990')
    expect(lifeYears({ ...person, deathYear: 1980 })).toBe('Died 1980')
    expect(lifeYears(person)).toBe('')
  })
})
