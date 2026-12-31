import type { SupabaseClient } from '@supabase/supabase-js'
import { useCallback, useEffect, useState } from 'react'
import { AccountMenu } from '../account/AccountMenu.tsx'
import { AccountPage } from '../account/AccountPage.tsx'
import { treeLink } from '../ui/useRoute.ts'
import { useSave } from '../ui/useSave.ts'
import { acceptInvite, type InviteDetails, lookAtInvite } from './sharing.ts'
import { treeMessage } from './store.ts'

interface InvitePageProps {
  db: SupabaseClient
  inviteId: string
  email?: string
  /** Someone who is not approved yet can join, but has to wait to see the tree. */
  isApproved: boolean
}

/** Where a link to join a tree leads, once signed in. */
export function InvitePage({ db, inviteId, email, isApproved }: InvitePageProps) {
  /** Null when the link doesn't work. */
  const [invite, setInvite] = useState<InviteDetails | null>()
  const { save, isSaving, problem, setProblem } = useSave(treeMessage)

  const load = useCallback(() => {
    setProblem(undefined)
    return lookAtInvite(db, inviteId).then((found) => setInvite(found ?? null), (error: unknown) => setProblem(treeMessage(error)))
  }, [db, inviteId, setProblem])
  useEffect(() => void load(), [load])

  const join = () =>
    save(async () => {
      const treeId = await acceptInvite(db, inviteId)
      if (treeId) location.replace(treeLink(treeId))
      else setInvite(null)
    })

  return (
    <AccountPage title={invite ? `Join ${invite.treeName}` : invite === null ? 'This link doesn’t work' : 'You’re invited'}>
      {invite && (
        <>
          <p>{invite.invitedBy || 'Someone'} invited you to this family tree. You can {invite.role === 'editor' ? 'see it and change it' : invite.isLimited ? 'see the part they chose to share' : 'see everyone in it'}.</p>
          {!isApproved && <p className="hint">Your account still has to be approved. The tree opens as soon as that’s done.</p>}
          <button type="button" className="button button-primary" aria-disabled={isSaving} onClick={() => void join()}>{isSaving ? 'One moment…' : 'Join this tree'}</button>
        </>
      )}
      {invite === null && <p>It ran out or was cancelled. Ask the person who sent it for a new one.</p>}
      {invite === undefined && !problem && <p role="status">Looking up the invitation…</p>}
      <div role="alert">{problem && <p className="error">{problem}</p>}</div>
      {invite === undefined && problem && <button type="button" className="button" onClick={() => void load()}>Try again</button>}
      <div className="account-links">
        <AccountMenu auth={db.auth} email={email} />
        <a className="link-button" href="#">{isApproved ? 'Your trees' : 'Not now'}</a>
      </div>
    </AccountPage>
  )
}
