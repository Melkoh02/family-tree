import { afterAll, afterEach, beforeAll, beforeEach, expect, it } from 'vitest'
import { BACKED_UP, backupFiles, backupQuery, type Rows } from '../../scripts/backupFiles.ts'
import { readTree } from '../../src/trees/treeFile.ts'
import { type Database, openDatabase } from './database.ts'
import { createFamily } from './family.ts'

let db: Database

beforeAll(async () => {
  db = await openDatabase()
}, 30_000)
afterAll(() => db.close())
beforeEach(() => db.sql('begin'))
afterEach(() => db.sql('rollback'))

it('covers every table, except for invites', async () => {
  const tables = await db.sql<{ name: string }>(`select tablename as name from pg_tables where schemaname = 'public' and tablename <> 'invites'`)
  expect(tables.map(({ name }) => name).sort()).toEqual([...BACKED_UP].sort())
})

it('makes a file of each tree that the app can bring back', async () => {
  const [first, second] = [await createFamily(db), await createFamily(db)]
  await db.sql(`update people set given_name = 'Zoë “Z”', birth_year = 1950, birth_month = 2 where id = (select id from people where tree_id = $1 order by created_at, id limit 1)`, [first.tree])
  await db.sql(`update people set removed_at = now() where id = (select id from people where tree_id = $1 order by created_at, id limit 1)`, [second.tree])
  const [{ backup }] = await db.sql<{ backup: Rows }>(backupQuery([...BACKED_UP]))
  const { files, refused } = backupFiles(backup, new Date('2027-01-02T03:04:05Z'))

  // Other tests can leave trees in a real database. These two have the same name.
  const own = [...files.keys()].filter((name) => name.startsWith('Tree of owner'))
  expect(own.sort()).toEqual(['Tree of owner 2027-01-02.json', expect.stringMatching(/^Tree of owner 2027-01-02 [0-9a-f-]{36}\.json$/)].sort())
  expect(own.filter((name) => refused.includes(name))).toEqual([])
  const trees = own.map((name) => readTree(files.get(name)!))
  expect(trees.map(({ people }) => people.length).sort()).toEqual([2, 3])
  expect(trees.flatMap(({ people }) => people)).toContainEqual(expect.objectContaining({ givenName: 'Zoë “Z”', birthYear: 1950, birthMonth: 2 }))
  // Removed people are still in the full copy.
  const { people } = JSON.parse(files.get('everything.json')!) as Rows
  expect(people.filter(({ tree_id: id }) => id === first.tree || id === second.tree)).toHaveLength(6)
})

it('still saves the other trees when the app would refuse one', async () => {
  const { tree } = await createFamily(db)
  await db.sql(`update people set avatar = '{"sex": "other"}' where tree_id = $1`, [tree])
  const [{ backup }] = await db.sql<{ backup: Rows }>(backupQuery([...BACKED_UP]))
  const { files, refused } = backupFiles(backup, new Date('2027-01-02T03:04:05Z'))
  expect(refused).toContain('Tree of owner 2027-01-02.json')
  expect(refused).not.toContain('Tree of stranger 2027-01-02.json')
  expect(files.has('Tree of stranger 2027-01-02.json')).toBe(true)
  expect(files.get('everything.json')).toContain('"other"')
})

it('fails rather than leaving something out', () => {
  expect(() => backupFiles({ trees: [] } as unknown as Rows)).toThrow('no accounts')
})

it('works while a newer table is not in the database yet', async () => {
  const query = backupQuery(BACKED_UP.filter((table) => table !== 'matches'))
  expect(query).not.toContain('public.matches')
  const [{ backup }] = await db.sql<{ backup: Rows }>(query)
  expect(() => backupFiles(backup)).not.toThrow()
})
