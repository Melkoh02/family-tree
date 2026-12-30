import type { Person } from '../family/types.ts'

interface Colour {
  id: string
  label: string
  value: string
}

/** The choices for an avatar. People store the ids, so the drawing and its colours can change later. */
export const SEXES = [
  { id: 'female', label: 'Female' },
  { id: 'male', label: 'Male' },
] as const

export const AGES = [
  { id: 'child', label: 'Child' },
  { id: 'teen', label: 'Teen' },
  { id: 'adult', label: 'Adult' },
  { id: 'old', label: 'Old' },
] as const

export const HAIR_STYLES = [
  { id: 'short', label: 'Short' },
  { id: 'parted', label: 'Side parting' },
  { id: 'quiff', label: 'Quiff' },
  { id: 'spiky', label: 'Spiky' },
  { id: 'shaggy', label: 'Shaggy' },
  { id: 'curly-top', label: 'Short curls' },
  { id: 'flat-top', label: 'Flat top' },
  { id: 'buzz', label: 'Buzz cut' },
  { id: 'cornrows', label: 'Cornrows' },
  { id: 'mohawk', label: 'Mohawk' },
  { id: 'top-knot', label: 'Top knot' },
  { id: 'receding', label: 'Receding' },
  { id: 'bald', label: 'Balding' },
  { id: 'shaved', label: 'No hair' },
  { id: 'pixie', label: 'Pixie' },
  { id: 'bob', label: 'Bob' },
  { id: 'bob-fringe', label: 'Bob with a fringe' },
  { id: 'long', label: 'Long' },
  { id: 'long-parted', label: 'Long with a side parting' },
  { id: 'long-fringe', label: 'Long with a fringe' },
  { id: 'wavy', label: 'Wavy' },
  { id: 'curly', label: 'Curly' },
  { id: 'curly-long', label: 'Long curls' },
  { id: 'afro', label: 'Afro' },
  { id: 'locs', label: 'Locs' },
  { id: 'braids', label: 'Braids' },
  { id: 'side-braid', label: 'Side braid' },
  { id: 'ponytail', label: 'Ponytail' },
  { id: 'pigtails', label: 'Pigtails' },
  { id: 'bun', label: 'Bun' },
  { id: 'two-buns', label: 'Two buns' },
  { id: 'headscarf', label: 'Headscarf' },
] as const

export const BEARD_STYLES = [
  { id: 'stubble', label: 'Stubble' },
  { id: 'moustache', label: 'Moustache' },
  { id: 'handlebar', label: 'Handlebar moustache' },
  { id: 'goatee', label: 'Goatee' },
  { id: 'circle', label: 'Circle beard' },
  { id: 'chinstrap', label: 'Chinstrap' },
  { id: 'sideburns', label: 'Sideburns' },
  { id: 'full', label: 'Full beard' },
  { id: 'long', label: 'Long beard' },
] as const

export const HAIR_COLOURS = [
  { id: 'black', label: 'Black', value: '#2B2320' },
  { id: 'dark-brown', label: 'Dark brown', value: '#4B3022' },
  { id: 'brown', label: 'Brown', value: '#6B4A30' },
  { id: 'light-brown', label: 'Light brown', value: '#A67C4A' },
  { id: 'blonde', label: 'Blonde', value: '#D0A661' },
  { id: 'red', label: 'Red', value: '#A3482C' },
  { id: 'grey', label: 'Grey', value: '#A29C93' },
  { id: 'white', label: 'White', value: '#DAD6CF' },
] as const satisfies Colour[]

export const SKIN_TONES = [
  { id: 'tone-1', label: 'Lightest', value: '#F4D7C0' },
  { id: 'tone-2', label: 'Very light', value: '#EBC1A0' },
  { id: 'tone-3', label: 'Light', value: '#DDAA84' },
  { id: 'tone-4', label: 'Medium light', value: '#C58F68' },
  { id: 'tone-5', label: 'Medium', value: '#A9714F' },
  { id: 'tone-6', label: 'Medium dark', value: '#8A5A3E' },
  { id: 'tone-7', label: 'Dark', value: '#744932' },
  { id: 'tone-8', label: 'Darkest', value: '#5C3A2B' },
] as const satisfies Colour[]

export const CLOTHES_COLOURS = [
  { id: 'teal', label: 'Teal', value: '#2F5D62' },
  { id: 'blue', label: 'Blue', value: '#36576B' },
  { id: 'slate', label: 'Slate', value: '#51606E' },
  { id: 'green', label: 'Green', value: '#4B7A5A' },
  { id: 'yellow', label: 'Yellow', value: '#C99A2E' },
  { id: 'orange', label: 'Orange', value: '#B5793A' },
  { id: 'rust', label: 'Rust', value: '#A5563C' },
  { id: 'wine', label: 'Wine', value: '#8B3F4F' },
  { id: 'purple', label: 'Purple', value: '#7C6A8A' },
  { id: 'red', label: 'Red', value: '#B23A36' },
  { id: 'pink', label: 'Pink', value: '#D18C96' },
  { id: 'coral', label: 'Coral', value: '#D9694F' },
  { id: 'mint', label: 'Mint', value: '#8DB39A' },
  { id: 'sky', label: 'Sky blue', value: '#86A9BF' },
  { id: 'navy', label: 'Navy', value: '#26344F' },
  { id: 'brown', label: 'Brown', value: '#6A4B3A' },
  { id: 'cream', label: 'Cream', value: '#F3EBDA' },
  { id: 'grey', label: 'Grey', value: '#9A9890' },
  { id: 'black', label: 'Black', value: '#2A2928' },
] as const satisfies Colour[]

export type AvatarSex = (typeof SEXES)[number]['id']
export type BeardStyle = (typeof BEARD_STYLES)[number]['id']
/** Any colour, such as "#2f5d62". */
export type CustomColour = `#${string}`
export type AvatarAge = (typeof AGES)[number]['id']

export interface Avatar {
  sex: AvatarSex
  /** Left out, the avatar follows the person's birth and death years. */
  age?: AvatarAge
  hairStyle: (typeof HAIR_STYLES)[number]['id']
  hairColour: (typeof HAIR_COLOURS)[number]['id']
  skinTone: (typeof SKIN_TONES)[number]['id']
  clothes: (typeof CLOTHES_COLOURS)[number]['id'] | CustomColour
  glasses: boolean
  /** Avatars from before there were styles have true, for a full beard. */
  beard: BeardStyle | boolean
}

export const DEFAULT_AVATAR: Avatar = {
  sex: 'female',
  hairStyle: 'short',
  hairColour: 'brown',
  skinTone: 'tone-3',
  clothes: 'teal',
  glasses: false,
  beard: false,
}

/** How old someone is now, or was when they died. Without a birth year they count as an adult. */
export function ageFromYears({ birthYear, deathYear }: Pick<Person, 'birthYear' | 'deathYear'>, thisYear = new Date().getFullYear()): AvatarAge {
  if (birthYear === undefined) return 'adult'
  const years = (deathYear ?? thisYear) - birthYear
  return years < 13 ? 'child' : years < 18 ? 'teen' : years < 65 ? 'adult' : 'old'
}

export const canHaveBeard = (sex: AvatarSex, age: AvatarAge) => sex === 'male' && (age === 'adult' || age === 'old')

export const beardOf = ({ beard }: Pick<Avatar, 'beard'>): BeardStyle | undefined => (beard === true ? 'full' : beard || undefined)

/** Falls back to the first colour, so that one unknown colour never keeps a whole tree from opening. */
export const colourOf = (colours: readonly Colour[], id: string) => (colours.find((colour) => colour.id === id) ?? colours[0]).value

export const isCustomColour = (value: unknown): value is CustomColour => typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value)

export const clothesColour = ({ clothes }: Pick<Avatar, 'clothes'>) => (isCustomColour(clothes) ? clothes : colourOf(CLOTHES_COLOURS, clothes))
