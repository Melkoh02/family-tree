import type { Family } from './types.ts'

const COLOURS = ['#2f5d62', '#b0701f', '#7c6a8a', '#8b3f4f', '#6b7a2f', '#4a6fa5']
export const OTHER_COLOUR = '#8a6f50'

/** A colour for each of the most common family names. The rest share one. */
export function colourNames({ people }: Family): Map<string, string> {
  const counts = new Map<string, number>()
  for (const { familyName } of people) if (familyName) counts.set(familyName, (counts.get(familyName) ?? 0) + 1)
  const names = [...counts].sort(([a, x], [b, y]) => y - x || a.localeCompare(b)).slice(0, COLOURS.length)
  return new Map(names.map(([name], i) => [name, COLOURS[i]]))
}
