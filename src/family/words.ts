import { relativesOf } from './relatives.ts'
import type { Family, Person } from './types.ts'

/** Picks a word by the person's avatar. Without one, the word that fits anyone. */
export function wordFor({ avatar }: Person, male: string, female: string, either: string): string {
  return avatar?.sex === 'male' ? male : avatar?.sex === 'female' ? female : either
}

export const shortName = ({ givenName, familyName }: Person) => givenName || familyName || 'Unknown'

/** Such as "Ana", "Ana and Ben" or "Ana, Ben and Carl". */
export const joinNames = (names: string[]) => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`)

/** Someone's place in the family in a sentence or three, such as "Son of Emil and Ruth. Married to Ana." */
export function describeFamily(family: Family, person: Person): string {
  const { parents, groups } = relativesOf(family, person.id)
  const sentences: string[] = []
  const names = (people: Person[]) => joinNames(people.map(shortName))

  const birthParents = parents.filter(({ link }) => link.kind === 'birth').map((parent) => parent.person)
  const adoptiveParents = parents.filter(({ link }) => link.kind === 'adoptive').map((parent) => parent.person)
  const child = wordFor(person, 'son', 'daughter', 'child')
  if (birthParents.length > 0) sentences.push(`${wordFor(person, 'Son', 'Daughter', 'Child')} of ${names(birthParents)}`)
  if (adoptiveParents.length > 0) sentences.push(`Adopted ${child} of ${names(adoptiveParents)}`)

  const partnersWhere = (type: string, isOver: boolean) => {
    const found = groups.flatMap(({ partner, partnership }) => (partner && partnership?.type === type && !!partnership.ending === isOver ? [partner] : []))
    return [...new Set(found)]
  }
  for (const [type, isOver, text] of [['married', false, 'Married to'], ['partners', false, 'Partner of'], ['married', true, 'Formerly married to'], ['partners', true, 'Formerly with']] as const) {
    const partners = partnersWhere(type, isOver)
    if (partners.length > 0) sentences.push(`${text} ${names(partners)}`)
  }

  const children = groups.flatMap((group) => group.children).filter(({ link }) => link.kind === 'birth' || link.kind === 'adoptive').map((entry) => entry.person)
  if (children.length > 0) sentences.push(`${wordFor(person, 'Father', 'Mother', 'Parent')} of ${children.length > 3 ? `${children.length} children` : names(children)}`)
  return sentences.join('. ')
}
