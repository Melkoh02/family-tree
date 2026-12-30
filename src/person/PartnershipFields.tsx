import { useState } from 'react'
import type { Partnership } from '../family/types.ts'
import { DateFields } from './DateFields.tsx'

export function PartnershipFields({ partnership }: { partnership?: Partnership }) {
  const [ending, setEnding] = useState<string>(partnership?.ending ?? '')
  return (
    <>
      <div className="field-row">
        <label className="field">
          They were
          <select name="type" defaultValue={partnership?.type ?? 'married'}>
            <option value="married">Married</option>
            <option value="partners">Partners, not married</option>
          </select>
        </label>
        <label className="field">
          Did it end?
          <select name="ending" value={ending} onChange={(event) => setEnding(event.target.value)}>
            <option value="">No, or by death</option>
            <option value="divorced">Divorced</option>
            <option value="separated">Separated</option>
          </select>
        </label>
      </div>
      <DateFields
        legend="Together since"
        name="start"
        value={partnership && { year: partnership.startYear, month: partnership.startMonth, day: partnership.startDay, precision: partnership.startPrecision }}
      />
      {ending && (
        <DateFields
          legend="Ended"
          name="end"
          value={partnership && { year: partnership.endYear, month: partnership.endMonth, day: partnership.endDay, precision: partnership.endPrecision }}
        />
      )}
    </>
  )
}
