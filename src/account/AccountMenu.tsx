import type { SupabaseClient } from '@supabase/supabase-js'
import { useState } from 'react'

export function AccountMenu({ auth, email }: { auth: SupabaseClient['auth']; email?: string }) {
  const [hasFailed, setHasFailed] = useState(false)
  const signOut = async () => {
    // Only on this device: the default would sign out everywhere.
    const { error } = await auth.signOut({ scope: 'local' })
    setHasFailed(!!error)
  }
  return (
    <div className="account-menu">
      <span>{email}</span>
      <button type="button" className="link-button" onClick={signOut}>Sign out</button>
      <span role="alert">{hasFailed && 'Could not sign out. Try again.'}</span>
    </div>
  )
}
