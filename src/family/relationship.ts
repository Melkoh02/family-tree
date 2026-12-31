import { fullName } from './people.ts'
import { relativesOf } from './relatives.ts'
import type { Family, Partnership, Person } from './types.ts'
import { joinNames, shortName, wordFor } from './words.ts'

/** Someone on the way from one person to another, and how they are linked to the one before. */
export interface PathStep {
  person: Person
  /** The other parent, when both people descend from the same couple. */
  partner?: Person
  via?: 'parent' | 'child' | 'partner'
}

export interface Relationship {
  /** What the first person is to the second, such as "half-aunt" or "wife’s brother". Missing when there is no word for it. */
  term?: string
  detail?: string
  /** From the first person to the second. Empty when nothing links them. */
  path: PathStep[]
}

interface Kin {
  /** Steps up from each of the two to the ancestor they share. */
  up: number
  down: number
  /** Everyone from the first to the shared ancestor and down to the second. */
  ids: string[]
  shared: string[]
  isHalf: boolean
}

const COUNT_WORDS = ['', 'once', 'twice', 'three times', 'four times', 'five times', 'six times']
const ORDINALS = ['', 'first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth']

const isFamilyKind = (kind: string) => kind === 'birth' || kind === 'adoptive'
/** Such as "great-aunt or great-uncle". */
const prefixed = (prefix: string, words: string) => words.split(' or ').map((word) => prefix + word).join(' or ')

function kinTerm({ up, down, isHalf }: Kin, person: Person): string {
  const word = (male: string, female: string, either: string) => wordFor(person, male, female, either)
  const half = isHalf ? 'half-' : ''
  if (up === 0) return down === 1 ? word('father', 'mother', 'parent') : 'great-'.repeat(down - 2) + word('grandfather', 'grandmother', 'grandparent')
  if (down === 0) return up === 1 ? word('son', 'daughter', 'child') : 'great-'.repeat(up - 2) + word('grandson', 'granddaughter', 'grandchild')
  if (up === 1 && down === 1) return half + word('brother', 'sister', 'sibling')
  if (up === 1) return prefixed(half + 'great-'.repeat(down - 2), word('uncle', 'aunt', 'aunt or uncle'))
  if (down === 1) return prefixed(half + 'great-'.repeat(up - 2), word('nephew', 'niece', 'niece or nephew'))
  const degree = Math.min(up, down) - 1
  const removed = Math.abs(up - down)
  const cousin = `${isHalf ? 'half ' : ''}${ORDINALS[degree] ?? `${degree}th`} cousin`
  return removed === 0 ? cousin : `${cousin} ${COUNT_WORDS[removed] ?? `${removed} times`} removed`
}

const partnerWord = ({ type, ending }: Partnership, person: Person) =>
  (ending ? 'former ' : '') + (type === 'married' ? wordFor(person, 'husband', 'wife', 'spouse') : 'partner')

/** Works out how people in one family are related. */
export function createRelationshipFinder(family: Family) {
  const byId = new Map(family.people.map((person) => [person.id, person]))
  const find = (id: string) => byId.get(id)!
  const listsOf = <T,>(entries: [string, T][]) => {
    const lists = new Map<string, T[]>()
    for (const [id, entry] of entries) lists.set(id, [...(lists.get(id) ?? []), entry])
    return (id: string) => lists.get(id) ?? []
  }
  const parentsOf = listsOf(family.parentLinks.map((link) => [link.childId, link]))
  const childrenOf = listsOf(family.parentLinks.map((link) => [link.parentId, link]))
  // Current partners come before former ones.
  const partnershipsOf = listsOf(
    [...family.partnerships]
      .sort((a, b) => Number(!!a.ending) - Number(!!b.ending))
      .flatMap((partnership) => partnership.partnerIds.map((id): [string, { id: string; partnership: Partnership }] => [id, { id: partnership.partnerIds.find((other) => other !== id)!, partnership }])),
  )

  /** Everyone above someone, with how far up they are and who is below them on the way. */
  const ancestorsOf = (id: string) => {
    const found = new Map<string, { distance: number; below?: string }>([[id, { distance: 0 }]])
    for (const [current, { distance }] of found)
      for (const { parentId, kind } of parentsOf(current))
        if (isFamilyKind(kind) && !found.has(parentId)) found.set(parentId, { distance: distance + 1, below: current })
    return found
  }

  const kinOf = (a: string, b: string): Kin | undefined => {
    const [above, other] = [ancestorsOf(a), ancestorsOf(b)]
    let best: Pick<Kin, 'up' | 'down' | 'shared'> | undefined
    for (const [id, { distance: up }] of above) {
      const down = other.get(id)?.distance
      if (down === undefined) continue
      if (!best || up + down < best.up + best.down) best = { up, down, shared: [id] }
      else if (up === best.up && down === best.down) best.shared.push(id)
    }
    if (!best) return undefined

    const chain = (from: Map<string, { below?: string }>) => {
      const ids = [best.shared[0]]
      for (let below = from.get(ids[0])!.below; below; below = from.get(below)!.below) ids.push(below)
      return ids
    }
    const [toA, toB] = [chain(above), chain(other)]
    // Only the parents that these two children have in common count, so both have to come from the same couple.
    const shared = best.shared.filter((id) => id === toA[0] || (parentsOf(toA[1] ?? '').some((link) => link.parentId === id) && parentsOf(toB[1] ?? '').some((link) => link.parentId === id)))
    const isHalf = toA.length > 1 && toB.length > 1 && relativesOf(family, toA[1]).siblings.some(({ person, isHalf: half }) => half && person.id === toB[1])
    return { ...best, shared, ids: [...toA.reverse(), ...toB.slice(1)], isHalf }
  }

  const kinPath = ({ ids, up, shared }: Kin): PathStep[] =>
    ids.map((id, i) => ({
      person: find(id),
      partner: i === up && up > 0 && i < ids.length - 1 && shared[1] ? find(shared[1]) : undefined,
      via: i === 0 ? undefined : i <= up ? 'parent' : 'child',
    }))

  const through = (path: PathStep[]) => {
    const names = path.slice(1, -1).map(({ person }) => shortName(person))
    return names.length > 0 ? `Through ${joinNames(names)}.` : undefined
  }

  const kinRelationship = (kin: Kin, a: string, b: string): Relationship => {
    const path = kinPath(kin)
    const shared = joinNames(kin.shared.map((id) => shortName(find(id))))
    let term = kinTerm(kin, find(a))
    const parentLink = kin.ids.length === 2 && [...parentsOf(a), ...parentsOf(b)].find(({ childId, parentId }) => kin.ids.includes(childId) && kin.ids.includes(parentId))
    if (parentLink && parentLink.kind === 'adoptive') term = `${kin.up === 0 ? 'adoptive' : 'adopted'} ${term}`
    const detail =
      kin.up === 0 || kin.down === 0 ? through(path)
      : kin.up === 1 && kin.down === 1 ? (kin.isHalf ? `They share one parent, ${shared}.` : `Both are children of ${shared}.`)
      : `The closest ${kin.shared.length > 1 ? 'ancestors they share are' : 'ancestor they share is'} ${shared}.`
    return { term, detail, path }
  }

  const partnerRelationship = (a: string, b: string): Relationship | undefined => {
    const link = partnershipsOf(a).find(({ id }) => id === b)
    if (!link) return undefined
    const kin = kinOf(a, b)
    return {
      term: partnerWord(link.partnership, find(a)),
      detail: kin && `${shortName(find(a))} is also ${shortName(find(b))}’s ${kinTerm(kin, find(a))}.`,
      path: [{ person: find(a) }, { person: find(b), via: 'partner' }],
    }
  }

  /** Step and foster parents, who are linked to the child but not family by birth or adoption. */
  const stepRelationship = (a: string, b: string): Relationship | undefined => {
    const down = parentsOf(b).find(({ parentId }) => parentId === a)
    const link = down ?? parentsOf(a).find(({ parentId }) => parentId === b)
    if (!link) return undefined
    const person = find(a)
    const word = down ? wordFor(person, 'father', 'mother', 'parent') : wordFor(person, 'son', 'daughter', 'child')
    return {
      term: link.kind === 'foster' ? `foster ${word}` : word === 'parent' ? 'step-parent' : `step${word}`,
      path: [{ person }, { person: find(b), via: down ? 'child' : 'parent' }],
    }
  }

  /** Relatives of a partner, and partners of a relative. */
  const inLawRelationship = (a: string, b: string): Relationship | undefined => {
    const person = find(a)
    const found: { size: number; relationship: Relationship }[] = []
    const add = (kin: Kin, partnership: Partnership, path: PathStep[], term: string) => {
      const size = kin.up + kin.down + (partnership.ending ? 100 : 0)
      found.push({ size, relationship: { term, detail: through(path), path } })
    }

    for (const { id: partnerId, partnership } of partnershipsOf(b)) {
      const kin = kinOf(a, partnerId)
      if (!kin) continue
      const { up, down } = kin
      const isMarried = partnership.type === 'married' && !partnership.ending
      const short =
        isMarried && up === 0 && down === 1 ? wordFor(person, 'father-in-law', 'mother-in-law', 'parent-in-law')
        : isMarried && up === 1 && down === 1 ? wordFor(person, 'brother-in-law', 'sister-in-law', 'sibling-in-law')
        : !partnership.ending && up === 1 && down === 0 ? wordFor(person, 'stepson', 'stepdaughter', 'stepchild')
        : undefined
      add(kin, partnership, [...kinPath(kin), { person: find(b), via: 'partner' }], short ?? `${partnerWord(partnership, find(partnerId))}’s ${kinTerm(kin, person)}`)
    }
    for (const { id: partnerId, partnership } of partnershipsOf(a)) {
      const kin = kinOf(partnerId, b)
      if (!kin) continue
      const { up, down } = kin
      const isMarried = partnership.type === 'married' && !partnership.ending
      const short =
        isMarried && up === 1 && down === 0 ? wordFor(person, 'son-in-law', 'daughter-in-law', 'child-in-law')
        : isMarried && up === 1 && down === 1 ? wordFor(person, 'brother-in-law', 'sister-in-law', 'sibling-in-law')
        : !partnership.ending && up === 0 && down === 1 ? wordFor(person, 'stepfather', 'stepmother', 'step-parent')
        : undefined
      const [first, ...rest] = kinPath(kin)
      add(kin, partnership, [{ person }, { ...first, via: 'partner' }, ...rest], short ?? `${kinTerm(kin, find(partnerId))}’s ${partnerWord(partnership, person)}`)
    }
    return found.sort((x, y) => x.size - y.size)[0]?.relationship
  }

  const stepSiblings = (a: string, b: string): Relationship | undefined => {
    for (const { parentId, kind } of parentsOf(a))
      for (const other of parentsOf(b)) {
        if (!isFamilyKind(kind) || !isFamilyKind(other.kind)) continue
        if (!partnershipsOf(parentId).some(({ id, partnership }) => id === other.parentId && !partnership.ending)) continue
        const path: PathStep[] = [{ person: find(a) }, { person: find(parentId), via: 'parent' }, { person: find(other.parentId), via: 'partner' }, { person: find(b), via: 'child' }]
        return { term: wordFor(find(a), 'stepbrother', 'stepsister', 'stepsibling'), detail: through(path), path }
      }
    return undefined
  }

  /** The shortest way from one to the other over any links. */
  const anyLink = (a: string, b: string): Relationship => {
    const from = new Map<string, { id?: string; via?: PathStep['via'] }>([[a, {}]])
    for (const [id] of from) {
      if (id === b) break
      const next: [string, PathStep['via']][] = [
        ...parentsOf(id).map((link): [string, PathStep['via']] => [link.parentId, 'parent']),
        ...childrenOf(id).map((link): [string, PathStep['via']] => [link.childId, 'child']),
        ...partnershipsOf(id).map((link): [string, PathStep['via']] => [link.id, 'partner']),
      ]
      for (const [other, via] of next) if (!from.has(other)) from.set(other, { id, via })
    }
    if (!from.has(b)) return { path: [] }
    const path: PathStep[] = []
    for (let id: string | undefined = b; id; id = from.get(id)!.id) path.unshift({ person: find(id), via: from.get(id)!.via })
    return { detail: through(path), path }
  }

  /** What `a` is to `b`. */
  return (a: string, b: string): Relationship => {
    const partners = partnerRelationship(a, b)
    if (partners) return partners
    const kin = kinOf(a, b)
    return kin ? kinRelationship(kin, a, b) : (stepRelationship(a, b) ?? inLawRelationship(a, b) ?? stepSiblings(a, b) ?? anyLink(a, b))
  }
}

/** Such as "Maya is Noor’s half-aunt". Uses full names when both have the same first name. */
export function relationshipSentence(a: Person, b: Person, { term, path }: Relationship): string {
  const [first, second] = shortName(a) === shortName(b) ? [fullName(a), fullName(b)] : [shortName(a), shortName(b)]
  if (term) return `${first} is ${second}’s ${term}`
  return path.length > 0 ? `${first} and ${second} are linked, but not related` : `Nothing in this tree links ${first} and ${second}`
}
