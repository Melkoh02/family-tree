import type { Portrait } from '../types.ts'
import type { Random } from './random.ts'

const SKINS = ['#EBC4A4', '#F0CAAE', '#E6B590', '#D9A47C', '#A9714F', '#8A5A3E', '#7A4E36']
const HAIRS = ['#2B2320', '#4A423D', '#6B4A30', '#A67C4A', '#C49A5E', '#8B3F2B']
const GREYS = ['#B9B4AC', '#D5D1CA', '#C9C5BE']
const SHIRTS = ['#51606E', '#7C6A8A', '#3F5B4C', '#A5563C', '#36576B', '#2F5D62', '#B5793A', '#8B3F4F', '#C99A2E']
const STYLES: Portrait['hairStyle'][] = ['short', 'long', 'bun', 'curly', 'short', 'bald']

/** Stand-in for a photo in the sample families. */
export function randomPortrait(random: Random, birthYear: number): Portrait {
  const hairStyle = random.pick(STYLES)
  return {
    skin: random.pick(SKINS),
    hair: random.pick(birthYear < 1950 ? GREYS : HAIRS),
    hairStyle,
    shirt: random.pick(SHIRTS),
    beard: (hairStyle === 'short' || hairStyle === 'bald') && random.chance(0.3),
    glasses: random.chance(0.25),
  }
}
