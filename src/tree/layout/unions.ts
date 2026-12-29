import type { Family, ParentKind, ParentLink, Partnership } from '../../family/types.ts'

export interface UnionChild {
  id: string
  kind: ParentKind
  startYear?: number
}

/** One or two parents, the children they share, and their partnership if they had one. */
export interface Union {
  id: string
  parentIds: string[]
  children: UnionChild[]
  partnership?: Partnership
}

const unionId = (parentIds: string[]) => [...parentIds].sort().join('+')

/** Groups partnerships and one-by-one parent links into the units a tree is drawn from. */
export function buildUnions(family: Family): Union[] {
  const unions = new Map<string, Union>()
  const getUnion = (parentIds: string[]) => {
    const id = unionId(parentIds)
    let union = unions.get(id)
    if (!union) unions.set(id, (union = { id, parentIds, children: [] }))
    return union
  }

  // A couple can marry twice; the latest partnership is the one shown.
  for (const partnership of family.partnerships) {
    const union = getUnion([...partnership.partnerIds])
    if ((partnership.startYear ?? 0) >= (union.partnership?.startYear ?? 0)) union.partnership = partnership
  }
  const arePartners = (a: string, b: string) => unions.get(unionId([a, b]))?.partnership !== undefined

  const linksByChild = new Map<string, ParentLink[]>()
  for (const link of family.parentLinks) {
    const links = linksByChild.get(link.childId)
    if (links) links.push(link)
    else linksByChild.set(link.childId, [link])
  }

  const birthYear = new Map(family.people.map((person) => [person.id, person.birthYear ?? 0]))
  const inBirthOrder = [...linksByChild].sort(([a], [b]) => (birthYear.get(a) ?? 0) - (birthYear.get(b) ?? 0))
  for (const [childId, links] of inBirthOrder) {
    const parentsOf = (kind: ParentKind) => links.filter((link) => link.kind === kind).map((link) => link.parentId)
    const addChild = (parentIds: string[], kind: ParentKind) => {
      const startYear = links.find((link) => link.kind === kind)?.startYear
      getUnion(parentIds).children.push({ id: childId, kind, startYear })
    }

    const birth = parentsOf('birth')
    const adoptive = parentsOf('adoptive')
    if (birth.length === 1 && adoptive.length === 1 && arePartners(birth[0], adoptive[0])) {
      addChild([birth[0], adoptive[0]], 'adoptive')
    } else {
      for (const [parents, kind] of [[birth, 'birth'], [adoptive, 'adoptive']] as const)
        for (let i = 0; i < parents.length; i += 2) addChild(parents.slice(i, i + 2), kind)
    }
    const foster = parentsOf('foster')
    for (let i = 0; i < foster.length; i += 2) addChild(foster.slice(i, i + 2), 'foster')

    // The line between partners already shows a step-parent, so only unusual ones get their own line.
    for (const step of parentsOf('step'))
      if (!links.some((link) => link.kind !== 'step' && arePartners(link.parentId, step))) addChild([step], 'step')
  }
  return [...unions.values()]
}
