import { dateProblem, type PartialDate, type Precision } from '../family/dates.ts'
import type { Partnership, PersonDetails } from '../family/types.ts'

/** Something to fix in a form before it can be saved. */
export class FormProblem extends Error {}

export const readText = (values: FormData, name: string) => String(values.get(name) ?? '').trim()

/** Reads the controls back. Throws what is wrong with the date, to show in the form. */
export function readDate(values: FormData, name: string, label: string): PartialDate {
  const number = (part: string) => {
    const typed = readText(values, `${name}${part}`)
    return typed === '' ? undefined : /^\d+$/.test(typed) ? Number(typed) : Number.NaN
  }
  const date: PartialDate = {
    year: number('Year'),
    month: number('Month'),
    day: number('Day'),
    precision: (readText(values, `${name}Precision`) || 'exact') as Precision,
  }
  const problem = dateProblem(date)
  if (problem) throw new FormProblem(`${label}: ${problem}`)
  return date
}

/** Reads a form, giving back the problem as text if there is one. */
export function readForm<T>(read: () => T): T | string {
  try {
    return read()
  } catch (error) {
    if (error instanceof FormProblem) return error.message
    throw error
  }
}

export function readPerson(values: FormData): PersonDetails {
  const birth = readDate(values, 'birth', 'Born')
  const isDeceased = values.has('isDeceased')
  const death = isDeceased ? readDate(values, 'death', 'Died') : {}
  if (birth.year && death.year && birth.precision === 'exact' && death.precision === 'exact' && death.year < birth.year)
    throw new FormProblem('Died: that is before they were born.')
  return {
    givenName: readText(values, 'givenName'),
    familyName: readText(values, 'familyName'),
    birthYear: birth.year,
    birthMonth: birth.month,
    birthDay: birth.day,
    birthPrecision: birth.precision,
    birthPlace: readText(values, 'birthPlace'),
    deathYear: death.year,
    deathMonth: death.month,
    deathDay: death.day,
    deathPrecision: death.precision,
    deathPlace: isDeceased ? readText(values, 'deathPlace') : '',
    isDeceased,
  }
}

export function readPartnership(values: FormData): Omit<Partnership, 'id' | 'partnerIds'> {
  const start = readDate(values, 'start', 'Together since')
  const ending = (readText(values, 'ending') || undefined) as Partnership['ending']
  const end = ending ? readDate(values, 'end', 'Ended') : {}
  if (start.year && end.year && start.precision === 'exact' && end.precision === 'exact' && end.year < start.year)
    throw new FormProblem('Ended: that is before it started.')
  return {
    type: readText(values, 'type') as Partnership['type'],
    startYear: start.year,
    startMonth: start.month,
    startDay: start.day,
    startPrecision: start.precision,
    endYear: end.year,
    endMonth: end.month,
    endDay: end.day,
    endPrecision: end.precision,
    ending,
  }
}
