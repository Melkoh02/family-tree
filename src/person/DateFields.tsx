import { MONTHS, type PartialDate, PRECISIONS } from '../family/dates.ts'

interface DateFieldsProps {
  legend: string
  /** Starts the name of each control, such as "birth". */
  name: string
  value?: PartialDate
}

export function DateFields({ legend, name, value = {} }: DateFieldsProps) {
  return (
    <fieldset className="field-group">
      <legend>{legend}</legend>
      <div className="date-parts">
        <label className="field">
          How sure
          <select name={`${name}Precision`} defaultValue={value.precision ?? 'exact'}>
            {PRECISIONS.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
          </select>
        </label>
        <label className="field">
          Day
          <input name={`${name}Day`} inputMode="numeric" maxLength={2} autoComplete="off" defaultValue={value.day} />
        </label>
        <label className="field">
          Month
          <select name={`${name}Month`} defaultValue={value.month ?? ''}>
            <option value="">–</option>
            {MONTHS.map((month, i) => <option key={month} value={i + 1}>{month}</option>)}
          </select>
        </label>
        <label className="field">
          Year
          <input name={`${name}Year`} inputMode="numeric" maxLength={4} autoComplete="off" defaultValue={value.year} />
        </label>
      </div>
    </fieldset>
  )
}
