import type { Day } from './ages.ts'
import type { Occasion } from './upcoming.ts'

const two = (value: number) => `${value}`.padStart(2, '0')
const compact = ({ year, month, day }: Day) => `${`${year}`.padStart(4, '0')}${two(month)}${two(day)}`
const escape = (text: string) => text.replace(/[\\;,]/g, '\\$&').replace(/\r?\n/g, '\\n')

/** Calendar files allow 75 bytes to a line. Longer ones go on after a line break and a space. */
function fold(line: string): string {
  const encoder = new TextEncoder()
  const lines = ['']
  let size = 0
  for (const character of line) {
    const bytes = encoder.encode(character).length
    if (size + bytes > 74) {
      lines.push('')
      size = 0
    }
    lines[lines.length - 1] += character
    size += bytes
  }
  return lines.join('\r\n ')
}

const NOTES = { birthday: 'Born in', anniversary: 'Together since', remembrance: 'Died in' }

/** Occasions as a calendar file, repeating every year. Adding a newer file replaces what the older one added, where the calendar supports that. */
export function writeCalendar(name: string, occasions: Occasion[], now = new Date()): string {
  const stamp = now.toISOString().replace(/[-:]|\.\d+/g, '')
  const events = occasions.flatMap(({ id, kind, title, since, month, day, date }) => [
    'BEGIN:VEVENT',
    `UID:${id}@kin.melkoh.dev`,
    `DTSTAMP:${stamp}`,
    `DTSTART;VALUE=DATE:${compact(date)}`,
    // The last day of February, so that it also comes round in years without a 29th.
    month === 2 && day === 29 ? 'RRULE:FREQ=YEARLY;BYMONTH=2;BYMONTHDAY=-1' : 'RRULE:FREQ=YEARLY',
    `SUMMARY:${escape(title)}`,
    ...(since === undefined ? [] : [`DESCRIPTION:${NOTES[kind]} ${since}`]),
    'TRANSP:TRANSPARENT',
    'END:VEVENT',
  ])
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Kin//Family dates//EN', `X-WR-CALNAME:${escape(name)}`, ...events, 'END:VCALENDAR']
  return lines.map((line) => `${fold(line)}\r\n`).join('')
}
