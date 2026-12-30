import { useState } from 'react'
import type { PersonDetails } from '../family/types.ts'
import { DateFields } from './DateFields.tsx'

/** The questions about a person, shared by adding and editing. */
export function PersonFields({ person }: { person?: Partial<PersonDetails> }) {
  const [hasDied, setHasDied] = useState(!!(person?.isDeceased || person?.deathYear || person?.deathMonth))
  return (
    <>
      <div className="field-row">
        <label className="field">
          Given names
          <input name="givenName" maxLength={120} autoComplete="off" defaultValue={person?.givenName} />
        </label>
        <label className="field">
          Family name
          <input name="familyName" maxLength={120} autoComplete="off" defaultValue={person?.familyName} />
        </label>
      </div>
      <DateFields
        legend="Born"
        name="birth"
        value={{ year: person?.birthYear, month: person?.birthMonth, day: person?.birthDay, precision: person?.birthPrecision }}
      />
      <label className="field">
        Place of birth
        <input name="birthPlace" maxLength={200} autoComplete="off" defaultValue={person?.birthPlace} />
      </label>
      <label className="check">
        <input type="checkbox" name="isDeceased" checked={hasDied} onChange={(event) => setHasDied(event.target.checked)} />
        They have died
      </label>
      {hasDied && (
        <>
          <DateFields
            legend="Died"
            name="death"
            value={{ year: person?.deathYear, month: person?.deathMonth, day: person?.deathDay, precision: person?.deathPrecision }}
          />
          <label className="field">
            Place of death
            <input name="deathPlace" maxLength={200} autoComplete="off" defaultValue={person?.deathPlace} />
          </label>
        </>
      )}
    </>
  )
}
