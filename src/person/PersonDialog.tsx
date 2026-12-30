import { useState } from 'react'
import type { Person, PersonDetails } from '../family/types.ts'
import { FormDialog } from '../ui/FormDialog.tsx'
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
}

export function PersonDialog({ title, person, onSave, onRemove, onClose }: PersonDialogProps) {
  const [opened] = useState(person)
  return (
    <FormDialog
      title={title}
      submitLabel="Save"
      onClose={onClose}
      extra={onRemove && { label: 'Remove from tree', onClick: onRemove }}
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
