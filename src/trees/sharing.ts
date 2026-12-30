import type { SupabaseClient } from '@supabase/supabase-js'
import { changeOne, type Role, TreeProblem, unwrap } from './store.ts'

export type MemberRole = Exclude<Role, 'owner'>

export const MEMBER_ROLES: { id: MemberRole; label: string }[] = [
  { id: 'viewer', label: 'Can view' },
  { id: 'editor', label: 'Can edit' },
]

export interface Member {
  userId: string
  name: string
  email: string
  role: MemberRole
}

/** Everyone a tree is shared with. Only its owner gets an answer. */
export async function listMembers(db: SupabaseClient, treeId: string): Promise<Member[]> {
  const rows = (await unwrap(db.rpc('list_members', { tree: treeId }))) as { user_id: string; name: string; email: string; role: MemberRole }[]
  return rows.map(({ user_id: userId, ...member }) => ({ userId, ...member }))
}

/** Shares a tree and returns the name of the person it is now shared with. */
export async function shareTree(db: SupabaseClient, treeId: string, email: string, role: MemberRole): Promise<string> {
  const name = (await unwrap(db.rpc('share_tree', { tree: treeId, member_email: email, member_role: role }))) as string | null
  if (!name) throw new TreeProblem('No approved account uses that email. They need to sign up and be approved first.')
  return name
}

export const setMemberRole = (db: SupabaseClient, treeId: string, userId: string, role: MemberRole) =>
  changeOne(db.from('tree_members').update({ role }).eq('tree_id', treeId).eq('user_id', userId).select('user_id'))

/** For an owner taking someone off a tree, and for a member leaving it. */
export const removeMember = (db: SupabaseClient, treeId: string, userId: string) =>
  changeOne(db.from('tree_members').delete().eq('tree_id', treeId).eq('user_id', userId).select('user_id'))
