import { fullName } from '../family/people.ts'
import type { Person } from '../family/types.ts'
import { FormDialog } from '../ui/FormDialog.tsx'

interface SelfDialogProps {
  people: Person[]
  selfId?: string
  onSave: (id: string | undefined) => Promise<unknown>
  onClose: () => void
}

/** Asks which person in the tree the one using the app is. */
export function SelfDialog({ people, selfId, onSave, onClose }: SelfDialogProps) {
  const names = people.map((person) => ({ id: person.id, name: [fullName(person), person.birthYear].filter(Boolean).join(', ') })).sort((a, b) => a.name.localeCompare(b.name))
  return (
    <FormDialog title="Which one is you?" submitLabel="Save" onClose={onClose} onSubmit={(values) => onSave(String(values.get('self')) || undefined)}>
      <p>Kin then opens the tree on you and says how everyone is related to you. Only you see this.</p>
      <label className="field">
        You are
        <select name="self" defaultValue={selfId ?? ''}>
          <option value="">Not in this tree</option>
          {names.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
        </select>
      </label>
    </FormDialog>
  )
}
