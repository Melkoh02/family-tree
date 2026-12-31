import { randomUUID } from 'node:crypto'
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

const invite = async (user: User | null, role = 'viewer') =>
  (await db.as<{ id: string }>(user && family.users[user], 'insert into invites (tree_id, role) values ($1, $2) returning id', [family.tree, role]))[0].id
const accept = async (user: User | null, id: string) => (await db.as<{ tree: string | null }>(user && family.users[user], 'select accept_invite($1) as tree', [id]))[0].tree
const look = (user: User, id: string) => db.as(family.users[user], 'select * from look_at_invite($1)', [id])
const roleOf = async (user: User) => (await db.sql('select role from tree_members where tree_id = $1 and user_id = $2', [family.tree, family.users[user]]))[0]?.role
const sees = async (user: User) => (await db.as(family.users[user], 'select 1 from people where tree_id = $1', [family.tree])).length
const setStatus = (user: User, status: string) => db.sql('update accounts set status = $1 where user_id = $2', [status, family.users[user]])

describe('inviting', () => {
  it.each(['editor', 'viewer', 'stranger', null] as const)('is refused for %s', async (user) => {
    const id = await invite('owner')
    await expect(invite(user)).rejects.toThrow(/row-level security|permission denied/)
    if (!user) return
    expect(await db.as(family.users[user], 'select 1 from invites')).toEqual([])
    expect(await db.as(family.users[user], 'delete from invites where id = $1 returning 1', [id])).toEqual([])
  })

  it('lets nobody choose when a link runs out, change it, or invite an owner', async () => {
    await expect(db.as(family.users.owner, `insert into invites (tree_id, role, expires_at) values ($1, 'viewer', 'infinity')`, [family.tree])).rejects.toThrow('permission denied')
    await invite('owner')
    await expect(db.as(family.users.owner, `update invites set role = 'editor'`)).rejects.toThrow('permission denied')
    await expect(invite('owner', 'owner')).rejects.toThrow('check constraint')
  })
})

describe('joining', () => {
  it('shows what the link is for, then opens the tree, for as many people as have it', async () => {
    await db.sql(`update accounts set name = 'Ruth' where user_id = $1`, [family.users.owner])
    const id = await invite('owner')
    expect(await look('stranger', id)).toEqual([{ tree_name: 'Tree of owner', invited_by: 'Ruth', role: 'viewer', is_limited: false }])
    expect(await sees('stranger')).toBe(0)
    expect(await accept('stranger', id)).toBe(family.tree)
    expect(await sees('stranger')).toBe(3)
    expect(await accept('stranger', id)).toBe(family.tree)
    expect(await roleOf('stranger')).toBe('viewer')
  })

  it('lets someone new join, but see nothing until they are approved', async () => {
    const id = await invite('owner', 'editor')
    await setStatus('stranger', 'pending')
    expect(await look('stranger', id)).toHaveLength(1)
    expect(await accept('stranger', id)).toBe(family.tree)
    expect(await sees('stranger')).toBe(0)
    await expect(db.as(family.users.stranger, `insert into people (tree_id) values ($1)`, [family.tree])).rejects.toThrow('row-level security')
    expect((await db.sql('select status from accounts where user_id = $1', [family.users.stranger]))[0].status).toBe('pending')
    await setStatus('stranger', 'approved')
    expect(await sees('stranger')).toBe(3)
  })

  it('can raise a viewer to editor, but never the other way round, and leaves the owner alone', async () => {
    const [toView, toEdit] = [await invite('owner'), await invite('owner', 'editor')]
    await accept('editor', toView)
    expect(await roleOf('editor')).toBe('editor')
    await accept('viewer', toEdit)
    expect(await roleOf('viewer')).toBe('editor')
    expect(await accept('owner', toView)).toBe(family.tree)
    expect(await roleOf('owner')).toBeUndefined()
  })

  it('does nothing with a link that ran out, was cancelled or never existed', async () => {
    const [old, cancelled] = [await invite('owner'), await invite('owner')]
    await db.sql(`update invites set expires_at = now() where id = $1`, [old])
    expect(await db.as(family.users.owner, 'delete from invites where id = $1 returning 1', [cancelled])).toHaveLength(1)
    for (const id of [old, cancelled, randomUUID()]) {
      expect(await look('stranger', id)).toEqual([])
      expect(await accept('stranger', id)).toBeNull()
    }
    expect(await roleOf('stranger')).toBeUndefined()
  })

  it('is closed to blocked and signed-out people, and to links of a blocked owner', async () => {
    const id = await invite('owner')
    await expect(accept(null, id)).rejects.toThrow('permission denied')
    await setStatus('stranger', 'blocked')
    expect(await look('stranger', id)).toEqual([])
    expect(await accept('stranger', id)).toBeNull()
    await setStatus('stranger', 'approved')
    await setStatus('owner', 'blocked')
    expect(await accept('stranger', id)).toBeNull()
  })
})
