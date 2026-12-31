import { createRelationshipFinder } from './relationship.ts'
import type { Family } from './types.ts'

/** A part of a family to share, chosen by one or two people in it. */
export type Part = { kind: 'ancestors' | 'descendants'; of: string } | { kind: 'line'; from: string; to: string }

/** The ids of everyone in a part, in the order of the family. Empty when nothing links the two ends of a line. */
export function partOf(family: Family, part: Part): string[] {
  const parents = (id: string) => family.parentLinks.filter((link) => link.childId === id).map((link) => link.parentId)
  const children = (id: string) => family.parentLinks.filter((link) => link.parentId === id).map((link) => link.childId)
  const collect = (start: string, next: (id: string) => string[]) => {
    const found = new Set([start])
    for (const id of found) for (const other of next(id)) found.add(other)
    return found
  }

  let direct: Set<string>
  if (part.kind === 'line') {
    const { path } = createRelationshipFinder(family)(part.from, part.to)
    direct = new Set(path.flatMap(({ person, partner }) => (partner ? [person.id, partner.id] : [person.id])))
  } else direct = collect(part.of, part.kind === 'ancestors' ? parents : children)

  const keep = new Set(direct)
  // Descendants had their children with someone, who belongs in the picture.
  if (part.kind === 'descendants') {
    for (const { partnerIds: [a, b] } of family.partnerships) {
      if (direct.has(a)) keep.add(b)
      if (direct.has(b)) keep.add(a)
    }
    for (const id of direct) if (id !== part.of) for (const parent of parents(id)) keep.add(parent)
  }
  return family.people.filter(({ id }) => keep.has(id)).map(({ id }) => id)
}
