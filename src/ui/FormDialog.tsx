import { type ReactNode, useId } from 'react'
import { treeMessage } from '../trees/store.ts'
import { Dialog } from './Dialog.tsx'
import { useSave } from './useSave.ts'

interface FormDialogProps {
  title: string
  submitLabel: string
  /** Saves the form. Returns what is wrong with it, if anything. The dialog stays open on any problem. */
  onSubmit: (values: FormData) => Promise<unknown> | string
  onClose: () => void
  /** An extra button at the start of the footer, such as removing what is being edited. */
  extra?: { label: string; onClick: () => Promise<unknown> }
  /** Shown under the title. */
  note?: ReactNode
  closeLabel?: string
  children: ReactNode
}

export function FormDialog({ title, submitLabel, onSubmit, onClose, extra, note, closeLabel = 'Cancel', children }: FormDialogProps) {
  const titleId = useId()
  const { save, isSaving, problem, setProblem } = useSave(treeMessage)
  return (
    <Dialog labelledBy={titleId} onClose={onClose}>
      <form
        className="form-dialog"
        noValidate
        onSubmit={(event) => {
          event.preventDefault()
          const result = onSubmit(new FormData(event.currentTarget))
          if (typeof result === 'string') setProblem(result)
          else void save(() => result)
        }}
      >
        <h2 id={titleId}>{title}</h2>
        {note}
        <div className="dialog-body" tabIndex={-1}>{children}</div>
        <footer className="dialog-footer">
          <div role="alert">{problem && <p className="error">{problem}</p>}</div>
          {extra && <button type="button" className="link-button" onClick={() => void save(extra.onClick)}>{extra.label}</button>}
          <button type="button" className="button" onClick={onClose}>{closeLabel}</button>
          <button type="submit" className="button button-primary" aria-disabled={isSaving}>{isSaving ? 'Saving…' : submitLabel}</button>
        </footer>
      </form>
    </Dialog>
  )
}
