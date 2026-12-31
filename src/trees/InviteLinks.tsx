import type { SupabaseClient } from '@supabase/supabase-js'
import { inviteLink } from '../ui/useRoute.ts'
import { describeLimits } from './limits.ts'
import { deleteInvite, type Invite, MEMBER_ROLES } from './sharing.ts'

const day = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long' })

interface InviteLinksProps {
  db: SupabaseClient
  invites: Invite[]
  /** Runs a change, loads everything again and shows the text it returns. */
  change: (action: () => Promise<string>) => Promise<boolean>
}

/** The links to a tree that still work. */
export function InviteLinks({ db, invites, change }: InviteLinksProps) {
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
    <section>
      <h3>Links</h3>
      <p className="hint">Anyone who has a link can join this tree. New accounts still have to be approved before they see anything.</p>
      <ul className="members">
        {invites.map((invite) => {
          const label = `${MEMBER_ROLES.find(({ id }) => id === invite.role)!.label}, until ${day.format(new Date(invite.expiresAt))}`
          return (
            <li key={invite.id}>
              <div>
                <span>{label}{invite.limits && `. ${describeLimits(invite.limits)}`}</span>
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
    </section>
  )
}
