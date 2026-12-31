import { AGES, type Avatar, BEARD_STYLES, CLOTHES_COLOURS, HAIR_COLOURS, HAIR_STYLES, isCustomColour, SEXES, SKIN_TONES } from '../avatar/avatar.ts'
import { dateProblem, type PartialDate, PRECISIONS } from '../family/dates.ts'
import { type Family, PARENT_KINDS, type ParentLink, type Partnership, type Person, type Story } from '../family/types.ts'
import { safeFileName, saveFile } from '../ui/saveFile.ts'
import { TreeProblem } from './store.ts'

const FORMAT = 'kin-tree'
/** Files from before there were stories say 1. */
const VERSION = 2
/** Far more than any tree the app can draw. */
const MAX_PEOPLE = 20_000

/** A tree as the text of a file that `readTree` can read back. */
export function writeTree(family: Family, now = new Date()): string {
  const people = family.people.map((person) => ({ ...person, updatedAt: undefined }))
  const known = new Set(people.map(({ id }) => id))
  const stories = family.stories?.map((story) => ({ ...story, personIds: story.personIds.filter((id) => known.has(id)), updatedAt: undefined }))
  return JSON.stringify({ format: FORMAT, version: VERSION, savedAt: now.toISOString(), ...family, people, stories }, null, 2)
}

export const treeFileName = (name: string, now = new Date()) => `${safeFileName(name)} ${now.toISOString().slice(0, 10)}.json`

type Fields = Record<string, unknown>

class Damaged extends Error {}

function check(isRight: boolean): asserts isRight {
  if (!isRight) throw new Damaged()
}

const isFields = (value: unknown): value is Fields => typeof value === 'object' && value !== null && !Array.isArray(value)

function listOf(value: unknown): Fields[] {
  check(Array.isArray(value) && value.every(isFields))
  return value as Fields[]
}

function text(value: unknown, max: number): string {
  check(value === undefined || (typeof value === 'string' && value.length <= max))
  return (value as string | undefined) ?? ''
}

function oneOf<T extends string>(options: readonly { id: T }[], value: unknown): T {
  check(options.some(({ id }) => id === value))
  return value as T
}

const colour = <T extends string>(colours: readonly { id: T }[], value: unknown) => (isCustomColour(value) ? value : oneOf(colours, value))

function flag(value: unknown): boolean {
  check(value === undefined || typeof value === 'boolean')
  return value === true
}

function readDate(fields: Fields, name: string): PartialDate {
  const part = (key: string) => {
    const value = fields[`${name}${key}`]
    check(value === undefined || Number.isInteger(value))
    return value as number | undefined
  }
  const precision = fields[`${name}Precision`]
  const date: PartialDate = { year: part('Year'), month: part('Month'), day: part('Day'), precision: precision === undefined ? 'exact' : oneOf(PRECISIONS, precision) }
  check(!dateProblem(date) && (date.month === undefined || (date.month >= 1 && date.month <= 12)))
  return date
}

function readAvatar(value: unknown): Avatar | undefined {
  if (value === undefined) return undefined
  check(isFields(value))
  return {
    sex: oneOf(SEXES, value.sex),
    ...(value.age !== undefined && { age: oneOf(AGES, value.age) }),
    hairStyle: oneOf(HAIR_STYLES, value.hairStyle),
    hairColour: colour(HAIR_COLOURS, value.hairColour),
    skinTone: colour(SKIN_TONES, value.skinTone),
    clothes: colour(CLOTHES_COLOURS, value.clothes),
    glasses: flag(value.glasses),
    beard: typeof value.beard === 'string' ? oneOf(BEARD_STYLES, value.beard) : flag(value.beard),
  }
}

function readPerson(fields: Fields): Person {
  check(typeof fields.id === 'string' && fields.id !== '')
  const [birth, death] = [readDate(fields, 'birth'), readDate(fields, 'death')]
  return {
    id: fields.id,
    givenName: text(fields.givenName, 120),
    familyName: text(fields.familyName, 120),
    birthYear: birth.year,
    birthMonth: birth.month,
    birthDay: birth.day,
    birthPrecision: birth.precision,
    birthPlace: text(fields.birthPlace, 200),
    deathYear: death.year,
    deathMonth: death.month,
    deathDay: death.day,
    deathPrecision: death.precision,
    deathPlace: text(fields.deathPlace, 200),
    isDeceased: flag(fields.isDeceased),
    avatar: readAvatar(fields.avatar),
  }
}

function readPartnership(fields: Fields, known: Set<unknown>): Partnership {
  const partners = fields.partnerIds
  check(Array.isArray(partners) && partners.length === 2 && partners[0] !== partners[1] && partners.every((id) => known.has(id)))
  const [start, end] = [readDate(fields, 'start'), readDate(fields, 'end')]
  return {
    id: '',
    partnerIds: partners as [string, string],
    type: oneOf([{ id: 'married' }, { id: 'partners' }], fields.type),
    startYear: start.year,
    startMonth: start.month,
    startDay: start.day,
    startPrecision: start.precision,
    endYear: end.year,
    endMonth: end.month,
    endDay: end.day,
    endPrecision: end.precision,
    ending: fields.ending === undefined ? undefined : oneOf<'divorced' | 'separated'>([{ id: 'divorced' }, { id: 'separated' }], fields.ending),
  }
}

function readParentLink(fields: Fields, known: Set<unknown>): ParentLink {
  const { childId, parentId } = fields
  check(known.has(childId) && known.has(parentId) && childId !== parentId)
  return { childId: childId as string, parentId: parentId as string, kind: oneOf(PARENT_KINDS, fields.kind), startYear: readDate(fields, 'start').year }
}

function readStory(fields: Fields, known: Set<unknown>): Story {
  const { personIds } = fields
  check(Array.isArray(personIds) && personIds.length >= 1 && personIds.length <= 100 && new Set(personIds).size === personIds.length && personIds.every((id) => known.has(id)))
  const title = text(fields.title, 120)
  check(title.trim() !== '')
  // A story's own date has no name in front of its parts.
  const date = readDate({ eventYear: fields.year, eventMonth: fields.month, eventDay: fields.day, eventPrecision: fields.precision }, 'event')
  return { id: '', personIds: personIds as string[], title, body: text(fields.body, 5000), place: text(fields.place, 200), ...date }
}

/** Reads a downloaded tree. Checks everything, because a file can hold anything. */
export function readTree(content: string): Family {
  try {
    const file: unknown = JSON.parse(content)
    check(isFields(file) && file.format === FORMAT)
    if (file.version !== VERSION && file.version !== 1) throw new TreeProblem('That file comes from a newer version of Kin. Reload the page and try again.')
    const people = listOf(file.people).map(readPerson)
    if (people.length > MAX_PEOPLE) throw new TreeProblem('That tree is too large.')
    const known = new Set<unknown>(people.map(({ id }) => id))
    check(known.size === people.length)
    return {
      name: text(file.name, 120).trim() || 'Family tree',
      people,
      partnerships: listOf(file.partnerships).map((fields) => readPartnership(fields, known)),
      parentLinks: listOf(file.parentLinks).map((fields) => readParentLink(fields, known)),
      stories: listOf(file.stories ?? []).map((fields) => readStory(fields, known)),
    }
  } catch (error) {
    if (error instanceof Damaged || error instanceof SyntaxError) throw new TreeProblem('That isn’t a tree downloaded from Kin, or the file is damaged.')
    throw error
  }
}

/** Has the browser save a tree as a file. */
export const downloadTree = (family: Family) => saveFile(treeFileName(family.name), writeTree(family), 'application/json')
