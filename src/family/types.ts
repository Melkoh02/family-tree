import type { Avatar } from '../avatar/avatar.ts'

export type ParentKind = 'birth' | 'adoptive' | 'step' | 'foster'

export interface Person {
  id: string
  givenName: string
  familyName: string
  birthYear?: number
  deathYear?: number
  /** Without one, the card shows their initials. */
  avatar?: Avatar
}

export interface Partnership {
  id: string
  partnerIds: [string, string]
  type: 'married' | 'partners'
  startYear?: number
  endYear?: number
  ending?: 'divorced' | 'separated'
}

/** Parents are linked one by one, so a child can have any mix of parents. */
export interface ParentLink {
  childId: string
  parentId: string
  kind: ParentKind
  startYear?: number
}

export interface Family {
  name: string
  people: Person[]
  partnerships: Partnership[]
  parentLinks: ParentLink[]
}
