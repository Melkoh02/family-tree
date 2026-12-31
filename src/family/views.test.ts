import { describe, expect, it } from 'vitest'
import { ancestorsOf, countKnown, hasTwoLines } from './ancestors.ts'
import { groupPeople } from './groups.ts'
import { historyOf, livesOf } from './history.ts'
import { halvorsen } from './samples/halvorsen.ts'
import { samples } from './samples/index.ts'
import { storiesOf } from './stories.ts'
import type { Family } from './types.ts'
import { describeFamily, joinNames } from './words.ts'

const today = { year: 2026, month: 12, day: 31 }
const describePerson = (id: string) => describeFamily(halvorsen, halvorsen.people.find((person) => person.id === id)!)

describe('groupPeople', () => {
  it('groups by generation, name and birthday month', () => {
    const titles = (by: Parameters<typeof groupPeople>[1]) => groupPeople(halvorsen, by).map(({ title, people }) => [title, people.length])
    expect(titles('generation')).toEqual([['First generation', 4], ['Second generation', 4], ['Third generation', 4], ['Fourth generation', 1]])
    expect(titles('name')).toEqual([['Halvorsen', 4], ['Mensah', 5], ['Novak', 4]])
    expect(titles('month')).toEqual([['January', 1], ['February', 2], ['March', 2], ['Birthday not known', 8]])
  })

  it.each(samples)('keeps everyone in "$label"', ({ family }) => {
    for (const by of ['generation', 'name', 'month'] as const) expect(groupPeople(family, by).flatMap(({ people }) => people)).toHaveLength(family.people.length)
  })
})

describe('describeFamily', () => {
  it.each([
    ['emil', 'Married to Ruth. Father of Ingrid and Lars'],
    ['ingrid', 'Daughter of Emil and Ruth. Married to Daniel. Formerly married to Paul. Mother of Tomas, Maya and Leo'],
    ['leo', 'Adopted son of Ingrid and Daniel'],
  ])('describes %s', (id, text) => expect(describePerson(id)).toBe(text))

  it('uses words that fit anyone when there is no avatar', () => {
    const plain = { ...halvorsen, people: halvorsen.people.map((person) => ({ ...person, avatar: undefined })) }
    expect(describeFamily(plain, plain.people[0])).toBe('Married to Ruth. Parent of Ingrid and Lars')
  })

  it('joins names', () => expect([[], ['a'], ['a', 'b'], ['a', 'b', 'c']].map(joinNames)).toEqual(['', 'a', 'a and b', 'a, b and c']))
})

describe('ancestorsOf', () => {
  it('leaves gaps where a parent is not known', () => {
    const rows = ancestorsOf(halvorsen, 'noor')
    expect(rows.map((row) => row.map(({ person, child }) => person?.id ?? (child ? `? of ${child.id}` : '')))).toEqual([
      ['tomas', 'elif'],
      ['paul', 'ingrid', '? of elif', '? of elif'],
      ['? of paul', '? of paul', 'emil', 'ruth', '', '', '', ''],
    ])
    expect(countKnown(rows)).toBe(6)
  })

  it('follows adoptive parents when there are no others', () => {
    expect(ancestorsOf(halvorsen, 'leo')[0].map(({ person }) => person?.id)).toEqual(['daniel', 'ingrid'])
  })

  it('follows birth or adoptive parents when both are known', () => {
    const people = ['x', 'a', 'b', 'c', 'd'].map((id) => ({ id, givenName: id, familyName: '' }))
    const link = (parentId: string, kind: 'birth' | 'adoptive') => ({ childId: 'x', parentId, kind })
    const family: Family = { name: '', people, partnerships: [], parentLinks: [link('a', 'birth'), link('b', 'birth'), link('c', 'adoptive'), link('d', 'adoptive')] }
    const parents = (line: 'birth' | 'adoptive') => ancestorsOf(family, 'x', line)[0].map(({ person }) => person?.id)
    expect([parents('birth'), parents('adoptive')]).toEqual([['a', 'b'], ['c', 'd']])
    expect([hasTwoLines(family), hasTwoLines(halvorsen)]).toEqual([true, false])
  })
})

describe('livesOf', () => {
  const life = (details: object) => {
    const [found] = livesOf({ name: '', people: [{ id: 'a', givenName: '', familyName: '', ...details }], partnerships: [], parentLinks: [] }, today)
    return found && [found.from, found.to, found.fades]
  }
  it.each([
    [{ birthYear: 1960 }, [1960, 2026, undefined]],
    [{ birthYear: 1960, deathYear: 2000 }, [1960, 2000, undefined]],
    [{ birthYear: 1960, isDeceased: true }, [1960, 2000, 'end']],
    [{ birthYear: 1850 }, [1850, 1890, 'end']],
    [{ deathYear: 1900 }, [1860, 1900, 'start']],
    [{}, undefined],
  ])('draws %o', (details, bar) => expect(life(details)).toEqual(bar))

  it('keeps partners next to each other', () => {
    expect(livesOf(halvorsen, today).slice(0, 4).map(({ person }) => person.id)).toEqual(['emil', 'ruth', 'kofi', 'grace'])
  })
})

describe('historyOf', () => {
  it('tells what happened in order', () => {
    const events = historyOf(halvorsen)
    const texts = (year: number) => events.filter((event) => event.year === year).map(({ text }) => text)
    expect([texts(1994), texts(1997), texts(2006), texts(2009)]).toEqual([['Paul and Ingrid divorce'], ['Ingrid and Daniel marry'], ['Leo joins the family'], ['Emil dies, aged about 74']])
    expect(events.map(({ year }) => year)).toEqual(events.map(({ year }) => year).sort((a, b) => a - b))
  })
})

describe('stories', () => {
  it('are in order for each person, with undated ones last', () => {
    expect(storiesOf(halvorsen, 'ruth').map(({ title }) => title)).toEqual(['The night ferry', 'The summer everyone came', 'How to make Ruth’s waffles'])
    expect(storiesOf(halvorsen, 'noor')).toEqual([])
  })

  it('are part of the history, unless everyone in them was removed', () => {
    const titles = (family: Family) => historyOf(family).filter(({ id }) => id.startsWith('story')).map(({ year, text }) => [year, text])
    expect(titles(halvorsen)).toEqual([[1961, 'The night ferry'], [1988, 'First day at the clinic'], [2012, 'The summer everyone came']])
    const alone: Family = { ...halvorsen, people: halvorsen.people.filter(({ id }) => id === 'ingrid'), partnerships: [], parentLinks: [] }
    expect(titles(alone)).toEqual([[1988, 'First day at the clinic'], [2012, 'The summer everyone came']])
  })
})
