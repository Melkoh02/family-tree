import { ageFromYears, type AvatarSex } from '../../avatar/avatar.ts'
import type { Family } from '../types.ts'
import { randomAvatar } from './avatars.ts'
import { createRandom } from './random.ts'

const GIVEN_NAMES: Record<AvatarSex, string[]> = {
  female: 'Ada Beatriz Cora Edith Esme Freya Hana Ivy Julia Lena Mabel Nadia Olive Petra Rosa Selma Thea Uma Willa Yara Zoe'.split(' '),
  male: 'Anton Caleb Dmitri Elias Felix Gideon Idris Jonas Kamal Luca Milo Noah Oren Quinn Ruben Silas Tariq Viktor Yusuf'.split(' '),
}
const FAMILY_NAMES =
  'Abara Bell Castro Dahl Ekström Fontaine Grant Hale Ito Jensen Kaya Lund Marsh Nakamura Okoye Price Quist Rahman Sato Torres Usman Vega Weiss Young Zeller'.split(' ')

/** A generated family with remarriages, adoptions, single parents and the odd marriage between cousins. */
export function createLargeFamily(size: number, seed: number): Family {
  const random = createRandom(seed)
  const family: Family = { name: `A family of ${size}`, people: [], partnerships: [], parentLinks: [] }
  const isFull = () => family.people.length >= size

  const randomSex = (): AvatarSex => (random.chance(0.5) ? 'female' : 'male')
  const addPerson = (familyName: string, birthYear: number, sex = randomSex()) => {
    const dies = birthYear + random.between(55, 97)
    const id = `p${family.people.length + 1}`
    family.people.push({
      id,
      givenName: random.pick(GIVEN_NAMES[sex]),
      familyName,
      birthYear,
      deathYear: dies < 2026 ? dies : undefined,
      avatar: random.chance(birthYear < 1920 ? 0.25 : 0.65)
        ? randomAvatar(random, sex, ageFromYears({ birthYear, deathYear: dies < 2026 ? dies : undefined }) === 'old')
        : undefined,
    })
    return { id, familyName, birthYear, sex }
  }
  type Member = ReturnType<typeof addPerson>
  const partnerSex = ({ sex }: Member): AvatarSex => (random.chance(0.95) === (sex === 'male') ? 'female' : 'male')
  const addCouple = (a: Member, b: Member, startYear: number, endYear?: number) =>
    family.partnerships.push({
      id: `${a.id}+${b.id}`,
      partnerIds: [a.id, b.id],
      type: random.chance(0.85) ? 'married' : 'partners',
      startYear,
      endYear,
      ending: endYear ? 'divorced' : undefined,
    })

  let generation = [addPerson(random.pick(FAMILY_NAMES), 1790, 'male'), addPerson(random.pick(FAMILY_NAMES), 1794, 'female')]
  while (!isFull()) {
    const next: Member[] = []
    const single = new Set(generation)
    for (const member of generation) {
      if (isFull()) break
      if (!single.delete(member)) continue
      const addChildren = (parents: Member[], from: number, count: number) => {
        for (let i = 0; i < count && !isFull(); i++) {
          const child = addPerson(parents[0].familyName, from + i * random.between(1, 4))
          const isSameSex = parents.length === 2 && parents[0].sex === parents[1].sex
          const kind = isSameSex || (parents.length === 2 && random.chance(0.05)) ? 'adoptive' : 'birth'
          const startYear = kind === 'adoptive' ? child.birthYear + 2 : undefined
          for (const parent of parents) family.parentLinks.push({ childId: child.id, parentId: parent.id, kind, startYear })
          next.push(child)
        }
      }
      if (random.chance(0.06)) {
        addChildren([member], member.birthYear + 24, 1)
        continue
      }
      if (random.chance(0.12)) continue
      const cousin = random.chance(0.05) ? [...single].at(-1) : undefined
      if (cousin) single.delete(cousin)
      const partner = cousin ?? addPerson(random.pick(FAMILY_NAMES), member.birthYear + random.between(-4, 4), partnerSex(member))
      const start = member.birthYear + random.between(21, 27)
      const remarries = random.chance(0.14)
      addCouple(member, partner, start, remarries ? start + 8 : undefined)
      addChildren([member, partner], start + 1, random.between(1, 4))
      if (remarries && !isFull()) {
        const second = addPerson(random.pick(FAMILY_NAMES), member.birthYear + random.between(-2, 8), partnerSex(member))
        addCouple(member, second, start + 11)
        addChildren([member, second], start + 12, random.between(0, 2))
      }
    }
    if (next.length === 0) break
    generation = next
  }
  return family
}
