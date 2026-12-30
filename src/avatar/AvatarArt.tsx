import { type Avatar, type AvatarAge, beardOf, canHaveBeard, CLOTHES_COLOURS, colourOf, HAIR_COLOURS, SKIN_TONES } from './avatar.ts'
import { BEARD_SHAPES, HAIR_SHAPES, HEADSCARF } from './hair.ts'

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

const Shapes = ({ of = [] }: { of?: string[] }) => of.map((d) => <path key={d} d={d} />)

/** Close-ups for choosing one feature. */
const VIEWS = { all: '0 0 100 100', hair: '12 5 76 76', beard: '24 28 52 52' }

interface AvatarArtProps {
  avatar: Avatar
  age: AvatarAge
  isAged?: boolean
  view?: keyof typeof VIEWS
}

/** The avatar drawing, cropped to fill whatever size its class gives it. */
export function AvatarArt({ avatar, age, isAged = false, view = 'all' }: AvatarArtProps) {
  const { sex, hairStyle, glasses } = avatar
  const hair = colourOf(HAIR_COLOURS, avatar.hairColour)
  const skin = colourOf(SKIN_TONES, avatar.skinTone)
  const [bodyWidth, bodyHeight] = BODY_BY_AGE[age]
  const isFemale = sex === 'female'
  const clothes = colourOf(CLOTHES_COLOURS, avatar.clothes)
  // Unknown styles are left out, in case a newer version of the app saved them.
  const hairShapes = HAIR_SHAPES[hairStyle] ?? {}
  const beardStyle = canHaveBeard(sex, age) ? beardOf(avatar) : undefined
  const beard = beardStyle && BEARD_SHAPES[beardStyle]
  const mouth = beard?.surroundsMouth ? '#D08F7C' : isFemale ? '#8f322e' : '#6b3329'

  return (
    <svg className="portrait" viewBox={VIEWS[view]} preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <rect width="100" height="100" fill={isAged ? '#BFAB86' : '#DEDABF'} />
      <g fill={hair} transform={HEAD_BY_AGE[age]}>
        <Shapes of={hairShapes.behind} />
      </g>
      <path
        d="M10 100 C12 76 34 70 50 70 C66 70 88 76 90 100 Z"
        fill={clothes}
        transform={`translate(50 100) scale(${bodyWidth * (isFemale ? 0.92 : 1)} ${bodyHeight}) translate(-50 -100)`}
      />
      <g transform={HEAD_BY_AGE[age]}>
        <path d={age === 'child' ? 'M44 54 L56 54 L57 70 C54 74 46 74 43 70 Z' : 'M42 54 L58 54 L59 72 C55 78 45 78 41 72 Z'} fill={skin} />
        <ellipse cx="50" cy="43" rx="17.5" ry="20" fill={skin} />
        <g fill={hair}>
          <Shapes of={hairShapes.beside} />
          {beard && <g opacity={beard.opacity}><Shapes of={beard.shapes} /></g>}
          <Shapes of={hairShapes.front} />
        </g>
        {hairShapes.partings && <path d={hairShapes.partings} fill="none" stroke={skin} strokeWidth="1" strokeLinecap="round" />}
        {hairStyle === 'headscarf' && <path d={HEADSCARF} fill={clothes} fillRule="evenodd" stroke="#1f1815" strokeOpacity=".28" strokeWidth=".8" />}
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
