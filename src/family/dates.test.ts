import { describe, expect, it } from 'vitest'
import { dateProblem, formatDate } from './dates.ts'

describe('dateProblem', () => {
  it.each([{}, { year: 1960 }, { year: 1960, month: 5 }, { month: 5, day: 14 }, { month: 2, day: 29 }, { year: 2000, month: 2, day: 29 }, { year: 1890, precision: 'about' }] as const)(
    'accepts %o',
    (date) => expect(dateProblem(date)).toBeUndefined(),
  )

  it.each([
    [{ year: 1900, month: 2, day: 29 }, 'February 1900 has 28 days.'],
    [{ month: 4, day: 31 }, 'April has 30 days.'],
    [{ month: 5, day: 0 }, 'May has 31 days.'],
    [{ year: 1960, day: 3 }, 'Choose a month too.'],
    [{ month: 5, day: 3, precision: 'about' }, 'Add a year, or choose “Exactly”.'],
    [{ year: Number.NaN }, 'Use only numbers.'],
    [{ year: 0 }, 'Use a year between 1 and 9999.'],
  ] as const)('explains %o', (date, problem) => expect(dateProblem(date)).toBe(problem))
})

describe('formatDate', () => {
  it.each([
    [{ year: 1960, month: 5, day: 14 }, '14 May 1960'],
    [{ year: 1960, month: 5 }, 'May 1960'],
    [{ month: 5, day: 14 }, '14 May'],
    [{ year: 1890, precision: 'about' }, 'about 1890'],
    [{}, ''],
  ] as const)('writes %o as %s', (date, text) => expect(formatDate(date)).toBe(text))
})
