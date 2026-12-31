import { describe, expect, it } from 'vitest'
import { ageText, isLiving, missingBirth, yearsBetween } from './ages.ts'
import type { Person } from './types.ts'

const today = { year: 2026, month: 6, day: 15 }
const person = (details: Partial<Person>): Person => ({ id: 'a', givenName: 'Ana', familyName: '', ...details })

describe('yearsBetween', () => {
  it.each([
    [{ year: 2000, month: 6, day: 15 }, { years: 26, isSure: true }],
    [{ year: 2000, month: 6, day: 16 }, { years: 25, isSure: true }],
    [{ year: 2000, month: 7 }, { years: 25, isSure: true }],
    [{ year: 2000, month: 6 }, { years: 26, isSure: false }],
    [{ year: 2000 }, { years: 26, isSure: false }],
    [{ year: 2000, month: 1, day: 1, precision: 'about' }, { years: 26, isSure: false }],
    [{ month: 6, day: 1 }, undefined],
    [{ year: 2030 }, undefined],
  ] as const)('counts from %o', (from, age) => expect(yearsBetween(from, today)).toEqual(age))
})

describe('isLiving', () => {
  it.each([
    [{}, true],
    [{ birthYear: 1916 }, true],
    [{ birthYear: 1915 }, false],
    [{ birthYear: 1990, isDeceased: true }, false],
    [{ birthYear: 1990, deathMonth: 3 }, false],
  ])('%o is %s', (details, isAlive) => expect(isLiving(person(details), today)).toBe(isAlive))
})

describe('ageText', () => {
  it.each([
    [{ birthYear: 1962, birthMonth: 3, birthDay: 14 }, '64'],
    [{ birthYear: 1938 }, 'about 88'],
    [{ birthYear: 2026, birthMonth: 2 }, 'under 1'],
    [{ birthYear: 1935, deathYear: 2009, deathMonth: 1, deathDay: 22 }, 'Died 22 January 2009, aged about 74'],
    [{ isDeceased: true }, 'Died'],
    [{ birthYear: 1850 }, ''],
    [{}, ''],
  ])('describes %o', (details, text) => expect(ageText(person(details), today)).toBe(text))
})

describe('missingBirth', () => {
  it.each([
    [{}, 'Add birth date'],
    [{ birthMonth: 3, birthDay: 1 }, 'Add the year'],
    [{ birthYear: 1960 }, 'Add the day'],
    [{ birthYear: 1890, birthPrecision: 'about' as const }, undefined],
    [{ birthYear: 1960, birthMonth: 3, birthDay: 1 }, undefined],
  ])('asks for what %o lacks', (details, missing) => expect(missingBirth(person(details))).toBe(missing))
})
