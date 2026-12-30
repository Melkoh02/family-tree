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

const emailOf = (user: User) => `${family.users[user]}@example.test`
const share = async (user: User | null, email: string, role = 'viewer') =>
  (await db.as<{ name: string | null }>(user && family.users[user], 'select share_tree($1, $2, $3) as name', [family.tree, email, role]))[0].name
const members = (user: User) => db.as(family.users[user], 'select user_id, role from list_members($1)', [family.tree])
const sees = async (user: User) => (await db.as(family.users[user], 'select 1 from people where tree_id = $1', [family.tree])).length

describe('sharing a tree', () => {
  it('opens it to an approved account, whatever the case of the address', async () => {
    await db.sql(`update accounts set name = 'Priya' where user_id = $1`, [family.users.stranger])
    expect(await share('owner', ` ${emailOf('stranger').toUpperCase()} `)).toBe('Priya')
    expect(await sees('stranger')).toBe(3)
    expect(await members('owner')).toContainEqual({ user_id: family.users.stranger, role: 'viewer' })
  })

  it('changes the role of someone who already has it', async () => {
    expect(await share('owner', emailOf('viewer'), 'editor')).toBe(emailOf('viewer'))
    expect(await members('owner')).toHaveLength(2)
    expect(await members('owner')).toContainEqual({ user_id: family.users.viewer, role: 'editor' })
  })

  it.each(['editor', 'viewer', 'stranger', null] as const)('is refused for %s', async (user) => {
    await expect(share(user, emailOf('stranger'))).rejects.toThrow(/Only the owner|permission denied/)
  })

  it('finds nobody for an unknown, waiting, blocked or own address', async () => {
    expect(await share('owner', 'nobody@example.test')).toBeNull()
    expect(await share('owner', '')).toBeNull()
    expect(await share('owner', emailOf('owner'))).toBeNull()
    for (const status of ['pending', 'blocked']) {
      await db.sql('update accounts set status = $1 where user_id = $2', [status, family.users.stranger])
      expect(await share('owner', emailOf('stranger')), status).toBeNull()
    }
  })

  it('has no way to hand over ownership', async () => {
    await expect(share('owner', emailOf('stranger'), 'owner')).rejects.toThrow('check constraint')
  })

  it('stops for an owner who is blocked', async () => {
    await db.sql(`update accounts set status = 'blocked' where user_id = $1`, [family.users.owner])
    await expect(share('owner', emailOf('stranger'))).rejects.toThrow('Only the owner')
    expect(await members('owner')).toEqual([])
  })
})

it('shows only the owner who a tree is shared with', async () => {
  expect(await members('owner')).toHaveLength(2)
  for (const user of ['editor', 'viewer', 'stranger'] as const) expect(await members(user), user).toEqual([])
})
