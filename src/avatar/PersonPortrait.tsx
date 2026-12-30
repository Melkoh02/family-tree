import type { Person } from '../family/types.ts'
import { ageFromYears } from './avatar.ts'
import { AvatarArt } from './AvatarArt.tsx'

/** Backgrounds turn sepia for people born before this. */
const AGED_BEFORE = 1945

/** Someone's avatar, or their initials in photo corners until one is chosen. */
export function PersonPortrait({ person }: { person: Person }) {
  const { avatar, givenName, familyName, birthYear } = person
  if (avatar) return <AvatarArt avatar={avatar} age={avatar.age ?? ageFromYears(person)} isAged={birthYear !== undefined && birthYear < AGED_BEFORE} />
  return (
    <span className="portrait portrait-empty" aria-hidden="true">
      {givenName.charAt(0) + familyName.charAt(0) || '?'}
    </span>
  )
}
