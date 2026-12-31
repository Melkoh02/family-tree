import { forceCollide, forceLink, forceManyBody, forceSimulation, forceX, forceY, type SimulationNodeDatum } from 'd3-force'
import type { Family, Person } from '../family/types.ts'
import { layoutTree } from '../tree/layout/index.ts'

export const NODE_WIDTH = 116
export const NODE_SIZE = 84
const MARGIN = 40
/** More people than this at once become a tangle. */
export const MAX_IN_WEB = 60

export interface WebLink {
  id: string
  ends: [string, string]
  kind: 'couple' | 'ended' | 'birth' | 'other'
}

export interface WebLayout {
  /** Top left corners. */
  people: { person: Person; x: number; y: number }[]
  links: WebLink[]
  width: number
  height: number
}

export function linksIn({ partnerships, parentLinks }: Family): WebLink[] {
  const couples = new Map<string, WebLink>()
  for (const { partnerIds, ending } of partnerships) {
    const id = [...partnerIds].sort().join('+')
    // A couple who married again are together, whichever came first.
    if (!ending || !couples.has(id)) couples.set(id, { id, ends: partnerIds, kind: ending ? 'ended' : 'couple' })
  }
  const children = parentLinks.map(({ parentId, childId, kind }): WebLink => ({ id: `${parentId}>${childId}>${kind}`, ends: [parentId, childId], kind: kind === 'birth' ? 'birth' : 'other' }))
  return [...couples.values(), ...children]
}

/** Whoever is linked to the most people. The family can't be empty. */
export function mostLinked(family: Family): { person: Person; count: number } {
  const linked = new Map<string, Set<string>>(family.people.map(({ id }) => [id, new Set()]))
  for (const { ends: [a, b] } of linksIn(family)) {
    linked.get(a)!.add(b)
    linked.get(b)!.add(a)
  }
  return family.people.map((person) => ({ person, count: linked.get(person.id)!.size })).reduce((most, next) => (next.count > most.count ? next : most))
}

/** Someone and the people closest to them, a whole step at a time, for as long as they fit. */
export function peopleAround(family: Family, id: string, max = MAX_IN_WEB): Family {
  const neighbours = new Map<string, string[]>()
  for (const { ends: [a, b] } of linksIn(family)) {
    neighbours.set(a, [...(neighbours.get(a) ?? []), b])
    neighbours.set(b, [...(neighbours.get(b) ?? []), a])
  }
  const keep = new Set([id])
  let edge = [id]
  while (edge.length > 0) {
    const next = [...new Set(edge.flatMap((from) => neighbours.get(from) ?? []))].filter((other) => !keep.has(other))
    if (keep.size > 1 && keep.size + next.length > max) break
    for (const other of next) keep.add(other)
    edge = next
  }
  return {
    name: family.name,
    people: family.people.filter((person) => keep.has(person.id)),
    partnerships: family.partnerships.filter(({ partnerIds }) => partnerIds.every((partnerId) => keep.has(partnerId))),
    parentLinks: family.parentLinks.filter(({ parentId, childId }) => keep.has(parentId) && keep.has(childId)),
  }
}

interface Node extends SimulationNodeDatum {
  person: Person
}

/** Lets linked people pull together and everyone else push apart. Always gives the same result for the same family. `isTall` is for phones. */
export function layoutWeb(family: Family, isTall = false): WebLayout {
  if (family.people.length === 0) return { people: [], links: [], width: 0, height: 0 }
  const links = linksIn(family)
  // Starting from the tree keeps most lines from crossing.
  const nodes = layoutTree(family).people.map(({ person, x, y }): Node => (isTall ? { person, x: x * 0.5, y: y * 1.4 } : { person, x: x * 0.8, y }))
  forceSimulation(nodes)
    .force('links', forceLink<Node, { source: string; target: string; kind: WebLink['kind'] }>(links.map(({ ends, kind }) => ({ source: ends[0], target: ends[1], kind })))
      .id((node) => node.person.id)
      .distance(({ kind }) => (kind === 'couple' ? 130 : 165)))
    .force('push', forceManyBody().strength(-900).distanceMax(900))
    .force('room', forceCollide(74))
    .force('x', forceX(0).strength(isTall ? 0.14 : 0.02))
    .force('y', forceY(0).strength(isTall ? 0.02 : 0.1))
    .stop()
    .tick(300)

  const left = Math.min(...nodes.map(({ x }) => x!)) - NODE_WIDTH / 2 - MARGIN
  const top = Math.min(...nodes.map(({ y }) => y!)) - NODE_SIZE / 2 - MARGIN
  return {
    people: nodes.map(({ person, x, y }) => ({ person, x: x! - NODE_WIDTH / 2 - left, y: y! - NODE_SIZE / 2 - top })),
    links,
    width: Math.max(...nodes.map(({ x }) => x!)) + NODE_WIDTH / 2 + MARGIN - left,
    height: Math.max(...nodes.map(({ y }) => y!)) + NODE_SIZE / 2 + MARGIN + 30 - top,
  }
}
