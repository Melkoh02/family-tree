import { formatDate } from './dates.ts'
import type { Family, Person } from './types.ts'

export const fullName = ({ givenName, familyName }: Person) => `${givenName} ${familyName}`.trim() || 'Unknown'

export function lifeYears({ birthYear, birthPrecision, deathYear, deathPrecision, isDeceased }: Person): string {
  const birth = birthYear ? formatDate({ year: birthYear, precision: birthPrecision }) : ''
  const death = deathYear ? formatDate({ year: deathYear, precision: deathPrecision }) : ''
  if (death) return birth ? `${birth} – ${death}` : `Died ${death}`
  if (isDeceased) return birth ? `${birth} – ?` : 'Died'
  return birth && `Born ${birth}`
}

/** People whose name contains every word typed, in any order. */
export function findPeople(people: Person[], query: string): Person[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean)
  if (words.length === 0) return []
  return people.filter((person) => {
    const name = fullName(person).toLowerCase()
    return words.every((word) => name.includes(word))
  })
}

/** Someone's ancestors, descendants and siblings, with the partners of all but the siblings. */
export function closeFamily(family: Family, personId: string): Family {
  const parents = (id: string) => family.parentLinks.filter((link) => link.childId === id).map((link) => link.parentId)
  const children = (id: string) => family.parentLinks.filter((link) => link.parentId === id).map((link) => link.childId)
  const collect = (next: (id: string) => string[]) => {
    const found = new Set([personId])
    for (const id of found) for (const other of next(id)) found.add(other)
    return found
  }

  const direct = new Set([...collect(parents), ...collect(children)])
  const keep = new Set([...direct, ...parents(personId).flatMap(children)])
  for (const { partnerIds: [a, b] } of family.partnerships) {
    if (direct.has(a)) keep.add(b)
    if (direct.has(b)) keep.add(a)
  }
  for (const childId of collect(children)) for (const parentId of parents(childId)) keep.add(parentId)

  return {
    name: family.name,
    people: family.people.filter((person) => keep.has(person.id)),
    partnerships: family.partnerships.filter(({ partnerIds }) => partnerIds.every((id) => keep.has(id))),
    parentLinks: family.parentLinks.filter((link) => keep.has(link.childId) && keep.has(link.parentId)),
  }
}
