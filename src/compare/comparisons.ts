import type { SupabaseClient } from '@supabase/supabase-js'
import { joinNames } from '../family/words.ts'
import type { ShareLimits } from '../trees/limits.ts'
import { unwrap } from '../trees/store.ts'

/** Two trees being compared, seen from the side of whoever is signed in. */
export interface Comparison {
  /** The secret part of its link until someone accepts it. */
  id: string
  treeId: string
  treeName: string
  isAccepted: boolean
  /** Empty when they never gave their name, or nobody accepted yet. */
  otherName: string
  expiresAt: string
  /** Only when their tree is shared with whoever is signed in. */
  otherTreeId?: string
  /** Whoever is signed in shared their own tree with the other one. */
  isShared: boolean
  toAnswer: number
  waiting: number
  confirmed: number
}

export type Answer = 'yes' | 'no'

export interface Match {
  id: string
  personId: string
  /** How sure Kin is, in percent. */
  score: number
  agrees: string[]
  differs: string[]
  answer?: Answer
  hasOtherAnswered: boolean
  /** Only known after answering. */
  otherAnswer?: Answer
  /** Only when their whole tree is shared with whoever is signed in. */
  other?: { id: string; name: string }
}

interface ComparisonRow {
  id: string
  tree_id: string
  tree_name: string
  is_accepted: boolean
  other_name: string | null
  expires_at: string
  other_tree_id: string | null
  is_shared: boolean
  to_answer: number
  waiting: number
  confirmed: number
}

interface MatchRow {
  id: string
  person_id: string
  score: number
  agrees: string[]
  differs: string[]
  answer: Answer | null
  has_other_answered: boolean
  other_answer: Answer | null
  other_person_id: string | null
  other_person_name: string | null
}

export async function listComparisons(db: SupabaseClient): Promise<Comparison[]> {
  const rows = (await unwrap(db.rpc('list_comparisons'))) as ComparisonRow[]
  return rows.map((row) => ({
    id: row.id,
    treeId: row.tree_id,
    treeName: row.tree_name,
    isAccepted: row.is_accepted,
    otherName: row.other_name ?? '',
    expiresAt: row.expires_at,
    otherTreeId: row.other_tree_id ?? undefined,
    isShared: row.is_shared,
    toAnswer: row.to_answer,
    waiting: row.waiting,
    confirmed: row.confirmed,
  }))
}

export async function listMatches(db: SupabaseClient, comparisonId: string): Promise<Match[]> {
  const rows = (await unwrap(db.rpc('list_matches', { comparison: comparisonId }))) as MatchRow[]
  return rows.map((row) => ({
    id: row.id,
    personId: row.person_id,
    score: row.score,
    agrees: row.agrees,
    differs: row.differs,
    answer: row.answer ?? undefined,
    hasOtherAnswered: row.has_other_answered,
    otherAnswer: row.other_answer ?? undefined,
    other: row.other_person_id ? { id: row.other_person_id, name: row.other_person_name || 'Unknown' } : undefined,
  }))
}

export const createComparison = async (db: SupabaseClient, treeId: string) => (await unwrap(db.rpc('create_comparison', { tree: treeId }))) as string

/** For a tree that is shared in full, which needs no link. */
export const compareWithShared = async (db: SupabaseClient, treeId: string, sharedTreeId: string) =>
  (await unwrap(db.rpc('compare_with_shared', { tree: treeId, shared_tree: sharedTreeId }))) as string

/** Who sent a link, or undefined if it doesn't work. */
export async function lookAtComparison(db: SupabaseClient, id: string): Promise<{ invitedBy: string } | undefined> {
  const [row] = (await unwrap(db.rpc('look_at_comparison', { comparison: id }))) as { invited_by: string }[]
  return row && { invitedBy: row.invited_by }
}

/** Returns the comparison, which can be an older one of the same trees, or null if the link doesn't work. */
export const acceptComparison = async (db: SupabaseClient, id: string, treeId: string) =>
  (await unwrap(db.rpc('accept_comparison', { comparison: id, tree: treeId }))) as string | null

export const compareAgain = (db: SupabaseClient, id: string) => unwrap(db.rpc('compare_again', { comparison: id }))
export const answerMatch = (db: SupabaseClient, id: string, answer: Answer | undefined) => unwrap(db.rpc('answer_match', { match: id, answer: answer ?? null }))
export const endComparison = (db: SupabaseClient, id: string) => unwrap(db.rpc('end_comparison', { comparison: id }))

/** Shares the signed-in person's own tree with the other one. False if they already have it. */
export const shareCompared = async (db: SupabaseClient, id: string, role: string, limits?: ShareLimits) =>
  (await unwrap(db.rpc('share_compared', { comparison: id, member_role: role, member_limits: limits ?? null }))) as boolean

const CLUES: Record<string, string> = {
  given_name: 'first name',
  part_of_given_name: 'part of the first name',
  family_name: 'family name',
  birthday: 'birthday',
  birth_year: 'birth year',
  birth_about: 'about the same age',
  birth: 'birth date',
  birth_place: 'place of birth',
  death: 'date of death',
  parents: 'parents',
  partner: 'partner',
  children: 'children',
  siblings: 'brothers and sisters',
}

/** Such as "first name, birthday and parents". */
export const clueText = (clues: string[]) => joinNames(clues.map((clue) => CLUES[clue] ?? clue))

export const sureness = (score: number) => (score >= 90 ? 'Very likely' : score >= 70 ? 'Likely' : 'Maybe')
