import type { Family, ParentLink, Partnership, Person } from './types.ts'

export interface FamilyGroup {
  /** Missing for children whose other parent is not known. */
  partner?: Person
  partnership?: Partnership
  children: { person: Person; link: ParentLink }[]
}

export interface Relatives {
  parents: { person: Person; link: ParentLink }[]
  siblings: { person: Person; isHalf: boolean }[]
  /** Children, grouped by the partner or other parent they were had with. */
  groups: FamilyGroup[]
}

const byBirth = (a: { person: Person }, b: { person: Person }) => (a.person.birthYear ?? Infinity) - (b.person.birthYear ?? Infinity) || 0

/** Someone's immediate family. Siblings are worked out from shared parents, never stored. */
export function relativesOf({ people, partnerships, parentLinks }: Family, id: string): Relatives {
  const byId = new Map(people.map((person) => [person.id, person]))
  const find = (personId: string) => byId.get(personId)!
  const parentsOf = (childId: string) => parentLinks.filter((link) => link.childId === childId)
  // Step and foster parents do not make their other children siblings.
  const familyParents = (childId: string) =>
    new Set(parentsOf(childId).filter(({ kind }) => kind === 'birth' || kind === 'adoptive').map(({ parentId }) => parentId))

  const groups: FamilyGroup[] = partnerships
    .filter(({ partnerIds }) => partnerIds.includes(id))
    .sort((a, b) => (a.startYear ?? 0) - (b.startYear ?? 0))
    .map((partnership) => ({ partnership, partner: find(partnership.partnerIds.find((other) => other !== id)!), children: [] }))
  for (const link of parentLinks) {
    if (link.parentId !== id) continue
    const others = parentsOf(link.childId).map(({ parentId }) => parentId).filter((other) => other !== id)
    let group = groups.find(({ partner }) => partner && others.includes(partner.id))
    if (!group) {
      // Two birth parents belong together even if they were never a couple.
      const other = parentsOf(link.childId).find(({ parentId, kind }) => parentId !== id && kind === link.kind)?.parentId
      group = groups.find(({ partner }) => partner?.id === other)
      if (!group) groups.push((group = { partner: other === undefined ? undefined : find(other), children: [] }))
    }
    if (!group.children.some(({ person }) => person.id === link.childId)) group.children.push({ person: find(link.childId), link })
  }
  for (const group of groups) group.children.sort(byBirth)

  const own = familyParents(id)
  const siblingIds = new Set(parentLinks.filter(({ parentId, childId }) => own.has(parentId) && childId !== id).map(({ childId }) => childId))
  const siblings = [...siblingIds].flatMap((siblingId) => {
    const theirs = familyParents(siblingId)
    const shared = [...theirs].filter((parentId) => own.has(parentId)).length
    if (shared === 0) return []
    return [{ person: find(siblingId), isHalf: shared === 1 && own.size > 1 && theirs.size > 1 }]
  })

  return { parents: parentsOf(id).map((link) => ({ person: find(link.parentId), link })), siblings: siblings.sort(byBirth), groups }
}
