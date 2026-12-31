import { type CSSProperties, type ReactNode, useId, useState } from 'react'
import { fullName } from '../family/people.ts'
import type { Person } from '../family/types.ts'
import { treeMessage } from '../trees/store.ts'
import { Dialog } from '../ui/Dialog.tsx'
import { type Step, stepLabel } from '../ui/step.ts'
import { useSave } from '../ui/useSave.ts'
import {
  ageFromYears, AGES, type Avatar, BEARD_STYLES, beardOf, canHaveBeard, CLOTHES_COLOURS, colourOf, type CustomColour, DEFAULT_AVATAR, HAIR_COLOURS, HAIR_STYLES,
  isCustomColour, SEXES, SKIN_TONES,
} from './avatar.ts'
import { AvatarArt } from './AvatarArt.tsx'
import { PersonPortrait } from './PersonPortrait.tsx'
import './avatar.css'

interface ChoicesProps<Id extends string> {
  legend: string
  options: readonly { id: Id; label: string; value?: string }[]
  /** Something else than an option when none of them is chosen. */
  value: string
  onChange: (id: Id) => void
  /** Draws an option; otherwise it shows its colour, or its label. */
  draw?: (id: Id) => ReactNode
  /** More ways to choose, after the options. */
  children?: ReactNode
}

function Choices<Id extends string>({ legend, options, value, onChange, draw, children }: ChoicesProps<Id>) {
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
        {children}
      </div>
    </fieldset>
  )
}

interface ColourChoicesProps<Id extends string> {
  legend: string
  colours: readonly { id: Id; label: string; value: string }[]
  value: Id | CustomColour
  onChange: (colour: Id | CustomColour) => void
}

/** Ready colours, and last the browser's own colour picker for any other. */
function ColourChoices<Id extends string>({ legend, colours, value, onChange }: ColourChoicesProps<Id>) {
  const isCustom = isCustomColour(value)
  /** Stays on offer after choosing one of the ready colours. */
  const [custom, setCustom] = useState(isCustom ? value : undefined)
  const start = custom ?? (colourOf(colours, value).toLowerCase() as CustomColour)
  const choose = (colour: CustomColour) => {
    setCustom(colour)
    onChange(colour)
  }
  return (
    <Choices legend={legend} options={colours} value={value} onChange={onChange}>
      <label className={`choice-colour choice-any${isCustom ? ' is-chosen' : ''}`} title="Any colour">
        {/* Choosing it counts at once, because closing the picker without a change tells the page nothing. */}
        <input
          type="color"
          value={start}
          aria-label={`${legend}: any colour${isCustom ? ', chosen' : ''}`}
          onClick={() => choose(start)}
          onChange={(event) => choose(event.target.value as CustomColour)}
        />
        <span style={{ '--chosen': custom } as CSSProperties} />
      </label>
    </Choices>
  )
}

interface AvatarEditorProps {
  person: Person
  onSave: (avatar: Avatar | undefined) => Promise<unknown>
  onClose: () => void
  /** When going through several people. */
  step?: Step
}

export function AvatarEditor({ person, onSave, onClose, step }: AvatarEditorProps) {
  const [avatar, setAvatar] = useState(person.avatar ?? DEFAULT_AVATAR)
  const { save, isSaving, problem } = useSave(treeMessage)
  const titleId = useId()
  const age = avatar.age ?? ageFromYears(person)
  const change = (changes: Partial<Avatar>) => setAvatar((current) => ({ ...current, ...changes }))

  const ageLabel = AGES.find(({ id }) => id === ageFromYears(person))!.label.toLowerCase()
  return (
    <Dialog className="avatar-editor" labelledBy={titleId} onClose={onClose}>
      <form
        onSubmit={(event) => {
          event.preventDefault()
          void save(() => onSave(avatar))
        }}
      >
        <div className="avatar-preview">
          <div className="avatar-print">
            <PersonPortrait person={{ ...person, avatar }} />
          </div>
          <div>
            <h2 id={titleId}>{fullName(person)}</h2>
            {step && <p className="step-note"><strong>{step.progress}</strong> {step.about}</p>}
          </div>
        </div>
        <div className="avatar-options">
          <Choices legend="Male or female" options={SEXES} value={avatar.sex} onChange={(sex) => change({ sex })} />
          <Choices
            legend="Age"
            options={[{ id: 'auto', label: `From dates (${ageLabel})` }, ...AGES]}
            value={avatar.age ?? 'auto'}
            onChange={(id) => change({ age: id === 'auto' ? undefined : id })}
          />
          <ColourChoices legend="Skin tone" colours={SKIN_TONES} value={avatar.skinTone} onChange={(skinTone) => change({ skinTone })} />
          <Choices
            legend="Hair"
            options={HAIR_STYLES}
            value={avatar.hairStyle}
            onChange={(hairStyle) => change({ hairStyle })}
            draw={(hairStyle) => <AvatarArt avatar={{ ...avatar, hairStyle }} age={age} view="hair" />}
          />
          {canHaveBeard(avatar.sex, age) && (
            <Choices
              legend="Beard"
              options={[{ id: 'none', label: 'No beard' }, ...BEARD_STYLES]}
              value={beardOf(avatar) ?? 'none'}
              onChange={(id) => change({ beard: id === 'none' ? false : id })}
              draw={(id) => <AvatarArt avatar={{ ...avatar, beard: id === 'none' ? false : id }} age={age} view="beard" />}
            />
          )}
          <ColourChoices legend="Hair colour" colours={HAIR_COLOURS} value={avatar.hairColour} onChange={(hairColour) => change({ hairColour })} />
          <ColourChoices legend="Clothes" colours={CLOTHES_COLOURS} value={avatar.clothes} onChange={(clothes) => change({ clothes })} />
          <div className="avatar-extras">
            <label>
              <input type="checkbox" checked={avatar.glasses} onChange={(event) => change({ glasses: event.target.checked })} />
              Glasses
            </label>
          </div>
        </div>
        <footer className="dialog-footer">
          <div role="alert">{problem && <p className="error">{problem}</p>}</div>
          {step && <button type="button" className="link-button" onClick={step.onSkip}>Skip</button>}
          {!step && person.avatar && (
            <button type="button" className="link-button" onClick={() => void save(() => onSave(undefined))}>Use initials instead</button>
          )}
          <button type="button" className="button" onClick={onClose}>{step ? 'Stop' : 'Cancel'}</button>
          <button type="submit" className="button button-primary" aria-disabled={isSaving}>{isSaving ? 'Saving…' : step ? stepLabel(step) : 'Save avatar'}</button>
        </footer>
      </form>
    </Dialog>
  )
}
