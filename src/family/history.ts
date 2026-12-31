import { birthOf, type Day, deathOf, hasDied, isLiving, yearsBetween } from './ages.ts'
import { layoutTree } from '../tree/layout/index.ts'
import { formatDate } from './dates.ts'
import { peopleIn } from './stories.ts'
import type { Family, Person } from './types.ts'
import { joinNames, shortName } from './words.ts'

/** How long a bar runs when one end of a life is not known. */
const UNKNOWN_LENGTH = 40

export interface Life {
  person: Person
  from: number
  to: number
  /** These ends are not known, so the bar fades out. */
  fades?: 'start' | 'end'
  hasDied: boolean
}

/** Everyone with a birth or death year, in the order of the tree, so that partners are next to each other. */
export function livesOf(family: Family, today: Day): Life[] {
  return layoutTree(family)
    .people.sort((a, b) => a.row - b.row || a.x - b.x)
    .flatMap(({ person }): Life[] => {
      const { birthYear, deathYear } = person
      const died = hasDied(person)
      if (birthYear === undefined) return deathYear === undefined ? [] : [{ person, from: deathYear - UNKNOWN_LENGTH, to: deathYear, fades: 'start', hasDied: true }]
      if (deathYear !== undefined) return [{ person, from: birthYear, to: Math.max(birthYear, deathYear), hasDied: true }]
      if (isLiving(person, today)) return [{ person, from: birthYear, to: Math.max(birthYear, today.year), hasDied: false }]
      return [{ person, from: birthYear, to: Math.min(birthYear + UNKNOWN_LENGTH, today.year), fades: 'end', hasDied: died }]
    })
}

export interface HistoryEvent {
  id: string
  year: number
  month?: number
  day?: number
  people: Person[]
  text: string
}

/** Births, deaths, weddings, separations, adoptions and stories with a known year, oldest first. */
export function historyOf(family: Family): HistoryEvent[] {
  const byId = new Map(family.people.map((person) => [person.id, person]))
  const events: HistoryEvent[] = []
  const add = (id: string, date: { year?: number; month?: number; day?: number }, people: Person[], text: string) => {
    if (date.year !== undefined) events.push({ id, year: date.year, month: date.month, day: date.day, people, text })
  }

  for (const person of family.people) {
    const name = shortName(person)
    add(`birth-${person.id}`, birthOf(person), [person], `${name} is born`)
    const age = yearsBetween(birthOf(person), deathOf(person))
    add(`death-${person.id}`, deathOf(person), [person], `${name} dies${age ? `, aged ${age.isSure ? '' : 'about '}${age.years}` : ''}`)
  }
  for (const { id, partnerIds, type, startYear, startMonth, startDay, endYear, endMonth, endDay, ending } of family.partnerships) {
    const people = partnerIds.map((partnerId) => byId.get(partnerId)!)
    const names = joinNames(people.map(shortName))
    add(`start-${id}`, { year: startYear, month: startMonth, day: startDay }, people, type === 'married' ? `${names} marry` : `${names} become partners`)
    if (ending) add(`end-${id}`, { year: endYear, month: endMonth, day: endDay }, people, ending === 'divorced' ? `${names} divorce` : `${names} separate`)
  }
  // Two adoptive parents are two links, but one event.
  const joined = new Set<string>()
  for (const { childId, kind, startYear } of family.parentLinks) {
    const key = `join-${childId}-${startYear}`
    if (kind === 'birth' || startYear === undefined || joined.has(key)) continue
    joined.add(key)
    const child = byId.get(childId)!
    add(key, { year: startYear }, [child], `${shortName(child)} joins the family`)
  }
  for (const story of family.stories ?? []) {
    const people = peopleIn(family, story)
    if (people.length > 0) add(`story-${story.id}`, story, people, story.title)
  }
  return events.sort((a, b) => a.year - b.year || (a.month ?? 0) - (b.month ?? 0) || (a.day ?? 0) - (b.day ?? 0))
}

/** Such as "14 March", or nothing when only the year is known. */
export const dayInYear = ({ month, day }: HistoryEvent) => formatDate({ month, day })
