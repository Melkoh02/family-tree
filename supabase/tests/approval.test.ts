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

const setStatus = (user: User, status: string) => db.sql('update accounts set status = $1 where user_id = $2', [status, family.users[user]])
const makeAdmin = (user: User) => db.sql('update accounts set is_admin = true where user_id = $1', [family.users[user]])
const decide = (admin: User, user: User, status = 'approved') =>
  db.as(family.users[admin], 'update accounts set status = $1 where user_id = $2 returning 1', [status, family.users[user]])

describe('a new account', () => {
  it('waits for approval, with the name and email it signed up with', async () => {
    const [{ id }] = await db.sql<{ id: string }>(
      `insert into auth.users (id, email, raw_user_meta_data) values (gen_random_uuid(), 'new@example.test', $1) returning id`,
      [JSON.stringify({ name: `  ${'x'.repeat(150)}`, status: 'approved', is_admin: true })],
    )
    const mine = () => db.as(id, 'select name, email, status, is_admin from accounts')
    expect(await mine()).toEqual([{ name: 'x'.repeat(100), email: 'new@example.test', status: 'pending', is_admin: false }])
    await db.sql(`update auth.users set email = 'other@example.test' where id = $1`, [id])
    expect((await mine())[0].email).toBe('other@example.test')
  })
})

describe.each(['pending', 'blocked'])('a %s account', (status) => {
  beforeEach(() => setStatus('owner', status))

  it.each(['trees', 'tree_members', 'people', 'partnerships', 'parent_links'])('sees nothing in %s', async (table) => {
    expect(await db.as(family.users.owner, `select 1 from ${table}`)).toEqual([])
  })

  it('cannot add, change or delete anything', async () => {
    const run = (text: string, values: unknown[] = []) => db.as(family.users.owner, `${text} returning 1`, values)
    await expect(run(`insert into trees (name) values ('New')`)).rejects.toThrow('row-level security')
    await expect(run(`insert into people (tree_id) values ($1)`, [family.tree])).rejects.toThrow('row-level security')
    expect(await run(`update people set given_name = 'New'`)).toEqual([])
    expect(await run('delete from trees')).toEqual([])
  })

  it('gets everything back once approved', async () => {
    await makeAdmin('stranger')
    expect(await decide('stranger', 'owner')).toHaveLength(1)
    expect(await db.as(family.users.owner, 'select 1 from people')).toHaveLength(3)
  })
})

describe('deciding about accounts', () => {
  it('is only for admins', async () => {
    await setStatus('viewer', 'pending')
    expect(await db.as(family.users.owner, 'select user_id from accounts')).toEqual([{ user_id: family.users.owner }])
    expect(await decide('owner', 'viewer')).toEqual([])
    expect(await decide('viewer', 'viewer')).toEqual([])
    await expect(db.as(null, 'select 1 from accounts')).rejects.toThrow('permission denied')
  })

  it('shows admins every account, but not other people’s trees', async () => {
    await makeAdmin('stranger')
    expect((await db.as(family.users.stranger, 'select user_id from accounts')).length).toBeGreaterThanOrEqual(4)
    expect(await db.as(family.users.stranger, 'select 1 from trees where id = $1', [family.tree])).toEqual([])
  })

  it('stops for an admin who is blocked, and never reaches their own account', async () => {
    await makeAdmin('stranger')
    expect(await decide('stranger', 'stranger', 'blocked')).toEqual([])
    await setStatus('stranger', 'blocked')
    expect(await decide('stranger', 'viewer', 'blocked')).toEqual([])
  })

  it('can change the status and nothing else', async () => {
    await makeAdmin('owner')
    for (const change of ['is_admin = true', `name = 'x'`, `email = 'x'`, 'user_id = gen_random_uuid()'])
      await expect(db.as(family.users.owner, `update accounts set ${change}`), change).rejects.toThrow('permission denied')
    await expect(db.as(family.users.owner, 'delete from accounts')).rejects.toThrow('permission denied')
    await expect(db.as(family.users.owner, 'insert into accounts (user_id) values (gen_random_uuid())')).rejects.toThrow('permission denied')
    await expect(decide('owner', 'viewer', 'admin')).rejects.toThrow('check constraint')
  })
})
