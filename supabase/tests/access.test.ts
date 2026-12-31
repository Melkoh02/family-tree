import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { type Database, openDatabase } from './database.ts'
import { createFamily, type SampleFamily, type User } from './family.ts'

let db: Database
let family: SampleFamily

beforeAll(async () => {
  db = await openDatabase()
}, 30_000)
afterAll(() => db.close())
beforeEach(async () => {
  await db.sql('begin')
  family = await createFamily(db)
})
afterEach(() => db.sql('rollback'))

const TABLES = ['trees', 'tree_members', 'people', 'partnerships', 'parent_links', 'stories']
const DENIED = /permission denied|row-level security/

/** What a statement did: how many rows it touched, or that it was refused. */
async function attempt(user: User | null, text: string, values?: unknown[]): Promise<number | 'refused'> {
  try {
    return (await db.as(user && family.users[user], `${text} returning 1`, values)).length
  } catch (error) {
    if (DENIED.test((error as Error).message)) return 'refused'
    throw error
  }
}

const count = async (user: User, table: string) =>
  (await db.as(family.users[user], `select 1 from ${table}${table === 'trees' ? ' where id = $1' : ' where tree_id = $1'}`, [family.tree])).length

describe('every table', () => {
  it('has row level security, and nothing for signed-out visitors', async () => {
    const tables = await db.sql<{ name: string; secured: boolean; open: boolean }>(`
      select relname as name, relrowsecurity as secured,
        has_table_privilege('anon', oid, 'select, insert, update, delete, truncate, references, trigger')
          or has_any_column_privilege('anon', oid, 'select, insert, update, references') as open
      from pg_class where relnamespace = 'public'::regnamespace and relkind in ('r', 'p', 'v', 'm', 'f')`)
    expect(tables.map(({ name }) => name).sort()).toEqual([...TABLES, 'accounts', 'invites', 'tree_selves', 'comparisons', 'matches'].sort())
    for (const table of tables) expect(table).toMatchObject({ secured: true, open: false })
  })

  it.each(TABLES)('%s cannot be emptied or read by the wrong people', async (table) => {
    await expect(db.as(null, `select 1 from ${table}`)).rejects.toThrow(DENIED)
    await expect(db.as(family.users.owner, `truncate ${table} cascade`)).rejects.toThrow(DENIED)
    expect(await count('stranger', table)).toBe(0)
  })

  it.each(TABLES)('%s is visible to everyone the tree is shared with', async (table) => {
    for (const user of ['owner', 'editor', 'viewer'] as const) expect(await count(user, table), user).toBeGreaterThan(0)
  })

  it('has no function open to signed-out visitors', async () => {
    expect(await db.sql(`select proname from pg_proc where pronamespace = 'public'::regnamespace and has_function_privilege('anon', oid, 'execute')`)).toEqual([])
  })

  it('has no function that reads past the rules without a fixed search path', async () => {
    const functions = await db.sql(`
      select proname from pg_proc
      where pronamespace in ('public'::regnamespace, 'private'::regnamespace) and prosecdef
        and not coalesce(proconfig @> array['search_path=""'], false)`)
    expect(functions).toEqual([])
  })
})

describe('trees', () => {
  it('belong to whoever creates them', async () => {
    const [tree] = await db.as(family.users.viewer, `insert into trees (name) values ('Mine') returning owner_id`)
    expect(tree.owner_id).toBe(family.users.viewer)
  })

  it('cannot be created for someone else or given away', async () => {
    expect(await attempt('stranger', 'insert into trees (name, owner_id) values ($1, $2)', ['Theirs', family.users.owner])).toBe('refused')
    expect(await attempt('owner', 'update trees set owner_id = $1', [family.users.stranger])).toBe('refused')
  })

  it.each([['owner', 1], ['editor', 0], ['viewer', 0], ['stranger', 0], [null, 'refused']] as const)('%s renaming and deleting: %s', async (user, result) => {
    expect(await attempt(user, `update trees set name = 'New' where id = $1`, [family.tree])).toBe(result)
    expect(await attempt(user, 'delete from trees where id = $1', [family.tree])).toBe(result)
  })
})

describe('members', () => {
  it.each(['owner', 'editor', 'viewer', 'stranger', null] as const)('%s cannot add anyone directly', async (user) => {
    expect(await attempt(user, `insert into tree_members (tree_id, user_id, role) values ($1, $2, 'editor')`, [family.tree, family.users.stranger])).toBe('refused')
  })

  it.each([['owner', 1], ['editor', 0], ['viewer', 0], ['stranger', 0], [null, 'refused']] as const)('%s making the viewer an editor: %s', async (user, result) => {
    expect(await attempt(user, `update tree_members set role = 'editor' where user_id = $1`, [family.users.viewer])).toBe(result)
  })

  it('can be removed by the owner, and can leave, but cannot remove each other', async () => {
    const remove = (user: User, member: User) => attempt(user, 'delete from tree_members where user_id = $1', [family.users[member]])
    expect(await remove('editor', 'viewer')).toBe(0)
    expect(await remove('stranger', 'viewer')).toBe(0)
    expect(await remove('viewer', 'viewer')).toBe(1)
    expect(await remove('owner', 'editor')).toBe(1)
    expect(await count('viewer', 'people')).toBe(0)
    expect(await count('editor', 'people')).toBe(0)
  })
})

describe('people, links and stories', () => {
  const statements: [string, string, () => unknown[]][] = [
    ['add a person', `insert into people (tree_id, given_name) values ($1, 'New')`, () => [family.tree]],
    ['add a partnership', `insert into partnerships (tree_id, person_a_id, person_b_id, type) values ($1, $2, $3, 'partners')`, () => [family.tree, family.child, family.partner]],
    ['add a parent', `insert into parent_links (tree_id, child_id, parent_id, kind) values ($1, $2, $3, 'step')`, () => [family.tree, family.child, family.partner]],
    ['add a story', `insert into stories (tree_id, person_ids, title) values ($1, array[$2]::uuid[], 'New')`, () => [family.tree, family.child]],
  ]
  const changes: [string, string, () => unknown[]][] = [
    ['change a person', `update people set given_name = 'Changed' where id = $1`, () => [family.child]],
    ['remove a person', `update people set removed_at = now() where id = $1`, () => [family.child]],
    ['change a partnership', `update partnerships set ending = 'divorced' where id = $1`, () => [family.partnership]],
    ['change a parent', `update parent_links set kind = 'adoptive' where id = $1`, () => [family.parentLink]],
    ['change a story', `update stories set body = 'Changed' where id = $1`, () => [family.story]],
    ['delete a story', 'delete from stories where id = $1', () => [family.story]],
    ['delete a partnership', 'delete from partnerships where id = $1', () => [family.partnership]],
    ['delete a parent', 'delete from parent_links where id = $1', () => [family.parentLink]],
  ]

  it.each(statements)('only the owner and editors %s', async (_, text, values) => {
    for (const user of ['viewer', 'stranger', null] as const) expect(await attempt(user, text, values()), `${user}`).toBe('refused')
    expect(await attempt('owner', text, values())).toBe(1)
    if (!text.includes('parent_links')) expect(await attempt('editor', text, values())).toBe(1)
  })

  it('lets editors add a parent', async () => {
    const [, text, values] = statements[2]
    expect(await attempt('editor', text, values())).toBe(1)
  })

  it.each(changes)('only the owner and editors %s', async (_, text, values) => {
    for (const user of ['viewer', 'stranger'] as const) expect(await attempt(user, text, values()), user).toBe(0)
    expect(await attempt(null, text, values())).toBe('refused')
    expect(await attempt('editor', text, values())).toBe(1)
  })

  it.each(changes)('lets the owner %s', async (_, text, values) => {
    expect(await attempt('owner', text, values())).toBe(1)
  })

  it('cannot be deleted for good, moved to another tree or backdated', async () => {
    expect(await attempt('owner', 'delete from people where id = $1', [family.child])).toBe('refused')
    for (const table of ['people', 'partnerships', 'parent_links', 'stories']) {
      expect(await attempt('owner', `update ${table} set tree_id = $1`, [family.otherTree]), table).toBe('refused')
      expect(await attempt('owner', `update ${table} set created_at = now()`), table).toBe('refused')
    }
  })

  it('hides removed people from viewers but not from those who can restore them', async () => {
    await db.as(family.users.editor, 'update people set removed_at = now() where id = $1', [family.child])
    expect(await count('viewer', 'people')).toBe(2)
    expect(await count('editor', 'people')).toBe(3)
    expect(await attempt('editor', 'update people set removed_at = null where id = $1', [family.child])).toBe(1)
    expect(await count('viewer', 'people')).toBe(3)
  })

  it('hides a story from viewers once everyone in it is removed', async () => {
    const remove = (id: string) => db.as(family.users.editor, 'update people set removed_at = now() where id = $1', [id])
    await remove(family.child)
    expect(await count('viewer', 'stories')).toBe(1)
    await remove(family.mother)
    expect(await count('viewer', 'stories')).toBe(0)
    expect(await count('editor', 'stories')).toBe(1)
  })
})
