import type { Avatar } from '../avatar/avatar.ts'
import type { PartialDate, Precision } from './dates.ts'

export const PARENT_KINDS = [
  { id: 'birth', label: 'Birth' },
  { id: 'adoptive', label: 'Adoptive' },
  { id: 'step', label: 'Step' },
  { id: 'foster', label: 'Foster' },
] as const

export type ParentKind = (typeof PARENT_KINDS)[number]['id']

export interface Person {
  id: string
  givenName: string
  familyName: string
  birthYear?: number
  birthMonth?: number
  birthDay?: number
  birthPrecision?: Precision
  birthPlace?: string
  deathYear?: number
  deathMonth?: number
  deathDay?: number
  deathPrecision?: Precision
  deathPlace?: string
  /** For someone known to have died when the date is not known. */
  isDeceased?: boolean
  /** Without one, the card shows their initials. */
  avatar?: Avatar
  /** When a saved person last changed, to notice someone else's changes before saving over them. */
  updatedAt?: string
}

/** What the person form asks for. */
export type PersonDetails = Omit<Person, 'id' | 'avatar' | 'updatedAt'>

export interface Partnership {
  id: string
  partnerIds: [string, string]
  type: 'married' | 'partners'
  startYear?: number
  startMonth?: number
  startDay?: number
  startPrecision?: Precision
  endYear?: number
  endMonth?: number
  endDay?: number
  endPrecision?: Precision
  ending?: 'divorced' | 'separated'
}

/** Parents are linked one by one, so a child can have any mix of parents. */
export interface ParentLink {
  /** Only saved links have one. */
  id?: string
  childId: string
  parentId: string
  kind: ParentKind
  startYear?: number
}

/** Something that happened, or a tale worth keeping. */
export interface Story extends PartialDate {
  id: string
  /** Can include people who were removed from the tree. */
  personIds: string[]
  title: string
  body: string
  place: string
  /** When a saved story last changed. */
  updatedAt?: string
}

/** What the story form asks for. */
export type StoryDetails = Omit<Story, 'id' | 'updatedAt'>

export interface Family {
  name: string
  people: Person[]
  partnerships: Partnership[]
  parentLinks: ParentLink[]
  stories?: Story[]
}
