import pg from 'pg'
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { type Database, databaseUrl, openDatabase } from './database.ts'
import { createFamily, type SampleFamily } from './family.ts'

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

const asOwner = (text: string, values?: unknown[]) => db.as(family.users.owner, text, values)
const addPerson = async (name: string) =>
  (await asOwner('insert into people (tree_id, given_name) values ($1, $2) returning id', [family.tree, name]))[0].id as string
const addParent = (child: string, parent: string, kind = 'birth', tree = family.tree) =>
  asOwner('insert into parent_links (tree_id, child_id, parent_id, kind) values ($1, $2, $3, $4)', [tree, child, parent, kind])

describe('parent links', () => {
  it('reject being your own parent, grandparent or anything further up', async () => {
    const [grandmother, greatGrandmother] = [await addPerson('Ruth'), await addPerson('Astrid')]
    await addParent(family.mother, grandmother)
    await addParent(grandmother, greatGrandmother, 'adoptive')
    await expect(addParent(family.child, family.child)).rejects.toThrow('own ancestor')
    await expect(addParent(family.mother, family.child)).rejects.toThrow('own ancestor')
    await expect(addParent(greatGrandmother, family.child, 'step')).rejects.toThrow('own ancestor')
  })

  it('reject a loop added all at once', async () => {
    const [a, b] = [await addPerson('A'), await addPerson('B')]
    await expect(
      asOwner(`insert into parent_links (tree_id, child_id, parent_id, kind) values ($1, $2, $3, 'birth'), ($1, $3, $2, 'birth')`, [family.tree, a, b]),
    ).rejects.toThrow('own ancestor')
  })

  it('allow cousins who marry and share ancestors', async () => {
    const [grandmother, aunt, cousin, baby] = [await addPerson('Ruth'), await addPerson('Karin'), await addPerson('Otis'), await addPerson('Alma')]
    await addParent(family.mother, grandmother)
    await addParent(aunt, grandmother)
    await addParent(cousin, aunt)
    await addParent(baby, cousin)
    await addParent(baby, family.child)
  })

  it('allow birth and adoptive parents together, but not the same link twice', async () => {
    await addParent(family.child, family.partner, 'adoptive')
    await expect(addParent(family.child, family.mother)).rejects.toThrow('duplicate key')
  })

  it('stay inside one tree', async () => {
    await expect(addParent(family.child, family.outsider)).rejects.toThrow('foreign key')
    // The stranger owns the other tree, but the child is not in it.
    await expect(
      db.as(family.users.stranger, `insert into parent_links (tree_id, child_id, parent_id, kind) values ($1, $2, $3, 'birth')`, [family.otherTree, family.child, family.outsider]),
    ).rejects.toThrow('foreign key')
  })

  // Needs two connections, which PGlite does not have.
  it.runIf(databaseUrl)('reject a loop whose halves are added at the same time', async () => {
    const [first, second] = [new pg.Client(databaseUrl), new pg.Client(databaseUrl)]
    await Promise.all([first.connect(), second.connect()])
    const link = `insert into parent_links (tree_id, child_id, parent_id, kind) values ($1, $2, $3, 'birth')`
    const { rows: [{ user_id: user }] } = await first.query(`insert into auth.users (id, email) values (gen_random_uuid(), 'loop@example.test') returning id as user_id`)
    const { rows: [{ id: tree }] } = await first.query(`insert into trees (name, owner_id) values ('Loop', $1) returning id`, [user])
    try {
      const { rows: [a, b] } = await first.query(`insert into people (tree_id) values ($1), ($1) returning id`, [tree])
      await first.query('begin')
      await first.query(link, [tree, a.id, b.id])
      const other = second.query(link, [tree, b.id, a.id]).then(() => 'added', (error: Error) => error.message)
      await new Promise((resolve) => setTimeout(resolve, 300))
      await first.query('commit')
      expect(await other).toContain('own ancestor')
    } finally {
      await first.query('rollback')
      await first.query('delete from trees where id = $1', [tree])
      await first.query('delete from auth.users where id = $1', [user])
      await Promise.all([first.end(), second.end()])
    }
  })
})

describe('partnerships', () => {
  const marry = (a: string, b: string) =>
    asOwner(`insert into partnerships (tree_id, person_a_id, person_b_id, type) values ($1, $2, $3, 'married')`, [family.tree, a, b])

  it('need two different people from the same tree', async () => {
    await expect(marry(family.child, family.child)).rejects.toThrow('partnerships_two_people')
    await expect(marry(family.child, family.outsider)).rejects.toThrow('foreign key')
  })

  it('let the same couple marry twice', async () => {
    await marry(family.mother, family.partner)
  })
})

describe('dates', () => {
  const setBirth = (year: number | null, month: number | null, day: number | null, precision = 'exact') =>
    asOwner('update people set birth_year = $1, birth_month = $2, birth_day = $3, birth_precision = $4 where id = $5', [year, month, day, precision, family.child])

  it.each([
    [1960, null, null, 'about'],
    [1960, 5, null, 'exact'],
    [null, 5, 14, 'exact'],
    [null, 2, 29, 'exact'],
    [2000, 2, 29, 'exact'],
    [null, null, null, 'exact'],
  ] as const)('accept %s-%s-%s (%s)', async (year, month, day, precision) => {
    await setBirth(year, month, day, precision)
  })

  it.each([
    [1900, 2, 29, 'exact'],
    [2001, 2, 29, 'exact'],
    [null, 4, 31, 'exact'],
    [1960, null, 14, 'exact'],
    [1960, 13, null, 'exact'],
    [0, null, null, 'exact'],
    [null, 5, 14, 'about'],
    [1960, null, null, 'roughly'],
  ] as const)('reject %s-%s-%s (%s)', async (year, month, day, precision) => {
    await expect(setBirth(year, month, day, precision)).rejects.toThrow('people_birth_date')
  })

  it('reject dying before being born, unless a year is a guess', async () => {
    const setYears = (precision: string) =>
      asOwner('update people set birth_year = 1960, death_year = 1950, death_precision = $1 where id = $2', [precision, family.child])
    await expect(setYears('exact')).rejects.toThrow('people_death_after_birth')
    await setYears('about')
  })
})

describe('changes', () => {
  it('set the removal time themselves and keep it', async () => {
    const remove = async (time: string) =>
      (await asOwner('update people set removed_at = $1 where id = $2 returning removed_at::text, removed_at = now() as is_now', [time, family.child]))[0]
    const removed = await remove('2001-01-01')
    expect(removed.is_now).toBe(true)
    expect((await remove('2099-01-01')).removed_at).toBe(removed.removed_at)
  })

  it('move updated_at, so a stale save can be noticed', async () => {
    const save = (seen: unknown) =>
      asOwner(`update people set given_name = 'Edited' where id = $1 and updated_at = $2::timestamptz returning updated_at::text`, [family.child, seen])
    const [{ updated_at: seen }] = await asOwner('select updated_at::text from people where id = $1', [family.child])
    expect(await save(seen)).toHaveLength(1)
    expect(await save(seen)).toHaveLength(0)
  })

  it('delete everything in a tree with the tree', async () => {
    await asOwner('delete from trees where id = $1', [family.tree])
    for (const table of ['tree_members', 'people', 'partnerships', 'parent_links'])
      expect(await db.sql(`select 1 from ${table} where tree_id = $1`, [family.tree]), table).toEqual([])
  })

  it('keep an account that still owns a tree', async () => {
    await expect(db.sql('delete from auth.users where id = $1', [family.users.owner])).rejects.toThrow('foreign key')
    await db.sql('delete from auth.users where id = $1', [family.users.editor])
  })
})

describe('stories', () => {
  const add = (personIds: unknown, change: Record<string, unknown> = {}) => {
    const row: Record<string, unknown> = { tree_id: family.tree, person_ids: personIds, title: 'The move', ...change }
    const columns = Object.keys(row)
    return asOwner(`insert into stories (${columns.join(', ')}) values (${columns.map((_, i) => `$${i + 1}`).join(', ')}) returning id`, Object.values(row))
  }

  it('are about people in their own tree, each once', async () => {
    await add([family.child, family.mother], { event_year: 1960, event_precision: 'about', body: 'Two days by train.' })
    for (const people of [[family.outsider], [family.child, family.outsider], [family.child, family.child], [family.child, null]])
      await expect(add(people)).rejects.toThrow('people in its tree')
    await expect(add([])).rejects.toThrow('check constraint')
    await expect(asOwner('update stories set person_ids = array[$1]::uuid[] where id = $2', [family.outsider, family.story])).rejects.toThrow('people in its tree')
  })

  it('need a title, a real date and a sensible length', async () => {
    for (const change of [{ title: ' ' }, { title: 'x'.repeat(121) }, { body: 'x'.repeat(5001) }, { event_month: 2, event_day: 30 }, { event_precision: 'about' }])
      await expect(add([family.child], change)).rejects.toThrow('check constraint')
  })

  it('go when their tree goes', async () => {
    await asOwner('delete from trees where id = $1', [family.tree])
    expect(await db.sql('select 1 from stories where tree_id = $1', [family.tree])).toEqual([])
  })
})
