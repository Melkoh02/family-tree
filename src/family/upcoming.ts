import { birthOf, type Day, deathOf, isLiving } from './ages.ts'
import type { PartialDate } from './dates.ts'
import { fullName } from './people.ts'
import type { Family, Person } from './types.ts'
import { joinNames } from './words.ts'

export type OccasionKind = 'birthday' | 'anniversary' | 'remembrance'

export interface Occasion {
  id: string
  kind: OccasionKind
  people: Person[]
  /** Such as "Ingrid Halvorsen turns 65". */
  text: string
  /** The same for any year, such as "Ingrid Halvorsen’s birthday". */
  title: string
  /** The year it all started, if known. */
  since?: number
  month: number
  day: number
  /** The next time, today included. */
  date: Day
  inDays: number
}

const DAY = 86_400_000
const time = ({ year, month, day }: Day) => Date.UTC(year, month - 1, day)
const isLeapYear = (year: number) => new Date(Date.UTC(year, 1, 29)).getUTCMonth() === 1

/** The next time a day comes round. In years without a 29 February, that day is kept on the 28th. */
export function nextTime(month: number, day: number, today: Day): Day {
  const inYear = (year: number): Day => ({ year, month, day: month === 2 && day === 29 && !isLeapYear(year) ? 28 : day })
  const thisYear = inYear(today.year)
  return time(thisYear) >= time(today) ? thisYear : inYear(today.year + 1)
}

/** Birthdays of the living, anniversaries of couples who are together, and days people died. Soonest first. */
export function upcomingOccasions(family: Family, today: Day): Occasion[] {
  const byId = new Map(family.people.map((person) => [person.id, person]))
  const occasions: Occasion[] = []
  const add = (id: string, kind: OccasionKind, people: Person[], on: PartialDate, title: string, textFor: (years: number) => string) => {
    if (on.month === undefined || on.day === undefined) return
    const date = nextTime(on.month, on.day, today)
    const since = (on.precision ?? 'exact') === 'exact' ? on.year : undefined
    const years = since === undefined ? 0 : date.year - since
    occasions.push({ id: `${kind}-${id}`, kind, people, title, text: years > 0 ? textFor(years) : title, since, month: on.month, day: on.day, date, inDays: Math.round((time(date) - time(today)) / DAY) })
  }

  for (const person of family.people) {
    const name = fullName(person)
    if (isLiving(person, today)) add(person.id, 'birthday', [person], birthOf(person), `${name}’s birthday`, (years) => `${name} turns ${years}`)
    else add(person.id, 'remembrance', [person], deathOf(person), `Remembering ${name}`, (years) => `${years} ${years === 1 ? 'year' : 'years'} since ${name} died`)
  }
  for (const { id, partnerIds, type, ending, startYear, startMonth, startDay, startPrecision } of family.partnerships) {
    const people = partnerIds.map((partnerId) => byId.get(partnerId)!)
    if (ending || !people.every((person) => isLiving(person, today))) continue
    const names = joinNames(people.map(fullName))
    const state = type === 'married' ? 'married' : 'together'
    add(id, 'anniversary', people, { year: startYear, month: startMonth, day: startDay, precision: startPrecision }, `${names}’s anniversary`, (years) => `${names}, ${years} ${years === 1 ? 'year' : 'years'} ${state}`)
  }
  return occasions.sort((a, b) => a.inDays - b.inDays || a.title.localeCompare(b.title))
}
