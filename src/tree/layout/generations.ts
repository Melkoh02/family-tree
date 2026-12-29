import type { Union } from './unions.ts'

/** Gives everyone a row: children below all their parents, and partners side by side where that is possible. */
export function assignGenerations(personIds: string[], unions: Union[]): Map<string, number> {
  const groupOf = new Map(personIds.map((id) => [id, id]))
  const find = (id: string): string => {
    let root = id
    while (groupOf.get(root) !== root) root = groupOf.get(root)!
    groupOf.set(id, root)
    return root
  }

  const childrenOf = new Map<string, Set<string>>()
  for (const union of unions)
    for (const parentId of union.parentIds) {
      const children = childrenOf.get(parentId) ?? new Set()
      for (const child of union.children) children.add(child.id)
      childrenOf.set(parentId, children)
    }

  const reaches = (from: string, to: string) => {
    const seen = new Set<string>()
    const queue = [from]
    while (queue.length > 0) {
      const group = queue.pop()!
      for (const child of childrenOf.get(group) ?? []) {
        const childGroup = find(child)
        if (childGroup === to) return true
        if (!seen.has(childGroup)) {
          seen.add(childGroup)
          queue.push(childGroup)
        }
      }
    }
    return false
  }

  for (const { parentIds } of unions) {
    if (parentIds.length < 2) continue
    const [a, b] = parentIds.map(find)
    // Partners who are also ancestor and descendant cannot share a row.
    if (a === b || reaches(a, b) || reaches(b, a)) continue
    groupOf.set(b, a)
    childrenOf.set(a, new Set([...(childrenOf.get(a) ?? []), ...(childrenOf.get(b) ?? [])]))
  }

  const groups = new Set(personIds.map(find))
  const above = new Map<string, string[]>([...groups].map((group) => [group, []]))
  const below = new Map<string, string[]>([...groups].map((group) => [group, []]))
  for (const group of groups)
    for (const child of new Set([...(childrenOf.get(group) ?? [])].map(find))) {
      below.get(group)!.push(child)
      above.get(child)!.push(group)
    }

  // Start with everyone as high as their ancestors allow.
  const row = new Map<string, number>()
  const waiting = new Map([...groups].map((group) => [group, above.get(group)!.length]))
  const ready = [...groups].filter((group) => waiting.get(group) === 0)
  const order: string[] = []
  for (const group of ready) {
    order.push(group)
    row.set(group, Math.max(-1, ...above.get(group)!.map((parent) => row.get(parent)!)) + 1)
    for (const child of below.get(group)!) {
      waiting.set(child, waiting.get(child)! - 1)
      if (waiting.get(child) === 0) ready.push(child)
    }
  }
  if (order.length < groups.size) throw new Error('Someone in this family is their own ancestor')

  // Then bring families who marry in down to where their children are, to keep lines short.
  for (let pass = 0; pass < 3; pass++)
    for (const group of [...order].reverse()) {
      const children = below.get(group)!
      if (children.length < Math.max(1, above.get(group)!.length)) continue
      row.set(group, Math.min(...children.map((child) => row.get(child)!)) - 1)
    }

  const top = Math.min(...row.values())
  return new Map(personIds.map((id) => [id, row.get(find(id))! - top]))
}
