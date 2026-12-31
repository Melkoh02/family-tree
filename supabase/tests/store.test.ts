import { randomUUID } from 'node:crypto'
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import pg from 'pg'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import type { PersonDetails } from '../../src/family/types.ts'
import {
  addLinks, addPerson, addStory, ConflictError, createTree, createTreeFrom, deleteStory, deleteTree, listTrees, loadTree, removePerson, renameTree, restorePerson, saveAvatar, saveParentKind,
  savePartnership, savePerson, saveSelf, saveStory, treeMessage,
} from '../../src/trees/store.ts'
import { acceptInvite, createInvite, deleteInvite, listInvites, listMembers, lookAtInvite, removeMember, setMemberAccess, shareTree } from '../../src/trees/sharing.ts'
import { acceptComparison, answerMatch, compareAgain, createComparison, endComparison, listComparisons, listMatches, lookAtComparison, shareCompared } from '../../src/compare/comparisons.ts'
import { readTree, writeTree } from '../../src/trees/treeFile.ts'
import { samples } from '../../src/family/samples/index.ts'
import { databaseUrl } from './database.ts'

const { SUPABASE_URL: url, SUPABASE_KEY: key } = process.env

// Runs what the app runs, through the real API. Needs the whole local Supabase stack, which CI starts.
describe.runIf(url)('saving trees', { timeout: 30_000 }, () => {
  const admin = new pg.Client(databaseUrl)
  let owner: { db: SupabaseClient; id: string; email: string }
  let viewer: typeof owner
  let tree: string

  async function createUser() {
    const db = createClient(url!, key!, { auth: { persistSession: false, autoRefreshToken: false } })
    const login = { email: `${randomUUID()}@example.test`, password: randomUUID() }
    await db.auth.signUp(login)
    await admin.query(`update accounts set status = 'approved' where email = $1`, [login.email])
    const { data, error } = await db.auth.signInWithPassword(login)
    if (error) throw error
    return { db, id: data.user.id, email: login.email }
  }

  beforeAll(async () => {
    await admin.connect()
    ;[owner, viewer] = [await createUser(), await createUser()]
    tree = await createTree(owner.db, 'The Halvorsens')
    await shareTree(owner.db, tree, viewer.email, 'viewer')
  }, 60_000)
  afterAll(() => admin.end())

  const load = async (user = owner) => (await loadTree(user.db, tree, user.id))!
  const add = async (givenName: string, details: Partial<PersonDetails> = {}, links?: (id: string) => Parameters<typeof addLinks>[2]) => {
    const id = randomUUID()
    await addPerson(owner.db, tree, id, { givenName, familyName: '', ...details }, links?.(id))
    return id
  }

  it('keeps everything about a person, their links and their avatar', async () => {
    const details: PersonDetails = {
      givenName: 'Ruth', familyName: 'Halvorsen', birthYear: 1938, birthMonth: 2, birthDay: 3, birthPrecision: 'exact', birthPlace: 'Bergen',
      deathYear: 2020, deathPrecision: 'about', deathPlace: 'Oslo', isDeceased: true,
    }
    const ruth = await add('Ruth', details)
    const emil = await add('Emil', {}, (id) => ({ partnership: { partnerIds: [ruth, id], type: 'married', startYear: 1960 } }))
    const ingrid = await add('Ingrid', {}, (id) => ({ parentLinks: [ruth, emil].map((parentId) => ({ childId: id, parentId, kind: 'birth' })) }))

    let { family } = await load()
    const saved = family.people.find(({ id }) => id === ruth)!
    expect(saved).toMatchObject(details)
    await saveAvatar(owner.db, saved.id, { sex: 'female', hairStyle: 'bun', hairColour: 'white', skinTone: 'tone-2', clothes: '#7a5c99', glasses: true, beard: 'goatee' })
    await savePartnership(owner.db, family.partnerships[0].id, { type: 'married', startYear: 1960, ending: 'divorced', endYear: 1980 })
    await saveParentKind(owner.db, family.parentLinks.find(({ parentId }) => parentId === emil)!.id!, 'adoptive')

    ;({ family } = await load())
    expect(family.people.find(({ id }) => id === ruth)!.avatar).toMatchObject({ hairStyle: 'bun', clothes: '#7a5c99', beard: 'goatee' })
    expect(family.partnerships).toMatchObject([{ partnerIds: [ruth, emil], ending: 'divorced', endYear: 1980 }])
    expect(family.parentLinks.map(({ childId, parentId, kind }) => [childId, parentId, kind])).toEqual(
      expect.arrayContaining([[ingrid, ruth, 'birth'], [ingrid, emil, 'adoptive']]),
    )
  })

  it('refuses to save over someone else’s changes', async () => {
    const id = await add('Lars')
    const seen = (await load()).family.people.find((person) => person.id === id)!
    await savePerson(owner.db, seen, { givenName: 'Lars', familyName: 'First' })
    await expect(savePerson(owner.db, seen, { givenName: 'Lars', familyName: 'Second' })).rejects.toThrow(ConflictError)
  })

  it('keeps stories, and protects them from being saved over', async () => {
    const [ruth, emil] = [await add('Ruth'), await add('Emil')]
    const details = { personIds: [ruth, emil], title: 'The move', body: 'By train.\nTwo days.', place: 'Oslo', year: 1961, month: 5, day: undefined, precision: 'about' as const }
    await addStory(owner.db, tree, details)
    const find = async (user = owner) => (await load(user)).family.stories!.find(({ title }) => title.startsWith('The move'))
    const seen = (await find())!
    expect(seen).toMatchObject(details)
    expect(await find(viewer)).toMatchObject(details)
    await saveStory(owner.db, seen, { ...details, title: 'The move north' })
    await expect(saveStory(owner.db, seen, details)).rejects.toThrow(ConflictError)
    await expect(addStory(viewer.db, tree, details)).rejects.toMatchObject({ code: '42501' })
    await deleteStory(owner.db, seen.id)
    expect(await find()).toBeUndefined()
    await addStory(owner.db, tree, seen, seen.id)
    expect(await find()).toMatchObject({ ...details, id: seen.id })
  })

  it('explains loops and repeated links', async () => {
    const parent = await add('Kofi')
    const child = await add('Daniel', {}, (id) => ({ parentLinks: [{ childId: id, parentId: parent, kind: 'birth' }] }))
    const link = (childId: string, parentId: string) => addLinks(owner.db, tree, { parentLinks: [{ childId, parentId, kind: 'birth' }] }).catch(treeMessage)
    expect(await link(parent, child)).toContain('own ancestor')
    expect(await link(child, parent)).toContain('already linked')
  })

  it('does not leave someone behind when their links fail', async () => {
    const id = randomUUID()
    const links = { parentLinks: [{ childId: id, parentId: id, kind: 'birth' as const }] }
    await expect(addPerson(owner.db, tree, id, { givenName: 'Nobody', familyName: '' }, links)).rejects.toThrow()
    expect((await load()).family.people.some((person) => person.id === id)).toBe(false)
  })

  it('removes and brings back people with their links', async () => {
    const parent = await add('Grace')
    await add('Paul', {}, (id) => ({ parentLinks: [{ childId: id, parentId: parent, kind: 'birth' }] }))
    const linked = async () => (await load()).family.parentLinks.some(({ parentId }) => parentId === parent)
    await removePerson(owner.db, parent)
    expect(await linked()).toBe(false)
    expect((await load()).removed.map(({ id }) => id)).toContain(parent)
    expect((await load(viewer)).removed).toEqual([])
    await restorePerson(owner.db, parent)
    expect(await linked()).toBe(true)
  })

  it('lists trees with roles and counts, and lets viewers only look', async () => {
    const count = (await load()).family.people.length
    expect(await listTrees(owner.db, owner.id)).toEqual([{ id: tree, name: 'The Halvorsens', role: 'owner', isLimited: false, peopleCount: count }])
    expect(await listTrees(viewer.db, viewer.id)).toEqual([{ id: tree, name: 'The Halvorsens', role: 'viewer', isLimited: false, peopleCount: count }])
    await expect(renameTree(viewer.db, tree, 'Mine')).rejects.toThrow()
    await expect(addPerson(viewer.db, tree, randomUUID(), { givenName: 'No', familyName: '' })).rejects.toMatchObject({ code: '42501' })
  })

  it('shares, changes and stops sharing', async () => {
    const member = { userId: viewer.id, name: '', email: viewer.email }
    expect(await listMembers(owner.db, tree)).toEqual([{ ...member, role: 'viewer' }])
    await setMemberAccess(owner.db, tree, viewer.id, 'editor')
    expect((await load(viewer)).role).toBe('editor')
    expect(await shareTree(owner.db, tree, ` ${viewer.email.toUpperCase()} `, 'viewer')).toBe(viewer.email)
    expect((await load(viewer)).role).toBe('viewer')
    expect(await listMembers(viewer.db, tree)).toEqual([])
    expect(await shareTree(owner.db, tree, 'nobody@example.test', 'viewer').catch(treeMessage)).toContain('No approved account')
    await expect(shareTree(viewer.db, tree, owner.email, 'editor')).rejects.toMatchObject({ code: '42501' })
    await removeMember(viewer.db, tree, viewer.id)
    expect(await loadTree(viewer.db, tree, viewer.id)).toBeUndefined()
  })

  it('remembers who someone is in a tree', async () => {
    await shareTree(owner.db, tree, viewer.email, 'viewer')
    const id = await add('Me')
    await saveSelf(owner.db, tree, id)
    expect([(await load()).selfId, (await load(viewer)).selfId]).toEqual([id, undefined])
    await saveSelf(owner.db, tree, undefined)
    expect((await load()).selfId).toBeUndefined()
  })

  it('gives a viewer with limits only what is left', async () => {
    const shared = await createTree(owner.db, 'Limited')
    const [seen, unseen] = [randomUUID(), randomUUID()]
    await addPerson(owner.db, shared, seen, { givenName: 'Seen', familyName: '', birthYear: 1950, birthMonth: 4 })
    await addPerson(owner.db, shared, unseen, { givenName: 'Unseen', familyName: '' })
    await shareTree(owner.db, shared, viewer.email, 'viewer', { dates: 'years', living: 'same', places: true, stories: true, people: [seen] })
    const limited = (await loadTree(viewer.db, shared, viewer.id))!
    expect(limited).toMatchObject({ role: 'viewer', isLimited: true })
    expect(limited.family.people).toEqual([expect.objectContaining({ givenName: 'Seen', birthYear: 1950, birthMonth: undefined })])
    expect((await listTrees(viewer.db, viewer.id)).find(({ id }) => id === shared)).toMatchObject({ isLimited: true })
    await setMemberAccess(owner.db, shared, viewer.id, 'viewer')
    expect((await loadTree(viewer.db, shared, viewer.id))!.family.people).toHaveLength(2)
    await deleteTree(owner.db, shared)
  })

  it('lets people join with a link until it is cancelled', async () => {
    const shared = await createTree(owner.db, 'Joinable')
    await createInvite(owner.db, shared, 'viewer')
    const [invite] = await listInvites(owner.db, shared)
    expect(await listInvites(viewer.db, shared)).toEqual([])
    expect(await lookAtInvite(viewer.db, invite.id)).toEqual({ treeName: 'Joinable', invitedBy: '', role: 'viewer', isLimited: false })
    expect(await acceptInvite(viewer.db, invite.id)).toBe(shared)
    expect((await loadTree(viewer.db, shared, viewer.id))!.role).toBe('viewer')
    await deleteInvite(owner.db, invite.id)
    expect(await lookAtInvite(viewer.db, invite.id)).toBeUndefined()
    expect(await acceptInvite(viewer.db, invite.id)).toBeNull()
    await deleteTree(owner.db, shared)
  })

  it('compares two trees without showing either', async () => {
    const [mine, theirs] = [await createTree(owner.db, 'Mine'), await createTree(viewer.db, 'Theirs')]
    const [ann, anne] = [randomUUID(), randomUUID()]
    const born = { birthYear: 1950, birthMonth: 4, birthDay: 5 }
    await addPerson(owner.db, mine, ann, { givenName: 'Ann', familyName: 'Lopez', ...born })
    await addPerson(viewer.db, theirs, anne, { givenName: 'Ann', familyName: 'Lopes', ...born })

    const id = await createComparison(owner.db, mine)
    expect(await lookAtComparison(viewer.db, id)).toEqual({ invitedBy: '' })
    expect(await acceptComparison(viewer.db, id, theirs)).toBe(id)
    const [match] = await listMatches(owner.db, id)
    expect(match).toMatchObject({ personId: ann, agrees: ['given_name', 'family_name', 'birthday'], other: undefined })
    await answerMatch(owner.db, match.id, 'yes')
    await answerMatch(viewer.db, match.id, 'yes')
    await compareAgain(viewer.db, id)
    expect((await listMatches(viewer.db, id))[0]).toMatchObject({ personId: anne, answer: 'yes', otherAnswer: 'yes' })
    expect(await loadTree(viewer.db, mine, viewer.id)).toBeUndefined()

    expect(await shareCompared(owner.db, id, 'viewer', { dates: 'none', living: 'same', places: true, stories: true })).toBe(true)
    expect((await loadTree(viewer.db, mine, viewer.id))!.family.people).toEqual([expect.objectContaining({ givenName: 'Ann', birthYear: undefined })])
    expect(await listComparisons(owner.db)).toEqual([expect.objectContaining({ id, treeName: 'Mine', isShared: true, otherTreeId: undefined, confirmed: 1 })])
    await endComparison(viewer.db, id)
    expect(await listComparisons(owner.db)).toEqual([])
    await deleteTree(owner.db, mine)
    await deleteTree(viewer.db, theirs)
  })

  it('brings back a downloaded tree, in the same order', async () => {
    const strip = (text: string) => {
      const file = JSON.parse(text) as { people: { id: string }[]; stories?: { personIds: string[] }[] }
      const at = (id: string) => file.people.findIndex((person) => person.id === id)
      const stories = file.stories?.map((story) => ({ ...story, id: undefined, personIds: story.personIds.map(at) }))
      // Ids are new, so compare them by position.
      return { ...file, people: file.people.map((person, i) => ({ ...person, id: i })), savedAt: undefined, stories, partnerships: undefined, parentLinks: undefined }
    }
    const links = ({ people, partnerships, parentLinks }: ReturnType<typeof readTree>) => {
      const at = (id: string) => people.findIndex((person) => person.id === id)
      return [partnerships.map((link) => [...link.partnerIds.map(at), link.startYear, link.ending]), parentLinks.map((link) => [at(link.childId), at(link.parentId), link.kind, link.startYear])]
    }
    for (const { family } of samples) {
      const original = readTree(writeTree(family))
      const id = await createTreeFrom(owner.db, original)
      const copy = (await loadTree(owner.db, id, owner.id))!.family
      expect(strip(writeTree(copy))).toEqual(strip(writeTree(original)))
      expect(links(copy)).toEqual(links(original))
      await deleteTree(owner.db, id)
    }
  })

  it('leaves no half tree behind when a file has a loop', async () => {
    const before = await listTrees(owner.db, owner.id)
    const people = ['a', 'b'].map((id) => ({ id, givenName: id, familyName: '' }))
    const parentLinks = [{ childId: 'a', parentId: 'b', kind: 'birth' as const }, { childId: 'b', parentId: 'a', kind: 'birth' as const }]
    expect(await createTreeFrom(owner.db, { name: 'Loop', people, partnerships: [], parentLinks }).catch(treeMessage)).toContain('own ancestor')
    expect(await listTrees(owner.db, owner.id)).toEqual(before)
  })

  it('loads more people than the API returns at once', async () => {
    const big = await createTree(owner.db, 'Big')
    await admin.query('insert into people (tree_id, given_name) select $1, g::text from generate_series(1, 1203) g', [big])
    expect((await loadTree(owner.db, big, owner.id))!.family.people).toHaveLength(1203)
    await deleteTree(owner.db, big)
    expect(await loadTree(owner.db, big, owner.id)).toBeUndefined()
  })
})
