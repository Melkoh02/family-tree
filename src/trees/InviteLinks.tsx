import type { SupabaseClient } from '@supabase/supabase-js'
import { useState } from 'react'
import { inviteLink } from '../ui/useRoute.ts'
import { createInvite, deleteInvite, type Invite, MEMBER_ROLES, type MemberRole } from './sharing.ts'

const day = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long' })

interface InviteLinksProps {
  db: SupabaseClient
  treeId: string
  invites: Invite[]
  /** Runs a change, loads everything again and shows the text it returns. */
  change: (action: () => Promise<string>) => Promise<boolean>
}

/** Links that let anyone who has them join a tree. */
export function InviteLinks({ db, treeId, invites, change }: InviteLinksProps) {
  const [role, setRole] = useState<MemberRole>('viewer')

  const copy = (invite: Invite) =>
    change(async () => {
      try {
        await navigator.clipboard.writeText(inviteLink(invite.id))
        return 'Link copied. Send it to your family.'
      } catch {
        return 'Your browser didn’t let Kin copy the link. Select it and copy it yourself.'
      }
    })

  return (
    <section className="invites">
      <h3>Invite with a link</h3>
      <p className="hint">Anyone who has the link can join this tree. New accounts still have to be approved before they see anything.</p>
      <div className="invite-new">
        <label className="field">
          People who join
          <select value={role} onChange={(event) => setRole(event.target.value as MemberRole)}>
            {MEMBER_ROLES.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
          </select>
        </label>
        <button
          type="button"
          className="button"
          onClick={() =>
            void change(async () => {
              await createInvite(db, treeId, role)
              return 'The link is ready. It works for 14 days.'
            })
          }
        >
          Create link
        </button>
      </div>
      {invites.length > 0 && (
        <ul className="members">
          {invites.map((invite) => {
            const label = `${MEMBER_ROLES.find(({ id }) => id === invite.role)!.label}, until ${day.format(new Date(invite.expiresAt))}`
            return (
              <li key={invite.id}>
                <div>
                  <span>{label}</span>
                  <input readOnly aria-label={`Link: ${label}`} value={inviteLink(invite.id)} onFocus={(event) => event.target.select()} />
                </div>
                <button type="button" className="button" aria-label={`Copy link: ${label}`} onClick={() => void copy(invite)}>Copy</button>
                <button
                  type="button"
                  className="link-button"
                  aria-label={`Cancel link: ${label}`}
                  onClick={() =>
                    void change(async () => {
                      await deleteInvite(db, invite.id)
                      return 'That link doesn’t work any more. People who already joined still have the tree.'
                    })
                  }
                >
                  Cancel link
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
