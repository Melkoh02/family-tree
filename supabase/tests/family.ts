import { randomUUID } from 'node:crypto'
import type { Database } from './database.ts'

export const USERS = ['owner', 'editor', 'viewer', 'stranger'] as const
export type User = (typeof USERS)[number]

/** A shared tree with a child, their mother and her partner, and a stranger with a tree of their own. */
export async function createFamily({ sql }: Database) {
  const users = Object.fromEntries(USERS.map((user) => [user, randomUUID()])) as Record<User, string>
  for (const user of USERS) await sql('insert into auth.users (id, email) values ($1, $2)', [users[user], `${users[user]}@example.test`])
  await sql(`update accounts set status = 'approved' where user_id = any($1)`, [Object.values(users)])

  const createTree = async (owner: User) =>
    (await sql<{ id: string }>('insert into trees (name, owner_id) values ($1, $2) returning id', [`Tree of ${owner}`, users[owner]]))[0].id
  const createPerson = async (treeId: string, name: string) =>
    (await sql<{ id: string }>('insert into people (tree_id, given_name) values ($1, $2) returning id', [treeId, name]))[0].id

  const tree = await createTree('owner')
  const otherTree = await createTree('stranger')
  await sql(`insert into tree_members (tree_id, user_id, role) values ($1, $2, 'editor'), ($1, $3, 'viewer')`, [tree, users.editor, users.viewer])

  const child = await createPerson(tree, 'Maya')
  const mother = await createPerson(tree, 'Ingrid')
  const partner = await createPerson(tree, 'Daniel')
  const outsider = await createPerson(otherTree, 'Priya')
  const [{ id: partnership }] = await sql<{ id: string }>(
    `insert into partnerships (tree_id, person_a_id, person_b_id, type) values ($1, $2, $3, 'married') returning id`,
    [tree, mother, partner],
  )
  const [{ id: parentLink }] = await sql<{ id: string }>(
    `insert into parent_links (tree_id, child_id, parent_id, kind) values ($1, $2, $3, 'birth') returning id`,
    [tree, child, mother],
  )
  const [{ id: story }] = await sql<{ id: string }>(
    `insert into stories (tree_id, person_ids, title) values ($1, array[$2, $3]::uuid[], 'The move') returning id`,
    [tree, child, mother],
  )
  return { users, tree, otherTree, child, mother, partner, outsider, partnership, parentLink, story }
}

export type SampleFamily = Awaited<ReturnType<typeof createFamily>>
