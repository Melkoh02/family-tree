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

type Details = { family?: string; year?: number; month?: number; day?: number; about?: boolean; place?: string }
const add = async (tree: string, given: string, { family: name = '', year, month, day, about, place = '' }: Details = {}) =>
  (await db.sql<{ id: string }>(
    `insert into people (tree_id, given_name, family_name, birth_year, birth_month, birth_day, birth_precision, birth_place) values ($1, $2, $3, $4, $5, $6, $7, $8) returning id`,
    [tree, given, name, year ?? null, month ?? null, day ?? null, about ? 'about' : 'exact', place],
  ))[0].id
const parent = (tree: string, child: string, ...parents: string[]) =>
  Promise.all(parents.map((id) => db.sql(`insert into parent_links (tree_id, child_id, parent_id, kind) values ($1, $2, $3, 'birth')`, [tree, child, id])))
const call = async <T>(user: User | null, name: string, ...values: unknown[]) =>
  (await db.as<Record<string, T>>(user && family.users[user], `select ${name}(${values.map((_, i) => `$${i + 1}`)}) as result`, values))[0].result
const rows = (user: User, name: string, ...values: unknown[]) => db.as(family.users[user], `select * from ${name}(${values.map((_, i) => `$${i + 1}`)})`, values)

describe('names', () => {
  const words = async (name: string) => (await db.sql<{ words: string[] }>('select private.name_words($1) as words', [name]))[0].words
  it.each([['Vicente', 'Bicente'], ['LÓPEZ', 'lopes'], ['Sofía', 'Sophia'], ['María de los Ángeles', 'Maria Angeles'], ['Núñez-Vera', 'Vera Nunez'], ['Giménez', 'Jimenez'], ['Quique', 'Kike'], ['Hernán', 'Ernan']])('%s and %s sound the same', async (a, b) => {
    expect(await words(a)).toEqual(await words(b))
  })
  it('keep apart what is different, work in any script, and leave out placeholders', async () => {
    expect(await words('Mario')).not.toEqual(await words('Maria'))
    expect(await words('さくら')).toEqual(['さくら'])
    expect(await words('Unknown')).toEqual([])
    expect(await words(' - ')).toEqual([])
  })
})

describe('finding the same person', () => {
  let a: string
  let b: string
  beforeEach(() => {
    a = family.tree
    b = family.otherTree
  })
  const find = () => db.sql<{ person_a_id: string; person_b_id: string; score: number; agrees: string[]; differs: string[] }>('select * from private.find_matches($1, $2)', [a, b])
  const between = async (one: [string, Details], other: [string, Details]) => {
    await add(a, ...one)
    await add(b, ...other)
    return (await find())[0]
  }

  it('is very sure about a full name and birthday', async () => {
    const match = await between(['Víctor Manuel', { family: 'López', year: 1961, month: 4, day: 2 }], ['Victor', { family: 'Lopes', year: 1961, month: 4, day: 2 }])
    expect(match.score).toBeGreaterThan(95)
    expect(match).toMatchObject({ agrees: ['part_of_given_name', 'family_name', 'birthday'], differs: [] })
  })

  it('is not sure about a name alone, however long', async () => {
    const match = await between(['Juan Carlos', { family: 'González Benítez' }], ['Juan Carlos', { family: 'Gonzalez Benitez' }])
    expect(match.score).toBeLessThanOrEqual(70)
  })

  it('does not take a grandfather for his grandson', async () => {
    expect(await between(['Emil', { family: 'Hale', year: 1901 }], ['Emil', { family: 'Hale', year: 1961 }])).toBeUndefined()
  })

  it('needs a first name', async () => {
    expect(await between(['', { family: 'Hale', year: 1961, month: 1, day: 1 }], ['', { family: 'Hale', year: 1961, month: 1, day: 1 }])).toBeUndefined()
  })

  it('knows people by their family when there are no dates, and picks the right one of two', async () => {
    const [annA, emilA, ruthA] = [await add(a, 'Ann', { family: 'Hale' }), await add(a, 'Emil', { family: 'Hale' }), await add(a, 'Ruth', { family: 'Moss' })]
    const [annB, emilB, ruthB] = [await add(b, 'Ann', { family: 'Hale' }), await add(b, 'Emil', { family: 'Hale' }), await add(b, 'Ruth', { family: 'Moss' })]
    const [cousin, otherParent] = [await add(b, 'Ann', { family: 'Hale' }), await add(b, 'Otto', { family: 'Hale' })]
    await parent(a, annA, emilA, ruthA)
    await parent(b, annB, emilB, ruthB)
    await parent(b, cousin, otherParent)
    const found = await find()
    const ann = found.find(({ person_a_id: id }) => id === annA)!
    expect(ann.person_b_id).toBe(annB)
    expect(ann.score).toBeGreaterThan(90)
    expect(ann.agrees).toContain('parents')
    expect(found).toHaveLength(3)
    expect(cousin).toBeTruthy()
  })

  it('says what is different', async () => {
    const match = await between(['Ann Mary', { family: 'Hale', year: 1961, month: 4, day: 2, place: 'Oslo' }], ['Ann Mary', { family: 'Moss', year: 1961, month: 4, day: 2, place: 'Oslo, Norway' }])
    expect(match).toMatchObject({ agrees: ['given_name', 'birthday', 'birth_place'], differs: ['family_name'] })
  })

  it('is quick for large trees', async () => {
    const fill = (tree: string) =>
      db.sql(
        `with made as (
          insert into people (tree_id, given_name, family_name, birth_year)
          select $1, (array['Juan','Maria','Jose','Ana','Luis','Rosa','Carlos','Elena','Pedro','Marta'])[1 + n % 10] || ' ' || (array['Alberto','Beatriz','Cesar','Dora','Emilio','Flora','Gustavo'])[1 + n % 7],
            (array['Ayala','Benitez','Caceres','Duarte','Escobar','Ferreira','Gomez','Hermosa','Insfran','Jara','Kunz'])[1 + n % 11], 1900 + n % 97
          from generate_series(1, 600) n returning id, tree_id)
        , numbered as (select *, row_number() over () as n from made)
        insert into parent_links (tree_id, child_id, parent_id, kind) select c.tree_id, c.id, p.id, 'birth' from numbered c join numbered p on p.n in (c.n / 3, c.n / 3 + 1) and p.n < c.n`,
        [tree],
      )
    await fill(a)
    await fill(b)
    const start = Date.now()
    expect((await find()).length).toBeGreaterThan(100)
    // The API gives up after 8 seconds.
    expect(Date.now() - start).toBeLessThan(6000)
  }, 30_000)
})

describe('a comparison', () => {
  let mine: string
  let theirs: string
  beforeEach(async () => {
    mine = await add(family.tree, 'Ann', { family: 'Hale', year: 1961, month: 4, day: 2 })
    theirs = await add(family.otherTree, 'Anne Ann', { family: 'Hale-Secret', year: 1961, month: 4, day: 2, place: 'Hidden Town' })
    await db.sql(`update accounts set name = 'Ruth' where user_id = $1`, [family.users.owner])
  })
  const create = (user: User | null = 'owner', tree = family.tree) => call<string>(user, 'create_comparison', tree)
  const accept = (id: string, user: User | null = 'stranger', tree = family.otherTree) => call<string | null>(user, 'accept_comparison', id, tree)
  const start = async () => (await accept(await create()))!
  const matchOf = async (user: User, id: string) => (await rows(user, 'list_matches', id))[0]

  it('shows each side only their own person, and nothing that only the other tree has', async () => {
    const id = await start()
    const [first, second] = [await rows('owner', 'list_matches', id), await rows('stranger', 'list_matches', id)]
    expect(first).toEqual([expect.objectContaining({ person_id: mine, answer: null, other_person_id: null, other_person_name: null })])
    expect(second).toEqual([expect.objectContaining({ person_id: theirs, other_person_id: null })])
    const all = JSON.stringify([first, await rows('owner', 'list_comparisons')])
    for (const secret of [theirs, family.otherTree, 'Secret', 'Hidden', 'Priya', 'Tree of stranger', '@example.test']) expect(all).not.toContain(secret)
    expect(await db.as(family.users.owner, 'select 1 from people where tree_id = $1', [family.otherTree])).toEqual([])
  })

  it('cannot be read or changed around the functions', async () => {
    await start()
    for (const user of ['owner', 'stranger', 'viewer'] as const)
      for (const table of ['comparisons', 'matches']) await expect(db.as(family.users[user], `select 1 from ${table}`)).rejects.toThrow('permission denied')
  })

  it('is between owners: nobody else can start, accept or see it', async () => {
    for (const user of ['editor', 'viewer', 'stranger', null] as const) await expect(create(user)).rejects.toThrow(/Only the owner|permission denied/)
    const id = await create()
    await expect(accept(id, 'viewer', family.tree)).rejects.toThrow('Only the owner')
    expect(await accept(id, 'owner', family.tree)).toBeNull()
    expect(await accept(randomUUID())).toBeNull()
    await accept(id)
    expect(await rows('editor', 'list_matches', id)).toEqual([])
    expect(await rows('editor', 'list_comparisons')).toEqual([])
    const match = await matchOf('owner', id)
    await expect(call('editor', 'answer_match', match.id, 'yes')).rejects.toThrow('not yours')
    for (const name of ['compare_again', 'end_comparison']) await expect(call('editor', name, id)).rejects.toThrow('not yours')
  })

  it('has a link that works once, and only for a while', async () => {
    const id = await create()
    expect(await rows('stranger', 'look_at_comparison', id)).toEqual([{ invited_by: 'Ruth' }])
    await accept(id)
    expect(await rows('stranger', 'look_at_comparison', id)).toEqual([])
    const [{ id: another }] = await db.as<{ id: string }>(family.users.viewer, `insert into trees (name) values ('Third') returning id`)
    expect(await accept(id, 'viewer', another)).toBeNull()
    const old = await create()
    await db.sql(`update comparisons set expires_at = now() where id = $1`, [old])
    expect(await accept(old, 'viewer', another)).toBeNull()
  })

  it('is the same one when the same trees are compared twice', async () => {
    const id = await start()
    expect(await accept(await create())).toBe(id)
    expect(await rows('owner', 'list_comparisons')).toHaveLength(1)
  })

  it('is confirmed when both say yes, and hides the other answer until then', async () => {
    const id = await start()
    const { id: match } = await matchOf('owner', id)
    await call('owner', 'answer_match', match, 'yes')
    expect(await matchOf('stranger', id)).toMatchObject({ answer: null, has_other_answered: true, other_answer: null })
    expect((await rows('owner', 'list_comparisons'))[0]).toMatchObject({ other_name: '', to_answer: 0, waiting: 1, confirmed: 0 })
    expect((await rows('stranger', 'list_comparisons'))[0]).toMatchObject({ other_name: 'Ruth', to_answer: 1, waiting: 0 })
    await expect(call('owner', 'share_compared', id, 'viewer')).rejects.toThrow('confirm someone first')
    await call('stranger', 'answer_match', match, 'yes')
    expect(await matchOf('owner', id)).toMatchObject({ answer: 'yes', other_answer: 'yes' })
    expect((await rows('stranger', 'list_comparisons'))[0]).toMatchObject({ confirmed: 1 })
    await call('owner', 'answer_match', match, null)
    expect(await matchOf('stranger', id)).toMatchObject({ other_answer: null })
  })

  it('lets either share their own tree after that, with limits', async () => {
    const id = await start()
    const { id: match } = await matchOf('owner', id)
    for (const user of ['owner', 'stranger'] as const) await call(user, 'answer_match', match, 'yes')
    const limits = JSON.stringify({ dates: 'none', living: 'same', places: false, stories: false, people: [mine] })
    expect(await call('owner', 'share_compared', id, 'viewer', limits)).toBe(true)
    expect(await call('owner', 'share_compared', id, 'editor')).toBe(false)
    const tree = await call<{ people: unknown[] }>('stranger', 'open_limited_tree', family.tree)
    expect(tree.people).toEqual([expect.objectContaining({ given_name: 'Ann', birth_year: null })])
    // Seeing a part is not enough to see who the match is.
    expect(await matchOf('stranger', id)).toMatchObject({ other_person_id: null })
    expect(await call('stranger', 'share_compared', id, 'viewer')).toBe(true)
    expect(await matchOf('owner', id)).toMatchObject({ other_person_id: theirs, other_person_name: 'Anne Ann Hale-Secret' })
  })

  it('keeps answers when looking again, and finds the next best after a no', async () => {
    const id = await start()
    const { id: match } = await matchOf('owner', id)
    await call('stranger', 'answer_match', match, 'no')
    const better = await add(family.otherTree, 'Ann', { family: 'Hale', year: 1961 })
    await call('owner', 'compare_again', id)
    const found = await rows('stranger', 'list_matches', id)
    expect(found.map(({ person_id: person }) => person).sort()).toEqual([theirs, better].sort())
    expect(found.find(({ person_id: person }) => person === theirs)).toMatchObject({ answer: 'no' })
  })

  it('still counts someone who was confirmed as a clue for their children', async () => {
    const [child, otherChild] = [await add(family.tree, 'Otto', { family: 'Hale' }), await add(family.otherTree, 'Otto', { family: 'Hale' })]
    await parent(family.tree, child, mine)
    await parent(family.otherTree, otherChild, theirs)
    const id = await start()
    const otto = async () => (await rows('owner', 'list_matches', id)).find(({ person_id: person }) => person === child)!
    const before = await otto()
    expect(before.agrees).toContain('parents')
    const ann = (await rows('owner', 'list_matches', id)).find(({ person_id: person }) => person === mine)!
    await call('owner', 'answer_match', ann.id, 'yes')
    await call('owner', 'compare_again', id)
    expect(await otto()).toMatchObject({ score: before.score, agrees: before.agrees })
    expect((await rows('owner', 'list_matches', id)).filter(({ person_id: person }) => person === mine)).toHaveLength(1)
  })

  it('cannot be repeated without end', async () => {
    const id = await start()
    for (let i = 0; i < 9; i++) await call('owner', 'compare_again', id)
    await expect(call('stranger', 'compare_again', id)).rejects.toThrow('too often')
  })

  it('stops for both when it ends, when someone is blocked, or with a tree', async () => {
    const id = await start()
    await db.sql(`update accounts set status = 'blocked' where user_id = $1`, [family.users.stranger])
    expect(await rows('stranger', 'list_matches', id)).toEqual([])
    expect(await rows('owner', 'list_comparisons')).toEqual([])
    await db.sql(`update accounts set status = 'approved' where user_id = $1`, [family.users.stranger])
    await call('stranger', 'end_comparison', id)
    expect(await rows('owner', 'list_comparisons')).toEqual([])
  })

  it('needs no link for a tree that is shared in full, but does for a part of one', async () => {
    const [{ id: own }] = await db.as<{ id: string }>(family.users.viewer, `insert into trees (name) values ('Third') returning id`)
    await add(own, 'Ann', { family: 'Hale', year: 1961 })
    const id = await call<string>('viewer', 'compare_with_shared', own, family.tree)
    expect(await matchOf('viewer', id)).toMatchObject({ other_person_id: mine, other_person_name: 'Ann Hale' })
    expect(await matchOf('owner', id)).toMatchObject({ person_id: mine, other_person_id: null })
    await expect(call('viewer', 'compare_with_shared', own, family.otherTree)).rejects.toThrow('shared in full')
    await db.sql(`update tree_members set limits = '{"dates":"none","living":"same","places":true,"stories":true}' where user_id = $1`, [family.users.viewer])
    expect(await matchOf('viewer', id)).toMatchObject({ other_person_id: null, other_person_name: null })
    await db.sql('delete from comparisons')
    await expect(call('viewer', 'compare_with_shared', own, family.tree)).rejects.toThrow('shared in full')
  })
})
