import { afterAll, afterEach, beforeAll, beforeEach, expect, it } from 'vitest'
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

const setSelf = (user: User | null, person: string | null, tree = family.tree) => db.as(user && family.users[user], 'select set_self($1, $2)', [tree, person])
const selfOf = async (user: User) => (await db.as(family.users[user], 'select person_id from tree_selves where tree_id = $1', [family.tree])).map(({ person_id: id }) => id)

it('is one person for each account, which only they see', async () => {
  await setSelf('owner', family.mother)
  await setSelf('viewer', family.child)
  await setSelf('viewer', family.partner)
  expect(await selfOf('owner')).toEqual([family.mother])
  expect(await selfOf('viewer')).toEqual([family.partner])
  expect(await selfOf('editor')).toEqual([])
  await setSelf('viewer', null)
  expect(await selfOf('viewer')).toEqual([])
})

it('is only for people in a tree they can see', async () => {
  await expect(setSelf('stranger', family.child)).rejects.toThrow('not shared with you')
  await expect(setSelf(null, family.child)).rejects.toThrow('permission denied')
  await expect(setSelf('owner', family.outsider)).rejects.toThrow('not in the tree')
  await db.sql('update people set removed_at = now() where id = $1', [family.child])
  await expect(setSelf('owner', family.child)).rejects.toThrow('not in the tree')
  await expect(db.as(family.users.owner, 'insert into tree_selves (tree_id, user_id, person_id) values ($1, $2, $3)', [family.tree, family.users.owner, family.mother])).rejects.toThrow('permission denied')
})
