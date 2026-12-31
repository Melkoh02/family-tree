import { describe, expect, it } from 'vitest'
import { samples } from '../family/samples/index.ts'
import type { Family } from '../family/types.ts'
import { readTree, treeFileName, writeTree } from './treeFile.ts'

const clean = (value: unknown) => JSON.parse(JSON.stringify(value)) as unknown

describe('a downloaded tree', () => {
  it.each(samples)('reads back whole: $label', ({ family }) => {
    const read = readTree(writeTree(family))
    expect(read.name).toBe(family.name)
    expect(clean(read.people)).toMatchObject(clean(family.people) as object[])
    expect(read.people.map(({ avatar }) => avatar)).toEqual(family.people.map(({ avatar }) => avatar))
    expect(clean(read.partnerships.map((link) => ({ ...link, id: undefined })))).toMatchObject(clean(family.partnerships.map((link) => ({ ...link, id: undefined }))) as object[])
    expect(clean(read.parentLinks)).toMatchObject(clean(family.parentLinks.map((link) => ({ ...link, id: undefined }))) as object[])
  })

  it('keeps stories, without people who are no longer in the tree', () => {
    const story = { id: 's', personIds: ['a', 'gone'], title: 'The move', body: 'One\nTwo', place: 'Oslo', year: 1960, precision: 'about' as const, updatedAt: 'now' }
    const family: Family = { name: 'A', people: [{ id: 'a', givenName: 'A', familyName: '' }], partnerships: [], parentLinks: [], stories: [story] }
    expect(readTree(writeTree(family)).stories).toEqual([{ ...story, id: '', personIds: ['a'], month: undefined, day: undefined, updatedAt: undefined }])
  })

  it('leaves out when people were last changed', () => {
    const family: Family = { name: 'A', people: [{ id: 'a', givenName: 'A', familyName: '', updatedAt: 'now' }], partnerships: [], parentLinks: [] }
    expect(writeTree(family)).not.toContain('updatedAt')
  })

  it('gets a name that works as a file name', () => {
    const now = new Date('2026-12-30T12:00:00Z')
    expect(treeFileName('Müller / O’Brien: "ours"?', now)).toBe('Müller O’Brien ours 2026-12-30.json')
    expect(treeFileName('???', now)).toBe('Family tree 2026-12-30.json')
  })
})

describe('any other file', () => {
  const person = { id: 'a', givenName: 'Ruth', familyName: '' }
  const file = (change: object) => JSON.stringify({ format: 'kin-tree', version: 1, name: 'A', people: [person, { ...person, id: 'b' }], partnerships: [], parentLinks: [], ...change })

  it('is fine when only what matters is there', () => {
    expect(readTree(file({})).people).toHaveLength(2)
  })

  it('keeps every kind of beard and colour', () => {
    const avatar = { sex: 'male', hairStyle: 'quiff', hairColour: 'red', skinTone: 'tone-1', clothes: '#12abEF', glasses: false, beard: 'goatee' }
    const read = (change: object) => readTree(file({ people: [{ ...person, avatar: { ...avatar, ...change } }] })).people[0].avatar
    expect(read({})).toEqual(avatar)
    expect(read({ beard: true, clothes: 'navy', hairColour: '#00ff88', skinTone: '#88aaff' })).toEqual({ ...avatar, beard: true, clothes: 'navy', hairColour: '#00ff88', skinTone: '#88aaff' })
    for (const change of [{ clothes: 'url(#x)' }, { clothes: '#12345' }, { hairColour: 'teal' }, { skinTone: '#ggg000' }, { beard: 'huge' }]) expect(() => read(change)).toThrow('isn’t a tree')
  })

  it.each([
    ['not JSON', 'hello'],
    ['something else', '{"people":[]}'],
    ['nothing', 'null'],
    ['no people', file({ people: undefined })],
    ['a story without a title', file({ stories: [{ personIds: ['a'], title: ' ' }] })],
    ['a story about nobody', file({ stories: [{ personIds: [], title: 'A' }] })],
    ['a story about someone else', file({ stories: [{ personIds: ['c'], title: 'A' }] })],
    ['a repeated id', file({ people: [person, person] })],
    ['an impossible date', file({ people: [{ ...person, birthYear: 1950, birthMonth: 2, birthDay: 30 }] })],
    ['month 13', file({ people: [{ ...person, birthYear: 1950, birthMonth: 13 }] })],
    ['a date that is text', file({ people: [{ ...person, birthYear: '1950' }] })],
    ['a very long name', file({ people: [{ ...person, givenName: 'x'.repeat(121) }] })],
    ['an unknown avatar', file({ people: [{ ...person, avatar: { sex: 'female', hairStyle: 'toString' } }] })],
    ['a partner who is not there', file({ partnerships: [{ partnerIds: ['a', 'c'], type: 'married' }] })],
    ['someone married to themselves', file({ partnerships: [{ partnerIds: ['a', 'a'], type: 'married' }] })],
    ['a parent who is not there', file({ parentLinks: [{ childId: 'a', parentId: 'c', kind: 'birth' }] })],
    ['an unknown kind of parent', file({ parentLinks: [{ childId: 'a', parentId: 'b', kind: 'other' }] })],
  ])('is refused: %s', (_, content) => {
    expect(() => readTree(content)).toThrow('isn’t a tree downloaded from Kin')
  })

  it('from a newer version says so', () => {
    expect(() => readTree(file({ version: 3 }))).toThrow('newer version')
  })
})
