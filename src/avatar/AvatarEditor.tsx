import { type ReactNode, useEffect, useId, useRef, useState } from 'react'
import { fullName } from '../family/people.ts'
import type { Person } from '../family/types.ts'
import { ageFromYears, AGES, type Avatar, canHaveBeard, CLOTHES_COLOURS, DEFAULT_AVATAR, HAIR_COLOURS, HAIR_STYLES, SEXES, SKIN_TONES } from './avatar.ts'
import { AvatarArt } from './AvatarArt.tsx'
import { PersonPortrait } from './PersonPortrait.tsx'
import './avatar.css'

interface ChoicesProps<Id extends string> {
  legend: string
  options: readonly { id: Id; label: string; value?: string }[]
  value: Id
  onChange: (id: Id) => void
  /** Draws an option; otherwise it shows its colour, or its label. */
  draw?: (id: Id) => ReactNode
}

function Choices<Id extends string>({ legend, options, value, onChange, draw }: ChoicesProps<Id>) {
  const name = useId()
  return (
    <fieldset className="choices">
      <legend>{legend}</legend>
      <div>
        {options.map((option) => (
          <label key={option.id} className={draw ? 'choice-drawing' : option.value ? 'choice-colour' : 'choice-text'} title={draw || option.value ? option.label : undefined}>
            <input type="radio" name={name} checked={option.id === value} onChange={() => onChange(option.id)} aria-label={option.label} />
            {draw ? draw(option.id) : option.value ? <span style={{ background: option.value }} /> : <span>{option.label}</span>}
          </label>
        ))}
      </div>
    </fieldset>
  )
}

interface AvatarEditorProps {
  person: Person
  onSave: (avatar: Avatar | undefined) => void
  onClose: () => void
}

export function AvatarEditor({ person, onSave, onClose }: AvatarEditorProps) {
  const [avatar, setAvatar] = useState(person.avatar ?? DEFAULT_AVATAR)
  const dialogRef = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  const age = avatar.age ?? ageFromYears(person)
  const change = (changes: Partial<Avatar>) => setAvatar((current) => ({ ...current, ...changes }))

  useEffect(() => {
    const dialog = dialogRef.current!
    dialog.showModal()
    dialog.querySelector<HTMLInputElement>('input:checked')?.focus()
    return () => dialog.close()
  }, [])

  const ageLabel = AGES.find(({ id }) => id === ageFromYears(person))!.label.toLowerCase()
  return (
    <dialog
      ref={dialogRef}
      className="avatar-editor"
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault()
        onClose()
      }}
    >
      <form
        onSubmit={(event) => {
          event.preventDefault()
          onSave(avatar)
        }}
      >
        <div className="avatar-preview">
          <div className="avatar-print">
            <PersonPortrait person={{ ...person, avatar }} />
          </div>
          <h2 id={titleId}>{fullName(person)}</h2>
        </div>
        <div className="avatar-options">
          <Choices legend="Male or female" options={SEXES} value={avatar.sex} onChange={(sex) => change({ sex })} />
          <Choices
            legend="Age"
            options={[{ id: 'auto', label: `From dates (${ageLabel})` }, ...AGES]}
            value={avatar.age ?? 'auto'}
            onChange={(id) => change({ age: id === 'auto' ? undefined : id })}
          />
          <Choices legend="Skin tone" options={SKIN_TONES} value={avatar.skinTone} onChange={(skinTone) => change({ skinTone })} />
          <Choices
            legend="Hair"
            options={HAIR_STYLES}
            value={avatar.hairStyle}
            onChange={(hairStyle) => change({ hairStyle })}
            draw={(hairStyle) => <AvatarArt avatar={{ ...avatar, hairStyle }} age={age} />}
          />
          <Choices legend="Hair colour" options={HAIR_COLOURS} value={avatar.hairColour} onChange={(hairColour) => change({ hairColour })} />
          <Choices legend="Clothes" options={CLOTHES_COLOURS} value={avatar.clothes} onChange={(clothes) => change({ clothes })} />
          <div className="avatar-extras">
            <label>
              <input type="checkbox" checked={avatar.glasses} onChange={(event) => change({ glasses: event.target.checked })} />
              Glasses
            </label>
            {canHaveBeard(avatar.sex, age) && (
              <label>
                <input type="checkbox" checked={avatar.beard} onChange={(event) => change({ beard: event.target.checked })} />
                Beard
              </label>
            )}
          </div>
        </div>
        <footer>
          {person.avatar && (
            <button type="button" className="link-button" onClick={() => onSave(undefined)}>Use initials instead</button>
          )}
          <button type="button" className="button" onClick={onClose}>Cancel</button>
          <button type="submit" className="button button-primary">Save avatar</button>
        </footer>
      </form>
    </dialog>
  )
}
