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
  // The mother died, the child is alive, and the partner was born too long ago to be.
  await db.sql(`update people set birth_year = 1920, birth_month = 3, birth_day = 9, birth_place = 'Bergen', death_year = 1999, death_month = 5, family_name = 'Hale' where id = $1`, [family.mother])
  await db.sql(`update people set birth_year = 1990, birth_month = 7, birth_day = 2, birth_place = 'Oslo', family_name = 'Hale' where id = $1`, [family.child])
  await db.sql(`update people set birth_year = 1850 where id = $1`, [family.partner])
  await db.sql(`update partnerships set start_year = 1940, start_month = 6 where id = $1`, [family.partnership])
  await db.sql(`insert into stories (tree_id, person_ids, title, event_year, event_month, place) values ($1, array[$2]::uuid[], 'Her bakery', 1950, 4, 'Bergen')`, [family.tree, family.mother])
})
afterEach(() => db.sql('rollback'))

type Limits = Record<string, unknown>
const ALL = { dates: 'all', living: 'same', places: true, stories: true }
const limit = (limits: Limits | null, user: User = 'viewer') =>
  db.as(family.users.owner, 'update tree_members set limits = $1 where user_id = $2 returning 1', [limits && JSON.stringify(limits), family.users[user]])
interface Rows {
  people: Record<string, unknown>[]
  partnerships: Record<string, unknown>[]
  parent_links: Record<string, unknown>[]
  stories: Record<string, unknown>[]
}
const open = async (user: User | null = 'viewer') => (await db.as<{ tree: Rows | null }>(user && family.users[user], 'select open_limited_tree($1) as tree', [family.tree]))[0].tree
const seen = async (limits: Limits) => {
  await limit(limits)
  return (await open())!
}
const person = ({ people }: Rows, id: string) => people.find((row) => row.id === id)

describe('someone with limits', () => {
  it('reads nothing from the tables, only what the function gives', async () => {
    await limit(ALL)
    for (const table of ['people', 'partnerships', 'parent_links', 'stories']) expect(await db.as(family.users.viewer, `select 1 from ${table}`), table).toEqual([])
    const tree = (await open())!
    expect([tree.people, tree.partnerships, tree.parent_links, tree.stories].map((rows) => rows.length)).toEqual([3, 1, 1, 2])
    expect(person(tree, family.child)).toMatchObject({ given_name: 'Maya', birth_year: 1990, birth_month: 7, birth_day: 2, birth_place: 'Oslo' })
  })

  it('gets nothing from the function without limits, a share or approval', async () => {
    for (const user of ['owner', 'editor', 'viewer', 'stranger'] as const) expect(await open(user), user).toBeNull()
    await expect(open(null)).rejects.toThrow('permission denied')
    await limit(ALL)
    await db.sql(`update accounts set status = 'blocked' where user_id = $1`, [family.users.viewer])
    expect(await open()).toBeNull()
  })

  it('cannot lift the limits', async () => {
    await limit(ALL)
    expect(await db.as(family.users.viewer, 'update tree_members set limits = null returning 1')).toEqual([])
  })
})

describe('limits', () => {
  it('can leave only the years, or no dates at all', async () => {
    const years = await seen({ ...ALL, dates: 'years' })
    expect(person(years, family.mother)).toMatchObject({ birth_year: 1920, birth_month: null, birth_day: null, death_year: 1999, death_month: null })
    expect(years.partnerships[0]).toMatchObject({ start_year: 1940, start_month: null })
    expect(years.stories.find(({ title }) => title === 'Her bakery')).toMatchObject({ event_year: 1950, event_month: null })
    const none = await seen({ ...ALL, dates: 'none' })
    expect(JSON.stringify(none)).not.toMatch(/_(year|month|day)": ?\d/)
    expect(person(none, family.mother)).toMatchObject({ is_deceased: true, birth_precision: 'exact' })
  })

  it('can leave out places and stories', async () => {
    expect(JSON.stringify(await seen({ ...ALL, places: false }))).not.toMatch(/Oslo|Bergen/)
    expect((await seen({ ...ALL, stories: false })).stories).toEqual([])
  })

  it('can show only the names of living people, and no story they are in', async () => {
    const tree = await seen({ ...ALL, living: 'names' })
    expect(person(tree, family.child)).toMatchObject({ given_name: 'Maya', birth_year: null, birth_place: '' })
    expect(person(tree, family.mother)).toMatchObject({ birth_year: 1920, birth_place: 'Bergen' })
    expect(person(tree, family.partner)).toMatchObject({ birth_year: 1850 })
    expect(tree.stories.map(({ title }) => title)).toEqual(['Her bakery'])
  })

  it('can hide who living people are, and keep their place in the tree', async () => {
    await db.sql(`update people set avatar = '{"sex": "female"}' where id = $1`, [family.child])
    const tree = await seen({ ...ALL, living: 'hidden' })
    expect(person(tree, family.child)).toMatchObject({ given_name: 'Living person', family_name: '', avatar: null, birth_year: null })
    expect(tree.parent_links).toHaveLength(1)
    expect(JSON.stringify(tree)).not.toMatch(/Maya|: ?1990|Oslo/)
  })

  it('can leave only some people, with their links and stories', async () => {
    const tree = await seen({ ...ALL, people: [family.mother, family.partner, family.outsider] })
    expect(tree.people.map(({ id }) => id).sort()).toEqual([family.mother, family.partner].sort())
    expect([tree.partnerships.length, tree.parent_links.length]).toEqual([1, 0])
    expect(tree.stories.map(({ title }) => title)).toEqual(['Her bakery'])
    expect(JSON.stringify(tree)).not.toContain(family.child)
    // Someone added later is not shared by accident.
    await db.sql(`insert into people (tree_id, given_name) values ($1, 'New')`, [family.tree])
    expect((await open())!.people).toHaveLength(2)
    await expect(db.as(family.users.viewer, 'select set_self($1, $2)', [family.tree, family.child])).rejects.toThrow('not in the tree')
  })

  it.each([
    {}, { ...ALL, dates: 'some' }, { ...ALL, living: null }, { ...ALL, places: 'no' }, { ...ALL, extra: 1 }, { ...ALL, people: [] }, { ...ALL, people: ['x'] }, { ...ALL, people: [1] }, { ...ALL, people: 'all' }, [], 'all',
  ])('have to make sense: %j', async (limits) => {
    await expect(limit(limits as Limits)).rejects.toThrow('check constraint')
  })

  it('are only for viewers', async () => {
    await expect(limit(ALL, 'editor')).rejects.toThrow('check constraint')
  })
})

describe('sharing with limits', () => {
  it('works by email, and still works without them', async () => {
    const share = (limits?: Limits) =>
      db.as(family.users.owner, `select share_tree($1, $2, 'viewer'${limits ? ', $3' : ''})`, [family.tree, `${family.users.stranger}@example.test`, ...(limits ? [JSON.stringify(limits)] : [])])
    await share({ ...ALL, dates: 'none' })
    expect(person((await open('stranger'))!, family.child)).toMatchObject({ birth_year: null })
    await share()
    expect(await db.as(family.users.stranger, 'select 1 from people where tree_id = $1', [family.tree])).toHaveLength(3)
  })

  it('works by link, which never widens what someone sees', async () => {
    const invite = async (role: string, limits: Limits | null) =>
      (await db.as<{ id: string }>(family.users.owner, 'insert into invites (tree_id, role, limits) values ($1, $2, $3) returning id', [family.tree, role, limits && JSON.stringify(limits)]))[0].id
    const accept = (user: User, id: string) => db.as(family.users[user], 'select accept_invite($1)', [id])
    const limited = await invite('viewer', { ...ALL, places: false })
    const full = await invite('viewer', null)
    const edit = await invite('editor', null)

    expect(await db.as(family.users.stranger, 'select role, is_limited from look_at_invite($1)', [limited])).toEqual([{ role: 'viewer', is_limited: true }])
    await accept('stranger', limited)
    for (const id of [full, edit, limited]) {
      await accept('stranger', id)
      expect(person((await open('stranger'))!, family.child)).toMatchObject({ birth_place: '' })
    }
    // Nor does it narrow it.
    await accept('viewer', limited)
    expect(await open()).toBeNull()
    await accept('viewer', edit)
    expect(await db.sql('select role from tree_members where user_id = $1', [family.users.viewer])).toEqual([{ role: 'editor' }])
  })

  it('shows each member only their own share', async () => {
    expect(await db.as(family.users.viewer, 'select user_id from tree_members')).toEqual([{ user_id: family.users.viewer }])
    expect(await db.as(family.users.owner, 'select 1 from tree_members')).toHaveLength(2)
  })
})
