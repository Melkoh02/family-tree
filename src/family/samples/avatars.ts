import { type Avatar, type AvatarSex, BEARD_STYLES, CLOTHES_COLOURS, SKIN_TONES } from '../../avatar/avatar.ts'
import type { Random } from './random.ts'

const HAIR_STYLES: Record<AvatarSex, Avatar['hairStyle'][]> = {
  female: ['long', 'bun', 'curly', 'bob', 'ponytail', 'braids', 'afro', 'parted', 'short', 'wavy', 'long-fringe', 'bob-fringe', 'pixie', 'curly-long', 'side-braid', 'locs'],
  male: ['short', 'parted', 'buzz', 'curly', 'afro', 'short', 'parted', 'bald', 'quiff', 'curly-top', 'shaggy', 'receding', 'flat-top', 'locs'],
}

/** An avatar for someone in a sample family. */
export function randomAvatar(random: Random, sex: AvatarSex, isOld: boolean): Avatar {
  return {
    sex,
    hairStyle: random.pick(HAIR_STYLES[sex]),
    hairColour: random.pick<Avatar['hairColour']>(isOld ? ['grey', 'white'] : ['black', 'black', 'dark-brown', 'brown', 'light-brown', 'blonde', 'red']),
    skinTone: random.pick(SKIN_TONES).id,
    clothes: random.pick(CLOTHES_COLOURS).id,
    beard: sex === 'male' && random.chance(0.35) && random.pick(BEARD_STYLES).id,
    glasses: random.chance(0.25),
  }
}
