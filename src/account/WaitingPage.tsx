import type { SupabaseClient } from '@supabase/supabase-js'
import { useState } from 'react'
import { AccountMenu } from './AccountMenu.tsx'
import { AccountPage } from './AccountPage.tsx'

interface WaitingPageProps {
  auth: SupabaseClient['auth']
  email?: string
  /** `failed` when it could not be found out. */
  state: 'pending' | 'blocked' | 'failed'
  /** They already joined a tree, which opens once they are approved. */
  hasTree: boolean
  onCheck: () => Promise<unknown>
  onSeeSamples: () => void
}

/** Shown in place of the trees to people who may not use the app, or not yet. */
export function WaitingPage({ auth, email, state, hasTree, onCheck, onSeeSamples }: WaitingPageProps) {
  const [check, setCheck] = useState<'checking' | 'done'>()
  const onClick = async () => {
    if (check === 'checking') return
    setCheck('checking')
    await onCheck()
    setCheck('done')
  }

  return (
    <AccountPage title={{ pending: 'Waiting for approval', blocked: 'No access', failed: 'Something went wrong' }[state]}>
      {state === 'pending' && (
        <p>Your account is ready, but someone has to approve it before you can use Kin. We don’t send an email when that happens, so check back later.</p>
      )}
      {state === 'pending' && hasTree && <p>You’ve joined the family tree. It opens here as soon as you’re approved, so tell the person who invited you that you signed up.</p>}
      {state === 'blocked' && <p>This account can’t use Kin. If you think that’s a mistake, ask the person who told you about it.</p>}
      {state === 'failed' && <p role="alert">We can’t reach the server. Check your connection and try again.</p>}
      {state !== 'blocked' && (
        <button type="button" className="button button-primary" aria-disabled={check === 'checking'} onClick={onClick}>
          {check === 'checking' ? 'Checking…' : state === 'pending' ? 'Check again' : 'Try again'}
        </button>
      )}
      <p role="status" className="check-result">{check === 'done' && state === 'pending' && 'Not approved yet.'}</p>
      <div className="account-links">
        <AccountMenu auth={auth} email={email} />
        <button type="button" className="link-button" onClick={onSeeSamples}>See the sample families</button>
      </div>
    </AccountPage>
  )
}
