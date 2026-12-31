import { toFamily, type TreeRows } from '../src/trees/store.ts'
import { readTree, treeFileName, writeTree } from '../src/trees/treeFile.ts'

/** What a backup holds. Invites are left out: their ids open trees, and they soon run out. */
export const BACKED_UP = ['accounts', 'trees', 'tree_members', 'people', 'partnerships', 'parent_links', 'stories'] as const

type Row = Record<string, unknown>
export type Rows = Record<(typeof BACKED_UP)[number], Row[]>

/** One statement, so that everything is from the same moment. In the order the app reads rows in. */
export const BACKUP_QUERY = `select json_build_object(${BACKED_UP.map(
  (table) => `'${table}', (select coalesce(json_agg(to_json(t) order by ${table === 'accounts' ? 'requested_at, user_id' : table === 'tree_members' ? 'tree_id, user_id' : 'created_at, id'}), '[]') from public.${table} t)`,
).join(', ')}) as backup`

/** The files of a backup, by name. Fails if a tree could not be brought back from its file. */
export function backupFiles(rows: Rows, now = new Date()): Map<string, string> {
  for (const table of BACKED_UP) if (!Array.isArray(rows[table])) throw new Error(`The backup has no ${table}`)
  const files = new Map([['everything.json', JSON.stringify({ savedAt: now.toISOString(), ...rows }, null, 2)]])
  for (const tree of rows.trees) {
    const inTree = (table: keyof Rows) => rows[table].filter((row) => row.tree_id === tree.id)
    const family = toFamily(String(tree.name), {
      people: inTree('people'),
      partnerships: inTree('partnerships'),
      parentLinks: inTree('parent_links'),
      stories: inTree('stories'),
    } as unknown as TreeRows)

    const text = writeTree(family, now)
    const back = readTree(text)
    for (const part of ['people', 'partnerships', 'parentLinks', 'stories'] as const)
      if (back[part]?.length !== family[part]?.length) throw new Error(`Not all ${part} of ${family.name} can be brought back`)

    // Trees can share a name.
    const name = treeFileName(family.name, now)
    files.set(files.has(name) ? name.replace(/\.json$/, ` ${String(tree.id)}.json`) : name, text)
  }
  return files
}
