import { assignGenerations } from '../tree/layout/generations.ts'
import { buildUnions } from '../tree/layout/unions.ts'
import { MONTHS } from './dates.ts'
import { fullName } from './people.ts'
import type { Family, Person } from './types.ts'

export const GROUPINGS = [
  { id: 'generation', label: 'Generation' },
  { id: 'name', label: 'Family name' },
  { id: 'month', label: 'Birthday month' },
] as const

export type Grouping = (typeof GROUPINGS)[number]['id']

const ORDINALS = ['First', 'Second', 'Third', 'Fourth', 'Fifth', 'Sixth', 'Seventh', 'Eighth', 'Ninth', 'Tenth']

/** Everyone's row in the tree, counted from 0. */
export const generationsOf = (family: Family) => assignGenerations(family.people.map(({ id }) => id), buildUnions(family))

const byBirth = (a: Person, b: Person) => (a.birthYear ?? 9999) - (b.birthYear ?? 9999) || fullName(a).localeCompare(fullName(b))
const byBirthday = (a: Person, b: Person) => (a.birthDay ?? 99) - (b.birthDay ?? 99) || fullName(a).localeCompare(fullName(b))
const byGivenName = (a: Person, b: Person) => fullName(a).localeCompare(fullName(b))

export function groupPeople(family: Family, by: Grouping): { title: string; people: Person[] }[] {
  const groups = new Map<string | number, Person[]>()
  const generations = by === 'generation' ? generationsOf(family) : undefined
  for (const person of family.people) {
    const key = by === 'generation' ? generations!.get(person.id)! : by === 'name' ? person.familyName : (person.birthMonth ?? 13)
    groups.set(key, [...(groups.get(key) ?? []), person])
  }

  const titleOf = (key: string | number) => {
    if (by === 'generation') return ORDINALS[key as number] ? `${ORDINALS[key as number]} generation` : `Generation ${(key as number) + 1}`
    if (by === 'name') return `${key}` || 'No family name'
    return MONTHS[(key as number) - 1] ?? 'Birthday not known'
  }
  return [...groups]
    .sort(([a], [b]) => (typeof a === 'number' ? a - (b as number) : Number(!a) - Number(!b) || a.localeCompare(b as string)))
    .map(([key, people]) => ({ title: titleOf(key), people: people.sort(by === 'generation' ? byBirth : by === 'name' ? byGivenName : byBirthday) }))
}
