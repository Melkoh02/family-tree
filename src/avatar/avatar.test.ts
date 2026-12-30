import { describe, expect, it } from 'vitest'
import { ageFromYears, canHaveBeard } from './avatar.ts'

describe('ageFromYears', () => {
  it.each([
    [2014, 'child'],
    [2013, 'teen'],
    [2009, 'teen'],
    [2008, 'adult'],
    [1962, 'adult'],
    [1961, 'old'],
  ] as const)('someone born in %i is %s in 2026', (birthYear, age) => {
    expect(ageFromYears({ birthYear }, 2026)).toBe(age)
  })

  it('stops at the age someone died', () => {
    expect(ageFromYears({ birthYear: 1900, deathYear: 1917 }, 2026)).toBe('teen')
  })

  it('treats someone without a birth year as an adult', () => {
    expect(ageFromYears({ deathYear: 1990 }, 2026)).toBe('adult')
  })
})

describe('canHaveBeard', () => {
  it('is only for grown men', () => {
    expect(canHaveBeard('male', 'adult')).toBe(true)
    expect(canHaveBeard('male', 'old')).toBe(true)
    expect(canHaveBeard('male', 'teen')).toBe(false)
    expect(canHaveBeard('female', 'adult')).toBe(false)
  })
})
