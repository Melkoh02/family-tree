import type { SupabaseClient } from '@supabase/supabase-js'
import type { ShareLimits } from './limits.ts'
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
  /** Only for viewers who don't see everything. */
  limits?: ShareLimits
}

/** Everyone a tree is shared with. Only its owner gets an answer. */
export async function listMembers(db: SupabaseClient, treeId: string): Promise<Member[]> {
  const rows = (await unwrap(db.rpc('list_members', { tree: treeId }))) as { user_id: string; name: string; email: string; role: MemberRole; limits: ShareLimits | null }[]
  return rows.map(({ user_id: userId, limits, ...member }) => ({ userId, limits: limits ?? undefined, ...member }))
}

/** Shares a tree and returns the name of the person it is now shared with. */
export async function shareTree(db: SupabaseClient, treeId: string, email: string, role: MemberRole, limits?: ShareLimits): Promise<string> {
  const name = (await unwrap(db.rpc('share_tree', { tree: treeId, member_email: email, member_role: role, member_limits: limits ?? null }))) as string | null
  if (!name) throw new TreeProblem('No approved account uses that email. They need to sign up and be approved first.')
  return name
}

export const setMemberAccess = (db: SupabaseClient, treeId: string, userId: string, role: MemberRole, limits?: ShareLimits) =>
  changeOne(db.from('tree_members').update({ role, limits: limits ?? null }).eq('tree_id', treeId).eq('user_id', userId).select('user_id'))

/** For an owner taking someone off a tree, and for a member leaving it. */
export const removeMember = (db: SupabaseClient, treeId: string, userId: string) =>
  changeOne(db.from('tree_members').delete().eq('tree_id', treeId).eq('user_id', userId).select('user_id'))

export interface Invite {
  /** The secret part of its link. */
  id: string
  role: MemberRole
  limits?: ShareLimits
  expiresAt: string
}

/** The links to a tree that still work. Only its owner gets an answer. */
export async function listInvites(db: SupabaseClient, treeId: string): Promise<Invite[]> {
  const rows = await unwrap(db.from('invites').select('id, role, limits, expires_at').eq('tree_id', treeId).order('created_at'))
  return (rows as { id: string; role: MemberRole; limits: ShareLimits | null; expires_at: string }[])
    .map(({ id, role, limits, expires_at: expiresAt }) => ({ id, role, limits: limits ?? undefined, expiresAt }))
    .filter(({ expiresAt }) => new Date(expiresAt) > new Date())
}

export const createInvite = (db: SupabaseClient, treeId: string, role: MemberRole, limits?: ShareLimits) => unwrap(db.from('invites').insert({ tree_id: treeId, role, limits: limits ?? null }))

export const deleteInvite = (db: SupabaseClient, id: string) => changeOne(db.from('invites').delete().eq('id', id).select('id'))

export interface InviteDetails {
  treeName: string
  /** Empty when they never gave their name. */
  invitedBy: string
  role: MemberRole
  /** Some people or details are left out. */
  isLimited: boolean
}

/** What a link is for, or undefined if it doesn't work. */
export async function lookAtInvite(db: SupabaseClient, id: string): Promise<InviteDetails | undefined> {
  const [row] = (await unwrap(db.rpc('look_at_invite', { invite: id }))) as { tree_name: string; invited_by: string; role: MemberRole; is_limited: boolean }[]
  return row && { treeName: row.tree_name, invitedBy: row.invited_by, role: row.role, isLimited: row.is_limited }
}

/** Joins the tree a link is for and returns its id, or null if the link doesn't work. */
export const acceptInvite = async (db: SupabaseClient, id: string) => (await unwrap(db.rpc('accept_invite', { invite: id }))) as string | null
