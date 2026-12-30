import { useId, useState } from 'react'
import { Dialog } from '../ui/Dialog.tsx'
import { FormDialog } from '../ui/FormDialog.tsx'
import { suggestPassword } from './newPassword.ts'
import { MIN_PASSWORD_LENGTH } from './PasswordField.tsx'

interface SetPasswordDialogProps {
  name: string
  onSave: (password: string) => Promise<unknown>
  onClose: () => void
}

/** Gives someone a new password, then shows it once more to pass on. */
export function SetPasswordDialog({ name, onSave, onClose }: SetPasswordDialogProps) {
  const titleId = useId()
  const [suggested] = useState(suggestPassword)
  const [saved, setSaved] = useState<string>()
  const [copied, setCopied] = useState('')

  if (saved)
    return (
      <Dialog key="saved" labelledBy={titleId} onClose={onClose}>
        <div className="form-dialog">
          <h2 id={titleId}>New password for {name}</h2>
          <div className="dialog-body">
            <p className="new-password">{saved}</p>
            <p>Pass it on in a private way. It isn’t shown again after you close this. They can choose their own with “Change password” once they are signed in.</p>
            <p role="status" className="check-result">{copied}</p>
          </div>
          <footer className="dialog-footer">
            <button
              type="button"
              className="button"
              onClick={() =>
                navigator.clipboard.writeText(saved).then(
                  () => setCopied('Copied.'),
                  () => setCopied('Could not copy it. Select it and copy it by hand.'),
                )
              }
            >
              Copy
            </button>
            <button type="button" className="button button-primary" onClick={onClose}>Done</button>
          </footer>
        </div>
      </Dialog>
    )

  return (
    <FormDialog
      key="form"
      title={`Set a new password for ${name}`}
      submitLabel="Set password"
      onClose={onClose}
      onSubmit={(values) => {
        const password = String(values.get('password'))
        if (password.length < MIN_PASSWORD_LENGTH) return `Use at least ${MIN_PASSWORD_LENGTH} characters.`
        if (new TextEncoder().encode(password).length > 72) return 'Use a shorter password.'
        return onSave(password).then(() => setSaved(password))
      }}
    >
      <p>Their old password stops working, and they are signed out everywhere. Make sure it really is them who asked.</p>
      <label className="field">
        New password
        <input name="password" autoComplete="off" autoCapitalize="none" spellCheck={false} defaultValue={suggested} />
      </label>
    </FormDialog>
  )
}
