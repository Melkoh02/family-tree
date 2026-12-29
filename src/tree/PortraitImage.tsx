import type { Person } from '../family/types.ts'

const CURLS = [[33, 34, 12], [42, 23, 12], [58, 23, 12], [67, 34, 12], [30, 47, 9], [70, 47, 9]]
const HAIRLINE = 'M31 42 C27 15 73 15 69 42 C66 32 58 29 50 29 C42 29 34 32 31 42 Z'
const BALD_SIDES = 'M31 46 C30 38 32 34 35 32 L35 46 Z M69 46 C70 38 68 34 65 32 L65 46 Z'

/** A stand-in portrait, or initials in photo corners for someone without a photo. */
export function PortraitImage({ person }: { person: Person }) {
  const { portrait, givenName, familyName, birthYear } = person
  if (!portrait)
    return (
      <span className="portrait portrait-empty" aria-hidden="true">
        {givenName.charAt(0)}
        {familyName.charAt(0)}
      </span>
    )

  const { skin, hair, hairStyle, shirt, beard, glasses } = portrait
  return (
    <svg className="portrait" data-old={(birthYear ?? 2000) < 1945 || undefined} viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <rect width="100" height="100" fill={(birthYear ?? 2000) < 1945 ? '#BFAB86' : '#DEDABF'} />
      {hairStyle === 'long' && <path d="M27 46 C23 12 77 12 73 46 L76 78 L24 78 Z" fill={hair} />}
      {hairStyle === 'bun' && <circle cx="50" cy="16" r="10" fill={hair} />}
      {hairStyle === 'curly' && CURLS.map(([cx, cy, r]) => <circle key={`${cx}-${cy}`} cx={cx} cy={cy} r={r} fill={hair} />)}
      <path d="M10 100 C12 76 34 70 50 70 C66 70 88 76 90 100 Z" fill={shirt} />
      <path d="M42 54 L58 54 L59 72 C55 78 45 78 41 72 Z" fill={skin} />
      <ellipse cx="50" cy="43" rx="17.5" ry="20" fill={skin} />
      {beard && <path d="M33 46 C34 68 66 68 67 46 C62 53 56 52 50 52 C44 52 38 53 33 46 Z" fill={hair} />}
      {hairStyle !== 'curly' && <path d={hairStyle === 'bald' ? BALD_SIDES : HAIRLINE} fill={hair} />}
      <path d="M43.5 43 h.01 M56.5 43 h.01" stroke="#2a2220" strokeWidth="3.4" strokeLinecap="round" />
      <path d="M45 53 Q50 57 55 53" fill="none" stroke="#7a3d32" strokeWidth="1.6" strokeLinecap="round" />
      {glasses && <path d="M37.5 43 a5.5 5.5 0 1 0 11 0 a5.5 5.5 0 1 0 -11 0 M51.5 43 a5.5 5.5 0 1 0 11 0 a5.5 5.5 0 1 0 -11 0 M48.5 43 h3" fill="none" stroke="#3a3634" strokeWidth="1.5" />}
    </svg>
  )
}
