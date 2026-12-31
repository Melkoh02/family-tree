import { formatDate } from '../family/dates.ts'
import type { ParentKind, Partnership } from '../family/types.ts'

/** What to say about a parent or child, unless they are one by birth. */
export const KIND_NOTES: Record<ParentKind, string> = { birth: '', adoptive: 'Adoptive', step: 'Step', foster: 'Foster' }

/** Such as "Married 1987, divorced 1994". */
export function partnershipNote(partnership: Partnership): string {
  const start = formatDate({ year: partnership.startYear, month: partnership.startMonth, day: partnership.startDay, precision: partnership.startPrecision })
  const end = formatDate({ year: partnership.endYear, month: partnership.endMonth, day: partnership.endDay, precision: partnership.endPrecision })
  const note = `${partnership.type === 'married' ? 'Married' : 'Partners'} ${start}`.trim()
  return partnership.ending ? `${note}, ${partnership.ending} ${end}`.trim() : note
}
