import type { SupabaseClient } from '@supabase/supabase-js'
import { useCallback, useEffect, useId, useState } from 'react'
import { Dialog } from '../ui/Dialog.tsx'
import { useSave } from '../ui/useSave.ts'
import { InviteLinks } from './InviteLinks.tsx'
import { type Invite, listInvites, listMembers, type Member, MEMBER_ROLES, type MemberRole, removeMember, setMemberRole, shareTree } from './sharing.ts'
import { treeMessage } from './store.ts'

interface ShareDialogProps {
  db: SupabaseClient
  treeId: string
  treeName: string
  /** Addresses to offer while typing. */
  suggestions: string[]
  onClose: () => void
}

/** Where an owner decides who else sees or changes a tree. Every change is saved at once. */
export function ShareDialog({ db, treeId, treeName, suggestions, onClose }: ShareDialogProps) {
  const id = useId()
  const [members, setMembers] = useState<Member[]>()
  const [invites, setInvites] = useState<Invite[]>([])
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
        <h2 id={`${id}-title`}>Share {treeName}</h2>
        <div className="dialog-body" tabIndex={-1}>
          <form
            className="share-form"
            noValidate
            onSubmit={(event) => {
              event.preventDefault()
              const form = event.currentTarget
              const values = new FormData(form)
              const email = String(values.get('email')).trim()
              if (!email) return setProblem('Type the email they signed up with.')
              void change(async () => {
                const name = await shareTree(db, treeId, email, values.get('role') as MemberRole)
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
            <label className="field">
              They
              <select name="role" defaultValue="viewer">
                {MEMBER_ROLES.map((role) => <option key={role.id} value={role.id}>{role.label}</option>)}
              </select>
            </label>
            <button type="submit" className="button button-primary" aria-disabled={isSaving}>{isSaving ? 'Saving…' : 'Share'}</button>
          </form>
          <p role="status" className="share-result">{done}</p>

          {members?.length === 0 && <p className="hint">Only you can see this tree.</p>}
          {members && members.length > 0 && (
            <ul className="members">
              {members.map((member) => (
                <li key={member.userId}>
                  <div>
                    <strong>{nameOf(member)}</strong>
                    {member.name && <span>{member.email}</span>}
                  </div>
                  <select
                    aria-label={`What ${nameOf(member)} can do`}
                    value={member.role}
                    onChange={(event) => {
                      const role = event.target.value as MemberRole
                      void change(async () => {
                        await setMemberRole(db, treeId, member.userId, role)
                        return `${nameOf(member)} can ${role === 'editor' ? 'edit' : 'only view'} this tree now.`
                      })
                    }}
                  >
                    {MEMBER_ROLES.map((role) => <option key={role.id} value={role.id}>{role.label}</option>)}
                  </select>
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
                </li>
              ))}
            </ul>
          )}
          <InviteLinks db={db} treeId={treeId} invites={invites} change={change} />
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
