import { describe, expect, it } from 'vitest'
import { writeCalendar } from './calendar.ts'
import type { Family, Partnership, Person } from './types.ts'
import { nextTime, upcomingOccasions } from './upcoming.ts'

const today = { year: 2026, month: 12, day: 31 }
const person = (id: string, details: Partial<Person> = {}): Person => ({ id, givenName: id, familyName: '', ...details })
const familyOf = (people: Person[], partnerships: Partnership[] = []): Family => ({ name: 'Test', people, partnerships, parentLinks: [] })
const texts = (family: Family, day = today) => upcomingOccasions(family, day).map(({ text, inDays }) => [text, inDays])

describe('nextTime', () => {
  it.each([
    [12, 31, { year: 2026, month: 12, day: 31 }],
    [12, 30, { year: 2027, month: 12, day: 30 }],
    [1, 1, { year: 2027, month: 1, day: 1 }],
    [2, 29, { year: 2027, month: 2, day: 28 }],
  ])('finds %i/%i', (month, day, date) => expect(nextTime(month, day, today)).toEqual(date))

  it('keeps 29 February in leap years', () => expect(nextTime(2, 29, { year: 2028, month: 1, day: 1 })).toEqual({ year: 2028, month: 2, day: 29 }))
})

describe('upcomingOccasions', () => {
  it('lists birthdays, soonest first', () => {
    expect(texts(familyOf([person('Ana', { birthYear: 1962, birthMonth: 1, birthDay: 2 }), person('Ben', { birthMonth: 12, birthDay: 31 }), person('Carl', { birthYear: 1990 })]))).toEqual([['Ben’s birthday', 0], ['Ana turns 65', 2]])
  })

  it('does not count years from an uncertain one, or from the day itself', () => {
    expect(texts(familyOf([person('Ana', { birthYear: 1962, birthMonth: 1, birthDay: 2, birthPrecision: 'about' }), person('Baby', { birthYear: 2026, birthMonth: 12, birthDay: 31 })])).map(([text]) => text)).toEqual(['Baby’s birthday', 'Ana’s birthday'])
  })

  it('remembers people instead of giving them birthdays', () => {
    expect(texts(familyOf([person('Emil', { birthYear: 1935, birthMonth: 5, birthDay: 5, deathYear: 2009, deathMonth: 1, deathDay: 22 })]))).toEqual([['18 years since Emil died', 22]])
    expect(texts(familyOf([person('Old', { birthYear: 1850, birthMonth: 5, birthDay: 5 })]))).toEqual([])
  })

  it('lists anniversaries only while both are alive and together', () => {
    const couple = (details: Partial<Partnership> = {}): Partnership => ({ id: 'c', partnerIds: ['a', 'b'], type: 'married', startYear: 2000, startMonth: 1, startDay: 1, ...details })
    const pair = [person('a'), person('b')]
    expect(texts(familyOf(pair, [couple()]))).toEqual([['a and b, 27 years married', 1]])
    expect(texts(familyOf(pair, [couple({ type: 'partners', startYear: 2026 })]))).toEqual([['a and b, 1 year together', 1]])
    expect(texts(familyOf(pair, [couple({ ending: 'divorced' })]))).toEqual([])
    expect(texts(familyOf([person('a'), person('b', { isDeceased: true })], [couple()]))).toEqual([])
  })
})

describe('writeCalendar', () => {
  const write = (...people: Person[]) => writeCalendar('The Novaks', upcomingOccasions(familyOf(people), today), new Date('2026-12-31T10:00:00Z'))

  it('writes yearly all-day events', () => {
    expect(write(person('Ana', { birthYear: 1962, birthMonth: 1, birthDay: 2 }))).toBe(
      ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Kin//Family dates//EN', 'X-WR-CALNAME:The Novaks', 'BEGIN:VEVENT', 'UID:birthday-Ana@kin.melkoh.dev', 'DTSTAMP:20261231T100000Z', 'DTSTART;VALUE=DATE:20270102',
        'RRULE:FREQ=YEARLY', 'SUMMARY:Ana’s birthday', 'DESCRIPTION:Born in 1962', 'TRANSP:TRANSPARENT', 'END:VEVENT', 'END:VCALENDAR', ''].join('\r\n'),
    )
  })

  it('repeats 29 February on the last day of the month', () => {
    expect(write(person('Leap', { birthYear: 2000, birthMonth: 2, birthDay: 29 }))).toContain('RRULE:FREQ=YEARLY;BYMONTH=2;BYMONTHDAY=-1')
  })

  it('escapes and folds names', () => {
    const file = write(person('a', { givenName: `Zoë, ${'é'.repeat(60)}; x`, birthMonth: 1, birthDay: 2 }))
    expect(file.replaceAll('\r\n ', '')).toContain(`SUMMARY:Zoë\\, ${'é'.repeat(60)}\\; x’s birthday`)
    for (const line of file.split('\r\n')) expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75)
  })
})
