/** What a viewer gets to see of a tree. The database checks and applies it, so nothing left out ever reaches them. */
export interface ShareLimits {
  dates: 'all' | 'years' | 'none'
  /** For people who are alive: the same as for everyone, only their names, or not even those. */
  living: 'same' | 'names' | 'hidden'
  places: boolean
  stories: boolean
  /** Only these people. Everyone when left out. */
  people?: string[]
}

export const NO_LIMITS: ShareLimits = { dates: 'all', living: 'same', places: true, stories: true }
export const NAMES_ONLY: ShareLimits = { dates: 'none', living: 'same', places: false, stories: false }

const isSame = (a: ShareLimits, b: ShareLimits) => a.dates === b.dates && a.living === b.living && a.places === b.places && a.stories === b.stories
export const detailsOf = (limits: ShareLimits) => (isSame(limits, NO_LIMITS) ? 'all' : isSame(limits, NAMES_ONLY) ? 'names' : 'custom')

/** What to save. Nothing when nothing is limited. */
export const savedLimits = (limits: ShareLimits) => (!limits.people && isSame(limits, NO_LIMITS) ? undefined : limits)

/** Such as "14 people, only years, no stories". */
export function describeLimits(limits: ShareLimits | undefined): string {
  if (!limits) return 'Sees everything'
  const parts = [limits.people ? `${limits.people.length} ${limits.people.length === 1 ? 'person' : 'people'}` : 'everyone']
  if (detailsOf(limits) === 'names') parts.push('only names and relationships')
  else {
    if (limits.dates !== 'all') parts.push(limits.dates === 'years' ? 'only years' : 'no dates')
    if (limits.living !== 'same') parts.push(limits.living === 'names' ? 'only names of living people' : 'living people hidden')
    if (!limits.places) parts.push('no places')
    if (!limits.stories) parts.push('no stories')
  }
  return `Sees ${parts.join(', ')}`
}
