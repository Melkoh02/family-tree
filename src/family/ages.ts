import { formatDate, type PartialDate } from './dates.ts'
import type { Person } from './types.ts'

export interface Day {
  year: number
  month: number
  day: number
}

export const dayOf = (date: Date): Day => ({ year: date.getFullYear(), month: date.getMonth() + 1, day: date.getDate() })

/** Nobody is assumed to be alive past this age. */
const OLDEST = 110

export const birthOf = (person: Person): PartialDate => ({ year: person.birthYear, month: person.birthMonth, day: person.birthDay, precision: person.birthPrecision })
export const deathOf = (person: Person): PartialDate => ({ year: person.deathYear, month: person.deathMonth, day: person.deathDay, precision: person.deathPrecision })

const isExact = ({ precision = 'exact' }: PartialDate) => precision === 'exact'

export const hasDied = (person: Person) => person.isDeceased === true || person.deathYear !== undefined || person.deathMonth !== undefined

export const isLiving = (person: Person, today: Day) => !hasDied(person) && !(person.birthYear !== undefined && today.year - person.birthYear > OLDEST)

/** Whole years from one date to another. Not sure when a missing day or month could make it one less. */
export function yearsBetween(from: PartialDate, to: PartialDate): { years: number; isSure: boolean } | undefined {
  if (from.year === undefined || to.year === undefined || to.year < from.year) return undefined
  const years = to.year - from.year
  const isSure = isExact(from) && isExact(to)
  if (from.month === undefined || to.month === undefined) return { years, isSure: false }
  if (from.month !== to.month) return { years: Math.max(0, from.month > to.month ? years - 1 : years), isSure }
  if (from.day === undefined || to.day === undefined) return { years, isSure: false }
  return { years: Math.max(0, from.day > to.day ? years - 1 : years), isSure }
}

function yearsText(from: PartialDate, to: PartialDate): string {
  const age = yearsBetween(from, to)
  if (!age) return ''
  if (age.years === 0) return 'under 1'
  return age.isSure ? `${age.years}` : `about ${age.years}`
}

/** Such as "64", "about 88" or "Died 22 January 2009, aged about 74". Empty when nothing is known. */
export function ageText(person: Person, today: Day): string {
  if (isLiving(person, today)) return yearsText(birthOf(person), today)
  if (!hasDied(person)) return ''
  const age = yearsText(birthOf(person), deathOf(person))
  return [`Died ${formatDate(deathOf(person))}`.trim(), age && `aged ${age}`].filter(Boolean).join(', ')
}

/** What to add so that someone's birthday and age are known. An "about" or "before" date counts as all there is to know. */
export function missingBirth(person: Person): string | undefined {
  const { year, month, day } = birthOf(person)
  if (year === undefined) return month === undefined ? 'Add birth date' : 'Add the year'
  return day === undefined && isExact(birthOf(person)) ? 'Add the day' : undefined
}
