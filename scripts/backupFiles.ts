import type { Family } from '../src/family/types.ts'
import { toFamily, type TreeRows } from '../src/trees/store.ts'
import { readTree, treeFileName, writeTree } from '../src/trees/treeFile.ts'

/** What a backup holds. Invites are left out: their ids open trees, and they soon run out. */
export const BACKED_UP = ['accounts', 'trees', 'tree_members', 'tree_selves', 'people', 'partnerships', 'parent_links', 'stories'] as const

type Row = Record<string, unknown>
export type Rows = Record<(typeof BACKED_UP)[number], Row[]>

/** One statement, so that everything is from the same moment. In the order the app reads rows in. */
export const BACKUP_QUERY = `select json_build_object(${BACKED_UP.map(
  (table) => `'${table}', (select coalesce(json_agg(to_json(t) order by ${table === 'accounts' ? 'requested_at, user_id' : table === 'tree_members' || table === 'tree_selves' ? 'tree_id, user_id' : 'created_at, id'}), '[]') from public.${table} t)`,
).join(', ')}) as backup`

/** Whether the app would bring back all of a tree from its file. */
function isComplete(family: Family, text: string): boolean {
  try {
    const back = readTree(text)
    return (['people', 'partnerships', 'parentLinks', 'stories'] as const).every((part) => back[part]?.length === family[part]?.length)
  } catch {
    return false
  }
}

/** The files of a backup, by name, and which of them the app would refuse. One bad tree must not stop the backup of the others. */
export function backupFiles(rows: Rows, now = new Date()): { files: Map<string, string>; refused: string[] } {
  for (const table of BACKED_UP) if (!Array.isArray(rows[table])) throw new Error(`The backup has no ${table}`)
  const files = new Map([['everything.json', JSON.stringify({ savedAt: now.toISOString(), ...rows }, null, 2)]])
  const refused: string[] = []
  for (const tree of rows.trees) {
    const inTree = (table: keyof Rows) => rows[table].filter((row) => row.tree_id === tree.id)
    const family = toFamily(String(tree.name), {
      people: inTree('people'),
      partnerships: inTree('partnerships'),
      parentLinks: inTree('parent_links'),
      stories: inTree('stories'),
    } as unknown as TreeRows)

    const text = writeTree(family, now)
    // Trees can share a name.
    const plain = treeFileName(family.name, now)
    const name = files.has(plain) ? plain.replace(/\.json$/, ` ${String(tree.id)}.json`) : plain
    files.set(name, text)
    if (!isComplete(family, text)) refused.push(name)
  }
  return { files, refused }
}
