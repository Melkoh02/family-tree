import { ageFromYears, type Avatar, type AvatarSex } from '../../avatar/avatar.ts'
import type { Family, ParentKind, Partnership, Person, Story } from '../types.ts'
import { randomAvatar } from './avatars.ts'
import { createRandom } from './random.ts'

type Dates = { from?: number; to?: number; type?: Partnership['type']; ending?: Partnership['ending'] }

/** Short way to write sample families by hand. Ids are the lower-case given names. */
export function createFamily(name: string, seed = 1) {
  const family: Family = { name, people: [], partnerships: [], parentLinks: [] }
  const random = createRandom(seed)

  const builder = {
    family,
    /** `avatar: null` shows initials. Left out, a random avatar is drawn. */
    person(fullName: string, sex: AvatarSex = 'female', birthYear?: number, deathYear?: number, avatar?: Avatar | null) {
      const [givenName, ...rest] = fullName.split(' ')
      const id = givenName.toLowerCase()
      if (family.people.some((person) => person.id === id)) throw new Error(`Two people called ${id}`)
      const drawn = randomAvatar(random, sex, ageFromYears({ birthYear, deathYear }) === 'old')
      family.people.push({
        id,
        givenName,
        familyName: rest.join(' '),
        birthYear,
        deathYear,
        avatar: avatar === null ? undefined : (avatar ?? drawn),
      })
      return builder
    },
    /** Adds what `person` has no room for, such as a birthday. */
    details(id: string, details: Partial<Person>) {
      Object.assign(family.people.find((person) => person.id === id)!, details)
      return builder
    },
    couple(a: string, b: string, { from, to, type = 'married', ending }: Dates = {}) {
      family.partnerships.push({
        id: `${a}+${b}`,
        partnerIds: [a, b],
        type,
        startYear: from,
        endYear: to,
        ending: ending ?? (to ? 'divorced' : undefined),
      })
      return builder
    },
    /** The day a couple's partnership started. */
    wedding(a: string, b: string, startMonth: number, startDay: number) {
      Object.assign(family.partnerships.find(({ id }) => id === `${a}+${b}`)!, { startMonth, startDay })
      return builder
    },
    story(title: string, personIds: string[], details: Partial<Story> = {}) {
      family.stories = [...(family.stories ?? []), { id: `story-${(family.stories?.length ?? 0) + 1}`, title, personIds, body: '', place: '', ...details }]
      return builder
    },
    children(parents: string[], children: string[], kind: ParentKind = 'birth', startYear?: number) {
      for (const childId of children)
        for (const parentId of parents) family.parentLinks.push({ childId, parentId, kind, startYear })
      return builder
    },
  }
  return builder
}
