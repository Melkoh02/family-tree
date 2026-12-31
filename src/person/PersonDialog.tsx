import { useEffect, useState } from 'react'
import type { Person, PersonDetails } from '../family/types.ts'
import { FormDialog } from '../ui/FormDialog.tsx'
import { type Step, stepLabel } from '../ui/step.ts'
import { PersonFields } from './PersonFields.tsx'
import { readForm, readPerson } from './readForm.ts'

interface PersonDialogProps {
  title: string
  /** Left out when adding someone. */
  person?: Person
  /** `opened` is the person as they were when the dialog opened. */
  onSave: (details: PersonDetails, opened?: Person) => Promise<unknown>
  onRemove?: () => Promise<unknown>
  onClose: () => void
  /** When going through several people. */
  step?: Step
}

export function PersonDialog({ title, person, onSave, onRemove, onClose, step }: PersonDialogProps) {
  const [opened] = useState(person)
  const isStep = step !== undefined
  // Straight to what is usually missing, unless the name is too.
  useEffect(() => {
    if (isStep && (opened?.givenName || opened?.familyName)) document.querySelector<HTMLInputElement>(`dialog [name=${opened.birthDay ? 'birthYear' : 'birthDay'}]`)?.focus()
  }, [isStep, opened])
  return (
    <FormDialog
      title={title}
      submitLabel={step ? stepLabel(step) : 'Save'}
      closeLabel={step && 'Stop'}
      note={step && <p className="step-note"><strong>{step.progress}</strong> {step.about}</p>}
      onClose={onClose}
      extra={step ? { label: 'Skip', onClick: async () => step.onSkip() } : onRemove && { label: 'Remove from tree', onClick: onRemove }}
      onSubmit={(values) => {
        const details = readForm(() => readPerson(values))
        return typeof details === 'string' ? details : onSave(details, opened)
      }}
    >
      <PersonFields person={opened} />
      <p className="hint">Leave out anything you don’t know. You can fill it in later.</p>
    </FormDialog>
  )
}
