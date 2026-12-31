import type { SupabaseClient } from '@supabase/supabase-js'
import { useCallback, useEffect, useId, useState } from 'react'
import type { Family } from '../family/types.ts'
import { Dialog } from '../ui/Dialog.tsx'
import { useSave } from '../ui/useSave.ts'
import { type Access, AccessFields } from './AccessFields.tsx'
import { InviteLinks } from './InviteLinks.tsx'
import { describeLimits } from './limits.ts'
import { createInvite, type Invite, listInvites, listMembers, type Member, removeMember, setMemberAccess, shareTree } from './sharing.ts'
import { treeMessage } from './store.ts'

interface ShareDialogProps {
  db: SupabaseClient
  treeId: string
  family: Family
  /** Addresses to offer while typing. */
  suggestions: string[]
  onClose: () => void
}

const INCOMPLETE = 'Choose who to share first.'

/** Where an owner decides who else sees or changes a tree, and how much of it. Every change is saved at once. */
export function ShareDialog({ db, treeId, family, suggestions, onClose }: ShareDialogProps) {
  const id = useId()
  const [members, setMembers] = useState<Member[]>()
  const [invites, setInvites] = useState<Invite[]>([])
  const [access, setAccess] = useState<Access | undefined>({ role: 'viewer' })
  /** Whose access is being changed, and to what. */
  const [changing, setChanging] = useState<{ userId: string; access: Access | undefined }>()
  const [done, setDone] = useState('')
  const { save, isSaving, problem, setProblem } = useSave(treeMessage)

  const load = useCallback(
    () =>
      Promise.all([listMembers(db, treeId), listInvites(db, treeId)]).then(([nextMembers, nextInvites]) => {
        setMembers(nextMembers)
        setInvites(nextInvites)
      }),
    [db, treeId],
  )
  useEffect(() => void load().catch((error: unknown) => setProblem(treeMessage(error))), [load, setProblem])

  const change = (action: () => Promise<string>) => {
    setDone('')
    return save(async () => {
      const result = await action()
      await load()
      setDone(result)
    })
  }
  const nameOf = (member: Member) => member.name || member.email

  return (
    <Dialog labelledBy={`${id}-title`} onClose={onClose}>
      <div className="form-dialog">
        <h2 id={`${id}-title`}>Share {family.name}</h2>
        <div className="dialog-body" tabIndex={-1}>
          <AccessFields family={family} access={{ role: 'viewer' }} onChange={setAccess} />
          <form
            className="share-form"
            noValidate
            onSubmit={(event) => {
              event.preventDefault()
              const form = event.currentTarget
              const email = String(new FormData(form).get('email')).trim()
              if (!access) return setProblem(INCOMPLETE)
              if (!email) return setProblem('Type the email they signed up with.')
              void change(async () => {
                const name = await shareTree(db, treeId, email, access.role, access.limits)
                form.reset()
                return `Shared with ${name}. Let them know, as Kin doesn’t send a message.`
              })
            }}
          >
            <label className="field">
              Their email
              <input name="email" type="email" maxLength={320} autoComplete="off" list={`${id}-emails`} />
            </label>
            <datalist id={`${id}-emails`}>
              {suggestions.filter((email) => !members?.some((member) => member.email === email)).map((email) => <option key={email} value={email} />)}
            </datalist>
            <button type="submit" className="button button-primary" aria-disabled={isSaving}>{isSaving ? 'Saving…' : 'Share'}</button>
          </form>
          <div className="share-link">
            <span>Or send it yourself:</span>
            <button
              type="button"
              className="button"
              onClick={() => {
                if (!access) return setProblem(INCOMPLETE)
                void change(async () => {
                  await createInvite(db, treeId, access.role, access.limits)
                  return 'The link is ready below. It works for 14 days.'
                })
              }}
            >
              Create link
            </button>
          </div>
          <p role="status" className="share-result">{done}</p>

          {members?.length === 0 && <p className="hint">Only you can see this tree.</p>}
          {members && members.length > 0 && (
            <ul className="members">
              {members.map((member) => (
                <li key={member.userId}>
                  <div>
                    <strong>{nameOf(member)}</strong>
                    {member.name && <span>{member.email}</span>}
                    <span>{member.role === 'editor' ? 'Can edit everything' : describeLimits(member.limits)}</span>
                  </div>
                  <button
                    type="button"
                    className="link-button"
                    aria-label={`Change what ${nameOf(member)} can do and see`}
                    aria-expanded={changing?.userId === member.userId}
                    onClick={() => setChanging(changing?.userId === member.userId ? undefined : { userId: member.userId, access: member })}
                  >
                    Change
                  </button>
                  <button
                    type="button"
                    className="link-button"
                    aria-label={`Remove ${nameOf(member)}`}
                    onClick={() =>
                      void change(async () => {
                        await removeMember(db, treeId, member.userId)
                        return `${nameOf(member)} can’t see this tree any more.${invites.length > 0 ? ' They could join again with a link they have, so cancel it below if they shouldn’t.' : ''}`
                      })
                    }
                  >
                    Remove
                  </button>
                  {changing?.userId === member.userId && (
                    <div className="member-access">
                      <AccessFields family={family} access={member} onChange={(next) => setChanging({ userId: member.userId, access: next })} />
                      <button
                        type="button"
                        className="button button-primary"
                        onClick={() => {
                          const next = changing.access
                          if (!next) return setProblem(INCOMPLETE)
                          void change(async () => {
                            await setMemberAccess(db, treeId, member.userId, next.role, next.limits)
                            setChanging(undefined)
                            return `Saved what ${nameOf(member)} can do and see.`
                          })
                        }}
                      >
                        Save
                      </button>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
          {invites.length > 0 && <InviteLinks db={db} invites={invites} change={change} />}
          <p className="hint">Only want to know if someone has the same relatives? <a href="#compare">Compare trees</a> without showing them yours.</p>
          <p className="hint">People who can edit may add, change and remove anyone in the tree. Only you can share, rename or delete it.</p>
        </div>
        <footer className="dialog-footer">
          <div role="alert">{problem && <p className="error">{problem}</p>}</div>
          <button type="button" className="button" onClick={onClose}>Close</button>
        </footer>
      </div>
    </Dialog>
  )
}
