import type { SupabaseClient } from '@supabase/supabase-js'
import type { Avatar } from '../avatar/avatar.ts'
import type { Precision } from '../family/dates.ts'
import type { Family, ParentKind, ParentLink, Partnership, Person, PersonDetails, Story, StoryDetails } from '../family/types.ts'
import type { ShareLimits } from './limits.ts'

export type Role = 'owner' | 'editor' | 'viewer'

export interface TreeSummary {
  id: string
  name: string
  role: Role
  /** Some people or details are left out, so the count is not known. */
  isLimited: boolean
  peopleCount: number
}

export interface Tree {
  id: string
  role: Role
  /** The owner left some people or details out. */
  isLimited: boolean
  family: Family
  /** Who the person using the app is in it, if they said so. */
  selfId?: string
  /** People who can still be brought back. */
  removed: Person[]
}

export type NewPartnership = Omit<Partnership, 'id'>
export type NewParentLink = Pick<ParentLink, 'childId' | 'parentId' | 'kind'>

/** Links to add to a tree. One call adds one sort, so that it is saved whole or not at all. */
export type NewLinks = { partnership: NewPartnership } | { parentLinks: NewParentLink[] }

/** Someone else saved the same person or story first. */
export class ConflictError extends Error {}

/** A problem whose message is written for the person using the app. */
export class TreeProblem extends Error {}

type DateColumns<Name extends string> = Record<`${Name}_year` | `${Name}_month` | `${Name}_day`, number | null> & Record<`${Name}_precision`, Precision>

type PersonRow = DateColumns<'birth'> &
  DateColumns<'death'> & {
    id: string
    given_name: string
    family_name: string
    birth_place: string
    death_place: string
    is_deceased: boolean
    avatar: Avatar | null
    removed_at: string | null
    updated_at: string
  }

type PartnershipRow = DateColumns<'start'> &
  DateColumns<'end'> & { id: string; person_a_id: string; person_b_id: string; type: Partnership['type']; ending: Partnership['ending'] | null }

interface ParentLinkRow {
  id: string
  child_id: string
  parent_id: string
  kind: ParentKind
  start_year: number | null
}

const toPerson = (row: PersonRow): Person => ({
  id: row.id,
  givenName: row.given_name,
  familyName: row.family_name,
  birthYear: row.birth_year ?? undefined,
  birthMonth: row.birth_month ?? undefined,
  birthDay: row.birth_day ?? undefined,
  birthPrecision: row.birth_precision,
  birthPlace: row.birth_place,
  deathYear: row.death_year ?? undefined,
  deathMonth: row.death_month ?? undefined,
  deathDay: row.death_day ?? undefined,
  deathPrecision: row.death_precision,
  deathPlace: row.death_place,
  isDeceased: row.is_deceased,
  avatar: row.avatar ?? undefined,
  updatedAt: row.updated_at,
})

const fromPerson = (person: PersonDetails) => ({
  given_name: person.givenName,
  family_name: person.familyName,
  birth_year: person.birthYear ?? null,
  birth_month: person.birthMonth ?? null,
  birth_day: person.birthDay ?? null,
  birth_precision: person.birthPrecision ?? 'exact',
  birth_place: person.birthPlace ?? '',
  death_year: person.deathYear ?? null,
  death_month: person.deathMonth ?? null,
  death_day: person.deathDay ?? null,
  death_precision: person.deathPrecision ?? 'exact',
  death_place: person.deathPlace ?? '',
  is_deceased: person.isDeceased ?? false,
})

const toPartnership = (row: PartnershipRow): Partnership => ({
  id: row.id,
  partnerIds: [row.person_a_id, row.person_b_id],
  type: row.type,
  startYear: row.start_year ?? undefined,
  startMonth: row.start_month ?? undefined,
  startDay: row.start_day ?? undefined,
  startPrecision: row.start_precision,
  endYear: row.end_year ?? undefined,
  endMonth: row.end_month ?? undefined,
  endDay: row.end_day ?? undefined,
  endPrecision: row.end_precision,
  ending: row.ending ?? undefined,
})

const fromPartnership = (partnership: Omit<NewPartnership, 'partnerIds'>) => ({
  type: partnership.type,
  start_year: partnership.startYear ?? null,
  start_month: partnership.startMonth ?? null,
  start_day: partnership.startDay ?? null,
  start_precision: partnership.startPrecision ?? 'exact',
  end_year: partnership.endYear ?? null,
  end_month: partnership.endMonth ?? null,
  end_day: partnership.endDay ?? null,
  end_precision: partnership.endPrecision ?? 'exact',
  ending: partnership.ending ?? null,
})

type StoryRow = DateColumns<'event'> & { id: string; person_ids: string[]; title: string; body: string; place: string; updated_at: string }

const toStory = (row: StoryRow): Story => ({
  id: row.id,
  personIds: row.person_ids,
  title: row.title,
  body: row.body,
  year: row.event_year ?? undefined,
  month: row.event_month ?? undefined,
  day: row.event_day ?? undefined,
  precision: row.event_precision,
  place: row.place,
  updatedAt: row.updated_at,
})

const fromStory = (story: StoryDetails) => ({
  person_ids: story.personIds,
  title: story.title,
  body: story.body,
  event_year: story.year ?? null,
  event_month: story.month ?? null,
  event_day: story.day ?? null,
  event_precision: story.precision ?? 'exact',
  place: story.place,
})

interface Result<T> {
  data: T
  error: { message: string } | null
}

export async function unwrap<T>(request: PromiseLike<Result<T>>): Promise<T> {
  const { data, error } = await request
  if (error) throw error
  return data
}

/** The API returns at most this many rows at a time. */
const PAGE_SIZE = 1000

async function loadRows<Row>(db: SupabaseClient, table: string, treeId: string): Promise<Row[]> {
  const rows: Row[] = []
  for (;;) {
    const page = await unwrap(
      db.from(table).select('*').eq('tree_id', treeId).order('created_at').order('id').range(rows.length, rows.length + PAGE_SIZE - 1),
    )
    rows.push(...(page as Row[]))
    if (page!.length < PAGE_SIZE) return rows
  }
}

/** A change that touched nothing means the row is gone, or this person may not change it. */
export async function changeOne(request: PromiseLike<Result<unknown[] | null>>): Promise<void> {
  if ((await unwrap(request))?.length !== 1) throw new Error('Nothing was changed')
}

const TREE_COLUMNS = 'id, name, owner_id, tree_members (user_id, role, limits)'

interface TreeRow {
  id: string
  name: string
  owner_id: string
  tree_members: { user_id: string; role: 'editor' | 'viewer'; limits: ShareLimits | null }[]
}

const roleIn = (tree: TreeRow, userId: string): Role =>
  tree.owner_id === userId ? 'owner' : (tree.tree_members.find((member) => member.user_id === userId)?.role ?? 'viewer')

const isLimitedFor = (tree: TreeRow, userId: string) => !!tree.tree_members.find((member) => member.user_id === userId)?.limits

export async function listTrees(db: SupabaseClient, userId: string): Promise<TreeSummary[]> {
  const rows = await unwrap(db.from('trees').select(`${TREE_COLUMNS}, people (count)`).is('people.removed_at', null).order('created_at'))
  return (rows as unknown as (TreeRow & { people: { count: number }[] })[]).map((tree) => ({
    id: tree.id,
    name: tree.name,
    role: roleIn(tree, userId),
    isLimited: isLimitedFor(tree, userId),
    peopleCount: tree.people[0]?.count ?? 0,
  }))
}

/** Everything saved about one tree. */
export interface TreeRows {
  people: PersonRow[]
  partnerships: PartnershipRow[]
  parentLinks: ParentLinkRow[]
  stories: StoryRow[]
}

/** The family in the saved rows, without anyone who was removed. */
export function toFamily(name: string, { people, partnerships, parentLinks, stories }: TreeRows): Family {
  // Links to removed people stay, so that bringing someone back also brings back their place in the tree.
  const present = new Set(people.filter((person) => !person.removed_at).map(({ id }) => id))
  return {
    name,
    people: people.filter(({ id }) => present.has(id)).map(toPerson),
    partnerships: partnerships.filter((link) => present.has(link.person_a_id) && present.has(link.person_b_id)).map(toPartnership),
    parentLinks: parentLinks
      .filter((link) => present.has(link.child_id) && present.has(link.parent_id))
      .map((link) => ({ id: link.id, childId: link.child_id, parentId: link.parent_id, kind: link.kind, startYear: link.start_year ?? undefined })),
    stories: stories.filter(({ person_ids: ids }) => ids.some((id) => present.has(id))).map(toStory),
  }
}

/** A tree and everyone in it, or undefined if it does not exist or is not shared with this user. */
export async function loadTree(db: SupabaseClient, treeId: string, userId: string): Promise<Tree | undefined> {
  const [tree, people, partnerships, parentLinks, stories, selves] = await Promise.all([
    unwrap(db.from('trees').select(TREE_COLUMNS).eq('id', treeId).maybeSingle()),
    loadRows<PersonRow>(db, 'people', treeId),
    loadRows<PartnershipRow>(db, 'partnerships', treeId),
    loadRows<ParentLinkRow>(db, 'parent_links', treeId),
    loadRows<StoryRow>(db, 'stories', treeId),
    unwrap(db.from('tree_selves').select('person_id').eq('tree_id', treeId)),
  ])
  if (!tree) return undefined
  const row = tree as unknown as TreeRow
  const isLimited = isLimitedFor(row, userId)
  let rows: TreeRows = { people, partnerships, parentLinks, stories }
  if (isLimited) {
    // The tables gave nothing. This has what the owner left in.
    const limited = (await unwrap(db.rpc('open_limited_tree', { tree: treeId }))) as (Omit<TreeRows, 'parentLinks'> & { parent_links: ParentLinkRow[] }) | null
    // Lifted in between, so the tables have it now.
    if (!limited) return loadTree(db, treeId, userId)
    rows = { ...limited, parentLinks: limited.parent_links }
  }

  return {
    id: row.id,
    role: roleIn(row, userId),
    isLimited,
    selfId: selves?.[0]?.person_id,
    family: toFamily(row.name, rows),
    removed: people.filter(({ removed_at: removedAt }) => removedAt).map(toPerson),
  }
}

/** Remembers who the person using the app is in a tree, or that they aren't in it. */
export const saveSelf = (db: SupabaseClient, treeId: string, personId: string | undefined) => unwrap(db.rpc('set_self', { tree: treeId, person: personId ?? null }))

export async function createTree(db: SupabaseClient, name: string): Promise<string> {
  return (await unwrap(db.from('trees').insert({ name }).select('id').single()))!.id
}

/** How many rows to add in one request. */
const BATCH_SIZE = 500

async function insertAll(db: SupabaseClient, table: string, rows: object[]): Promise<void> {
  for (let start = 0; start < rows.length; start += BATCH_SIZE) await unwrap(db.from(table).insert(rows.slice(start, start + BATCH_SIZE)))
}

/** Creates a tree with everyone from a file in it. If any of it fails, no half tree stays behind. */
export async function createTreeFrom(db: SupabaseClient, family: Family): Promise<string> {
  const treeId = await createTree(db, family.name)
  try {
    // Rows added together are later read back by id, so sorted ids keep everyone in order.
    const newIds = family.people.map(() => crypto.randomUUID()).sort()
    const ids = new Map(family.people.map(({ id }, i) => [id, newIds[i]]))
    await insertAll(db, 'people', family.people.map((person) => ({ id: ids.get(person.id), tree_id: treeId, ...fromPerson(person), avatar: person.avatar ?? null })))

    const partnershipIds = family.partnerships.map(() => crypto.randomUUID()).sort()
    await insertAll(db, 'partnerships', family.partnerships.map(({ partnerIds, ...rest }, i) => (
      { id: partnershipIds[i], tree_id: treeId, person_a_id: ids.get(partnerIds[0]), person_b_id: ids.get(partnerIds[1]), ...fromPartnership(rest) }
    )))

    const linkIds = family.parentLinks.map(() => crypto.randomUUID()).sort()
    await insertAll(db, 'parent_links', family.parentLinks.map(({ childId, parentId, kind, startYear }, i) => (
      { id: linkIds[i], tree_id: treeId, child_id: ids.get(childId), parent_id: ids.get(parentId), kind, start_year: startYear ?? null }
    )))

    const stories = family.stories ?? []
    const storyIds = stories.map(() => crypto.randomUUID()).sort()
    await insertAll(db, 'stories', stories.map(({ personIds, ...rest }, i) => (
      { id: storyIds[i], tree_id: treeId, ...fromStory({ ...rest, personIds: personIds.map((id) => ids.get(id)!) }) }
    )))
  } catch (error) {
    await deleteTree(db, treeId).catch(() => undefined)
    throw error
  }
  return treeId
}

export const renameTree = (db: SupabaseClient, treeId: string, name: string) =>
  changeOne(db.from('trees').update({ name }).eq('id', treeId).select('id'))

export const deleteTree = (db: SupabaseClient, treeId: string) => changeOne(db.from('trees').delete().eq('id', treeId).select('id'))

export async function addLinks(db: SupabaseClient, treeId: string, links: NewLinks): Promise<void> {
  if ('partnership' in links) {
    const { partnerIds, ...rest } = links.partnership
    await unwrap(db.from('partnerships').insert({ tree_id: treeId, person_a_id: partnerIds[0], person_b_id: partnerIds[1], ...fromPartnership(rest) }))
  } else {
    const rows = links.parentLinks.map(({ childId, parentId, kind }) => ({ tree_id: treeId, child_id: childId, parent_id: parentId, kind }))
    if (rows.length > 0) await unwrap(db.from('parent_links').insert(rows))
  }
}

/** Adds someone together with their links. If the links fail, the person does not stay behind on their own. */
export async function addPerson(db: SupabaseClient, treeId: string, id: string, person: PersonDetails, links?: NewLinks): Promise<void> {
  await unwrap(db.from('people').insert({ id, tree_id: treeId, ...fromPerson(person) }))
  if (!links) return
  try {
    await addLinks(db, treeId, links)
  } catch (error) {
    await removePerson(db, id).catch(() => undefined)
    throw error
  }
}

/** Saves someone's details, unless they changed since `person` was loaded. */
export async function savePerson(db: SupabaseClient, { id, updatedAt }: Person, details: PersonDetails): Promise<void> {
  const saved = await unwrap(db.from('people').update(fromPerson(details)).eq('id', id).eq('updated_at', updatedAt!).select('id'))
  if (saved?.length !== 1) throw new ConflictError()
}

export const saveAvatar = (db: SupabaseClient, id: string, avatar: Avatar | undefined) =>
  changeOne(db.from('people').update({ avatar: avatar ?? null }).eq('id', id).select('id'))

export const removePerson = (db: SupabaseClient, id: string) =>
  changeOne(db.from('people').update({ removed_at: new Date().toISOString() }).eq('id', id).select('id'))

export const restorePerson = (db: SupabaseClient, id: string) => changeOne(db.from('people').update({ removed_at: null }).eq('id', id).select('id'))

export const savePartnership = (db: SupabaseClient, id: string, partnership: Omit<NewPartnership, 'partnerIds'>) =>
  changeOne(db.from('partnerships').update(fromPartnership(partnership)).eq('id', id).select('id'))

export const deletePartnership = (db: SupabaseClient, id: string) => changeOne(db.from('partnerships').delete().eq('id', id).select('id'))

export const saveParentKind = (db: SupabaseClient, id: string, kind: ParentKind) =>
  changeOne(db.from('parent_links').update({ kind }).eq('id', id).select('id'))

export const deleteParentLink = (db: SupabaseClient, id: string) => changeOne(db.from('parent_links').delete().eq('id', id).select('id'))

export const addStory = (db: SupabaseClient, treeId: string, story: StoryDetails, id: string = crypto.randomUUID()) =>
  unwrap(db.from('stories').insert({ id, tree_id: treeId, ...fromStory(story) }))

/** Saves a story, unless it changed since `story` was loaded. */
export async function saveStory(db: SupabaseClient, { id, updatedAt }: Story, details: StoryDetails): Promise<void> {
  const saved = await unwrap(db.from('stories').update(fromStory(details)).eq('id', id).eq('updated_at', updatedAt!).select('id'))
  if (saved?.length !== 1) throw new ConflictError()
}

export const deleteStory = (db: SupabaseClient, id: string) => changeOne(db.from('stories').delete().eq('id', id).select('id'))

/** What to tell someone when loading or saving fails. */
export function treeMessage(error: unknown): string {
  if (error instanceof ConflictError) return 'Someone else changed this while you were editing. Close this and open it again to see their changes.'
  if (error instanceof TreeProblem) return error.message
  const { code, message = '' } = (error ?? {}) as { code?: string; message?: string }
  if (message.includes('own ancestor')) return 'That would make someone their own ancestor. Check who is the parent and who is the child.'
  if (message.includes('compared too often')) return 'You compared these trees many times today. Try again tomorrow.'
  if (message.includes('more than 1500 people')) return 'Kin can only compare trees of up to 1500 people.'
  if (message.includes('links are still waiting')) return 'You have many links that nobody opened yet. Cancel some first.'
  if (code === '23505') return 'They are already linked that way.'
  if (code === '42501') return 'You can’t change this tree.'
  if (/failed to fetch|networkerror|load failed/i.test(message)) return 'We can’t reach the server. Check your connection and try again.'
  return 'Something went wrong. Try again.'
}
