import type { SupabaseClient } from '@supabase/supabase-js'

export type AccountStatus = 'pending' | 'approved' | 'blocked'

export interface Account {
  userId: string
  name: string
  email: string
  status: AccountStatus
  isAdmin: boolean
  requestedAt: string
}

interface AccountRow {
  user_id: string
  name: string
  email: string
  status: AccountStatus
  is_admin: boolean
  requested_at: string
}

/** The accounts someone may see: only their own, or everyone's for an admin. Oldest first. */
export async function listAccounts(db: SupabaseClient): Promise<Account[]> {
  const { data, error } = await db.from('accounts').select().order('requested_at').overrideTypes<AccountRow[], { merge: false }>()
  if (error) throw error
  return data.map((row) => ({
    userId: row.user_id,
    name: row.name,
    email: row.email,
    status: row.status,
    isAdmin: row.is_admin,
    requestedAt: row.requested_at,
  }))
}

export async function setAccountStatus(db: SupabaseClient, userId: string, status: AccountStatus): Promise<void> {
  const { data, error } = await db.from('accounts').update({ status }).eq('user_id', userId).select('user_id')
  if (error) throw error
  if (data.length !== 1) throw new Error('The account was not changed')
}

/** Gives someone else a new password and signs them out everywhere. Only for admins. */
export async function setPassword(db: SupabaseClient, userId: string, password: string): Promise<void> {
  const { error } = await db.rpc('set_password', { account: userId, new_password: password })
  if (error) throw error
}
