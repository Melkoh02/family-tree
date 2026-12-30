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
  { id: 'buzz', label: 'Buzz cut' },
  { id: 'bob', label: 'Bob' },
  { id: 'long', label: 'Long' },
  { id: 'ponytail', label: 'Ponytail' },
  { id: 'braids', label: 'Braids' },
  { id: 'bun', label: 'Bun' },
  { id: 'curly', label: 'Curly' },
  { id: 'afro', label: 'Afro' },
  { id: 'bald', label: 'Balding' },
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
] as const satisfies Colour[]

export type AvatarSex = (typeof SEXES)[number]['id']
export type AvatarAge = (typeof AGES)[number]['id']

export interface Avatar {
  sex: AvatarSex
  /** Left out, the avatar follows the person's birth and death years. */
  age?: AvatarAge
  hairStyle: (typeof HAIR_STYLES)[number]['id']
  hairColour: (typeof HAIR_COLOURS)[number]['id']
  skinTone: (typeof SKIN_TONES)[number]['id']
  clothes: (typeof CLOTHES_COLOURS)[number]['id']
  glasses: boolean
  beard: boolean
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

export const colourOf = <T extends Colour>(colours: readonly T[], id: T['id']) => colours.find((colour) => colour.id === id)!.value
