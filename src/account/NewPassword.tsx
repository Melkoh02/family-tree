import type { SupabaseClient } from '@supabase/supabase-js'
import { AccountPage } from './AccountPage.tsx'
import { PasswordField } from './PasswordField.tsx'
import { useSubmit } from './useSubmit.ts'

/** For choosing a new password while signed in, which a password reset link also does. */
export function NewPassword({ auth, onDone }: { auth: SupabaseClient['auth']; onDone: () => void }) {
  const { onSubmit, isSending, message } = useSubmit(({ password }) => auth.updateUser({ password }), onDone)
  return (
    <AccountPage title="Choose a new password">
      <form onSubmit={onSubmit}>
        <PasswordField label="New password" isNew />
        <div role="alert">{message && <p className="error">{message}</p>}</div>
        <button type="submit" className="button button-primary" aria-disabled={isSending}>{isSending ? 'One moment…' : 'Save password'}</button>
      </form>
      <div className="account-links">
        <button type="button" className="link-button" onClick={onDone}>Keep my old password</button>
      </div>
    </AccountPage>
  )
}
