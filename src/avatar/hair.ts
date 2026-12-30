import type { Avatar, BeardStyle } from './avatar.ts'

interface HairShapes {
  /** Drawn first, so the body and face cover part of it. */
  behind?: string[]
  /** Hangs over the clothes, beside the face. */
  beside?: string[]
  front?: string[]
  /** Partings, which show the skin. */
  partings?: string
}

const dot = (cx: number, cy: number, r: number) => `M${cx - r} ${cy} a${r} ${r} 0 1 0 ${2 * r} 0 a${r} ${r} 0 1 0 ${-2 * r} 0 Z`
const strand = (x: number, top: number, bottom: number, width: number) =>
  `M${x} ${top} h${width} V${bottom} a${width / 2} ${width / 2} 0 0 1 ${-width} 0 Z`
/** The same shapes on both sides of the face. */
const onBothSides = (shape: (side: (x: number) => number) => string) => [shape((x) => x), shape((x) => 100 - x)]

const HAIRLINE = 'M31 42 C27 15 73 15 69 42 C66 32 58 29 50 29 C42 29 34 32 31 42 Z'
const CROPPED = 'M32.3 40 C31 18 69 18 67.7 40 C65 31.5 58 27 50 27 C42 27 35 31.5 32.3 40 Z'
const SIDE_PARTING = 'M31 45 C25 13 75 11 69.5 44 C68 35 64 30 59 26 C52 33 40 34 34 35 C32.5 38 31.5 41 31 45 Z'
const MIDDLE_PARTING = 'M31 46 C26 14 74 14 69 46 C67 37 60 31 50 25 C40 31 33 37 31 46 Z'
const FRINGE = 'M31 46 C26 13 74 13 69 46 C68.5 41 67.5 38 66 36 C60 37 40 37 34 36 C32.5 38 31.5 41 31 46 Z'

const ROWS = 'M38.6 30 C39 28.2 39.8 26.8 41 25.4 M44.4 28.4 C44.6 26.6 45.1 25 45.9 23.5 M50 28 V23 M55.6 28.4 C55.4 26.6 54.9 25 54.1 23.5 M61.4 30 C61 28.2 60.2 26.8 59 25.4'

const LONG = 'M27 46 C23 12 77 12 73 46 L76 78 L24 78 Z'
const BOB = 'M28 44 C23 12 77 12 72 44 L75 59 C70 65 30 65 25 59 Z'
const CURLS = [dot(33, 34, 12), dot(42, 23, 12), dot(58, 23, 12), dot(67, 34, 12), dot(30, 47, 9), dot(70, 47, 9)]
const BRAID = [[53, 5.5], [61, 5.5], [69, 5], [76, 4]]

/** How each hair style is drawn, around an adult's face in a 100 by 100 square. */
export const HAIR_SHAPES: Record<Avatar['hairStyle'], HairShapes> = {
  short: { front: [HAIRLINE] },
  parted: { front: [SIDE_PARTING] },
  quiff: { front: ['M31.5 43 C28 27 31 18 41 15 C52 8 71 11 69.5 26 C70 32 69.5 38 68.5 43 C67 36 65 32 62 30 C52 31.5 42 31 36 30 C33.5 34 32.5 38 31.5 43 Z'] },
  spiky: { front: ['M31 43 L28.5 30 L33 31 L31.5 20 L39.5 23 L42 13 L49 20 L56 11.5 L59 21 L68 18 L66.5 28 L71.5 30 L69 43 C67 35 64 31 59 30 L54 33 L50 29 L45 33 L41 30 C36 31 33 35 31 43 Z'] },
  shaggy: { front: ['M29.5 51 C21 13 79 13 70.5 51 C70 44 68 40 65.5 36 L60 38 L56 34 L50 38 L45 34 L40 38 L34.5 36 C32 40 30 44 29.5 51 Z'] },
  'curly-top': { front: [HAIRLINE, dot(36, 28, 6), dot(43, 22.5, 7), dot(52, 21, 7.5), dot(60.5, 24, 6.5), dot(65.5, 30.5, 5), dot(33.5, 34, 4)] },
  'flat-top': { front: ['M31.5 43 L30.5 17 C31 13.5 69 13.5 69.5 17 L68.5 43 C67 35 64 31 58 30 L42 30 C36 31 33 35 31.5 43 Z'] },
  buzz: { front: [CROPPED] },
  cornrows: { front: [HAIRLINE], partings: ROWS },
  mohawk: { front: ['M43.5 31 C41 20 43 8 50 7 C57 8 59 20 56.5 31 C53 28.5 47 28.5 43.5 31 Z'] },
  'top-knot': { behind: [dot(50, 15, 7)], front: ['M33.5 33 C35 17.5 65 17.5 66.5 33 C61 27.5 56 26.5 50 26.5 C44 26.5 39 27.5 33.5 33 Z'] },
  receding: { front: ['M31 46 C26 10 74 10 69 46 C69 39 68.5 35 66 31 C63 25.5 59.5 24.5 57.5 26.5 C55.5 31 44.5 31 42.5 26.5 C40.5 24.5 37 25.5 34 31 C31.5 35 31 39 31 46 Z'] },
  bald: { front: ['M31 46 C30 38 32 34 35 32 L35 46 Z', 'M69 46 C70 38 68 34 65 32 L65 46 Z'] },
  shaved: {},
  pixie: { front: ['M31 51 C24 12 76 10 69 51 C69 43 67 37 63 31 C56 37 44 38 36 37 C33.5 41 32.5 46 31 51 Z'] },
  bob: { behind: [BOB], front: [HAIRLINE] },
  'bob-fringe': { behind: [BOB], front: [FRINGE] },
  long: { behind: [LONG], front: [HAIRLINE] },
  'long-parted': { behind: [LONG], front: [SIDE_PARTING] },
  'long-fringe': { behind: [LONG], front: [FRINGE] },
  wavy: { behind: ['M27 44 C22 11 78 11 73 44 C79 50 72 55 77 61 C82 68 75 73 79 81 L21 81 C25 73 18 68 23 61 C28 55 21 50 27 44 Z'], front: [MIDDLE_PARTING] },
  curly: { behind: CURLS },
  'curly-long': { behind: [...CURLS, dot(27, 58, 9), dot(73, 58, 9), dot(26, 69, 9), dot(74, 69, 9)], front: [HAIRLINE] },
  afro: { behind: ['M21 34 a29 26 0 1 0 58 0 a29 26 0 1 0 -58 0 Z'], front: [HAIRLINE] },
  locs: { behind: ['M26.5 48 C23 12 77 12 73.5 48 Z'], beside: [26.5, 31, 65, 69.5].map((x, i) => strand(x, 44, i % 3 ? 74 : 68, 4)), front: [HAIRLINE], partings: ROWS },
  braids: { beside: BRAID.flatMap(([cy, r]) => [dot(30, cy, r), dot(70, cy, r)]), front: [HAIRLINE] },
  'side-braid': { beside: [dot(68, 54, 5), dot(70, 62, 5.5), dot(70, 70.5, 5.5), dot(69, 78.5, 5), dot(68, 85.5, 3.5)], front: [SIDE_PARTING] },
  ponytail: { behind: ['M62 20 C84 14 90 40 80 68 C74 62 73 46 66 36 Z'], front: [HAIRLINE] },
  pigtails: { behind: onBothSides((x) => `M${x(35)} 26 C${x(17)} 20 ${x(10)} 42 ${x(17)} 64 C${x(25)} 60 ${x(28)} 48 ${x(35)} 38 Z`), front: [MIDDLE_PARTING] },
  bun: { behind: [dot(50, 16, 10)], front: [HAIRLINE] },
  'two-buns': { behind: [dot(32, 20, 9), dot(68, 20, 9)], front: [MIDDLE_PARTING] },
  // Drawn in the colour of the clothes instead.
  headscarf: {},
}

export const HEADSCARF =
  'M50 14 C25 14 25 40 27 56 C28 70 36 81 50 85 C64 81 72 70 73 56 C75 40 75 14 50 14 Z M50 27 C59 27 65 34 65 44 C65 54 58 61.5 50 61.5 C42 61.5 35 54 35 44 C35 34 41 27 50 27 Z'

const FULL_BEARD = 'M33 46 C34 68 66 68 67 46 C62 53 56 52 50 52 C44 52 38 53 33 46 Z'

interface BeardShapes {
  shapes: string[]
  /** A dark beard around the mouth would hide a dark mouth. */
  surroundsMouth?: boolean
  opacity?: number
}

export const BEARD_SHAPES: Record<BeardStyle, BeardShapes> = {
  stubble: { shapes: [FULL_BEARD], opacity: 0.32 },
  moustache: { shapes: ['M50 49.3 C46 47.3 41 49.3 39.5 53 C43.5 53.2 47 52.8 50 51.6 C53 52.8 56.5 53.2 60.5 53 C59 49.3 54 47.3 50 49.3 Z'] },
  handlebar: { shapes: ['M50 49.3 C46 47.3 42 50.5 39 51 C37 51 36.5 49 37.5 47 C33.5 49 34.5 54.2 39.5 54 C44 53.8 47 53 50 51.6 C53 53 56 53.8 60.5 54 C65.5 54.2 66.5 49 62.5 47 C63.5 49 63 51 61 51 C58 50.5 54 47.3 50 49.3 Z'] },
  goatee: { shapes: ['M44 58.5 C46 57.3 54 57.3 56 58.5 C57 64 54 68.5 50 68.5 C46 68.5 43 64 44 58.5 Z'] },
  circle: { shapes: ['M41 52 C42 48.3 46 48.3 50 49.8 C54 48.3 58 48.3 59 52 C60.5 61 57 67 50 67 C43 67 39.5 61 41 52 Z'], surroundsMouth: true },
  chinstrap: { shapes: ['M32.6 43 C32.5 70 67.5 70 67.4 43 L64.8 45 C63 63.5 37 63.5 35.2 45 Z'] },
  sideburns: { shapes: onBothSides((x) => `M${x(32.6)} 41 C${x(32.3)} 52 ${x(36)} 59 ${x(42)} 61.5 C${x(43.5)} 57 ${x(41)} 53 ${x(36.8)} 50 L${x(35.2)} 41 Z`) },
  full: { shapes: [FULL_BEARD], surroundsMouth: true },
  long: { shapes: ['M33 46 C31 62 40 83 50 85 C60 83 69 62 67 46 C62 53 56 52 50 52 C44 52 38 53 33 46 Z'], surroundsMouth: true },
}
