import { type Avatar, type AvatarAge, canHaveBeard, CLOTHES_COLOURS, colourOf, HAIR_COLOURS, SKIN_TONES } from './avatar.ts'

type HairStyle = Avatar['hairStyle']

const CURLS = [[33, 34, 12], [42, 23, 12], [58, 23, 12], [67, 34, 12], [30, 47, 9], [70, 47, 9]]
const BRAID = [[53, 5.5], [61, 5.5], [69, 5], [76, 4]]

const HAIRLINE = 'M31 42 C27 15 73 15 69 42 C66 32 58 29 50 29 C42 29 34 32 31 42 Z'
const HAIR_IN_FRONT: Partial<Record<HairStyle, string>> = {
  parted: 'M31 45 C25 13 75 11 69.5 44 C68 35 64 30 59 26 C52 33 40 34 34 35 C32.5 38 31.5 41 31 45 Z',
  buzz: 'M32.3 40 C31 18 69 18 67.7 40 C65 31.5 58 27 50 27 C42 27 35 31.5 32.3 40 Z',
  bald: 'M31 46 C30 38 32 34 35 32 L35 46 Z M69 46 C70 38 68 34 65 32 L65 46 Z',
}

/** The head is drawn for an adult; children get a larger head on a smaller body. */
const HEAD_BY_AGE: Record<AvatarAge, string | undefined> = {
  child: 'translate(50 52) scale(1.04 .98) translate(-50 -43)',
  teen: 'translate(0 3)',
  adult: undefined,
  old: undefined,
}
const BODY_BY_AGE: Record<AvatarAge, [width: number, height: number]> = {
  child: [0.7, 0.74],
  teen: [0.88, 0.92],
  adult: [1, 1],
  old: [0.98, 0.97],
}

function HairBehind({ style }: { style: HairStyle }) {
  switch (style) {
    case 'long':
      return <path d="M27 46 C23 12 77 12 73 46 L76 78 L24 78 Z" />
    case 'bob':
      return <path d="M28 44 C23 12 77 12 72 44 L75 59 C70 65 30 65 25 59 Z" />
    case 'ponytail':
      return <path d="M62 20 C84 14 90 40 80 68 C74 62 73 46 66 36 Z" />
    case 'bun':
      return <circle cx="50" cy="16" r="10" />
    case 'curly':
      return CURLS.map(([cx, cy, r]) => <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r={r} />)
    case 'afro':
      return <ellipse cx="50" cy="34" rx="29" ry="26" />
    default:
      return null
  }
}

/** The avatar drawing, cropped to fill whatever size its class gives it. */
export function AvatarArt({ avatar, age, isAged = false }: { avatar: Avatar; age: AvatarAge; isAged?: boolean }) {
  const { sex, hairStyle, glasses, beard } = avatar
  const hair = colourOf(HAIR_COLOURS, avatar.hairColour)
  const skin = colourOf(SKIN_TONES, avatar.skinTone)
  const [bodyWidth, bodyHeight] = BODY_BY_AGE[age]
  const isFemale = sex === 'female'
  const hasBeard = beard && canHaveBeard(sex, age)
  // A dark beard would hide a dark mouth.
  const mouth = hasBeard ? '#D08F7C' : isFemale ? '#8f322e' : '#6b3329'

  return (
    <svg className="portrait" viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <rect width="100" height="100" fill={isAged ? '#BFAB86' : '#DEDABF'} />
      <g fill={hair} transform={HEAD_BY_AGE[age]}>
        <HairBehind style={hairStyle} />
      </g>
      <path
        d="M10 100 C12 76 34 70 50 70 C66 70 88 76 90 100 Z"
        fill={colourOf(CLOTHES_COLOURS, avatar.clothes)}
        transform={`translate(50 100) scale(${bodyWidth * (isFemale ? 0.92 : 1)} ${bodyHeight}) translate(-50 -100)`}
      />
      <g transform={HEAD_BY_AGE[age]}>
        <path d={age === 'child' ? 'M44 54 L56 54 L57 70 C54 74 46 74 43 70 Z' : 'M42 54 L58 54 L59 72 C55 78 45 78 41 72 Z'} fill={skin} />
        <ellipse cx="50" cy="43" rx="17.5" ry="20" fill={skin} />
        {hairStyle === 'braids' && (
          <g fill={hair}>
            {BRAID.flatMap(([cy, r]) => [30, 70].map((cx) => <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r={r} />))}
          </g>
        )}
        {hasBeard && <path d="M33 46 C34 68 66 68 67 46 C62 53 56 52 50 52 C44 52 38 53 33 46 Z" fill={hair} />}
        {hairStyle !== 'curly' && <path d={HAIR_IN_FRONT[hairStyle] ?? HAIRLINE} fill={hair} />}
        {age === 'old' && (
          <path d="M39.5 48.5 q3 1.8 6 .4 M60.5 48.5 q-3 1.8 -6 .4 M42.5 51 q-2 2.5 -1.2 5 M57.5 51 q2 2.5 1.2 5" fill="none" stroke="#3a2418" strokeOpacity=".4" strokeWidth=".9" strokeLinecap="round" />
        )}
        <path d="M43.5 43 h.01 M56.5 43 h.01" stroke="#1f1815" strokeWidth={age === 'child' ? 4.2 : 3.4} strokeLinecap="round" />
        {isFemale && <path d="M40.6 42.4 Q43.5 38.4 46.4 41.6 M59.4 42.4 Q56.5 38.4 53.6 41.6" fill="none" stroke="#1f1815" strokeWidth="1.1" strokeLinecap="round" />}
        <path d="M45 53 Q50 57 55 53" fill="none" stroke={mouth} strokeWidth={isFemale ? 2 : 1.6} strokeLinecap="round" />
        {glasses && <path d="M37.5 43 a5.5 5.5 0 1 0 11 0 a5.5 5.5 0 1 0 -11 0 M51.5 43 a5.5 5.5 0 1 0 11 0 a5.5 5.5 0 1 0 -11 0 M48.5 43 h3" fill="none" stroke="#3a3634" strokeWidth="1.5" />}
      </g>
    </svg>
  )
}
