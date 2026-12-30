import { useState } from 'react'
import { FormDialog } from '../ui/FormDialog.tsx'

interface TreeSettingsDialogProps {
  name: string
  onRename: (name: string) => Promise<unknown>
  onDelete: () => Promise<unknown>
  onClose: () => void
}

export function TreeSettingsDialog({ name, onRename, onDelete, onClose }: TreeSettingsDialogProps) {
  const [isDeleting, setIsDeleting] = useState(false)

  if (isDeleting)
    return (
      <FormDialog
        key="delete"
        title={`Delete ${name}?`}
        submitLabel="Delete for good"
        onClose={onClose}
        onSubmit={(values) => (String(values.get('confirm')).trim() === name.trim() ? onDelete() : 'Type the name exactly as shown.')}
      >
        <p>This deletes the tree and everyone in it, for everyone it is shared with. It can’t be undone.</p>
        <label className="field">
          Type “{name}” to confirm
          <input name="confirm" autoComplete="off" />
        </label>
      </FormDialog>
    )

  return (
    <FormDialog
      key="rename"
      title="Tree settings"
      submitLabel="Save"
      onClose={onClose}
      extra={{ label: 'Delete this tree', onClick: async () => setIsDeleting(true) }}
      onSubmit={(values) => {
        const next = String(values.get('name')).trim()
        return next ? onRename(next) : 'Give the tree a name.'
      }}
    >
      <label className="field">
        Name
        <input name="name" maxLength={120} autoComplete="off" defaultValue={name} />
      </label>
    </FormDialog>
  )
}
