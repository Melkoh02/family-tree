export const PRECISIONS = [
  { id: 'exact', label: 'Exactly' },
  { id: 'about', label: 'About' },
  { id: 'before', label: 'Before' },
  { id: 'after', label: 'After' },
] as const

export type Precision = (typeof PRECISIONS)[number]['id']

/** Any part can be missing: only a year, or a birthday without its year. */
export interface PartialDate {
  year?: number
  month?: number
  day?: number
  /** How sure the year is. Exact when left out. */
  precision?: Precision
}

export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

const isLeapYear = (year: number) => year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0)

/** What is wrong with a date, following the same rules as the database. */
export function dateProblem({ year, month, day, precision = 'exact' }: PartialDate): string | undefined {
  if ([year, month, day].some((part) => part !== undefined && !Number.isInteger(part))) return 'Use only numbers.'
  if (year !== undefined && (year < 1 || year > 9999)) return 'Use a year between 1 and 9999.'
  if (day !== undefined && month === undefined) return 'Choose a month too.'
  if (precision !== 'exact' && year === undefined) return 'Add a year, or choose “Exactly”.'
  if (day !== undefined && month !== undefined) {
    const days = month === 2 ? (year === undefined || isLeapYear(year) ? 29 : 28) : [4, 6, 9, 11].includes(month) ? 30 : 31
    if (day < 1 || day > days) return `${MONTHS[month - 1]}${month === 2 && year !== undefined ? ` ${year}` : ''} has ${days} days.`
  }
  return undefined
}

/** Such as "14 May 1960", "May 1960", "14 May" or "about 1960". */
export function formatDate({ year, month, day, precision = 'exact' }: PartialDate): string {
  const date = [day, month && MONTHS[month - 1], year].filter(Boolean).join(' ')
  return precision === 'exact' || !date ? date : `${precision} ${date}`
}
