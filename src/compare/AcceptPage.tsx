import type { SupabaseClient } from '@supabase/supabase-js'
import { useEffect, useState } from 'react'
import { AccountMenu } from '../account/AccountMenu.tsx'
import { AccountPage } from '../account/AccountPage.tsx'
import { listTrees, treeMessage, type TreeSummary } from '../trees/store.ts'
import { comparisonLink } from '../ui/useRoute.ts'
import { useSave } from '../ui/useSave.ts'
import { acceptComparison, lookAtComparison } from './comparisons.ts'

interface AcceptPageProps {
  db: SupabaseClient
  id: string
  userId: string
  email?: string
  /** After accepting, before the comparison opens. */
  onAccept: () => Promise<unknown>
}

/** Where a link to compare trees leads, for the person it was sent to. */
export function AcceptPage({ db, id, userId, email, onAccept }: AcceptPageProps) {
  /** Null when the link doesn't work. */
  const [invite, setInvite] = useState<{ invitedBy: string } | null>()
  const [trees, setTrees] = useState<TreeSummary[]>()
  const { save, isSaving, problem, setProblem } = useSave(treeMessage)

  useEffect(() => {
    void Promise.all([lookAtComparison(db, id), listTrees(db, userId)]).then(
      ([found, all]) => {
        setInvite(found ?? null)
        setTrees(all.filter(({ role }) => role === 'owner'))
      },
      (error: unknown) => setProblem(treeMessage(error)),
    )
  }, [db, id, userId, setProblem])

  const name = invite?.invitedBy || 'Someone'
  return (
    <AccountPage title={invite === null ? 'This link doesn’t work' : 'Compare your trees'}>
      {invite === undefined && !problem && <p role="status">Looking up the link…</p>}
      {invite === null && <p>It was used already, ran out or was cancelled. Ask the person who sent it for a new one.</p>}
      {invite && trees && (
        <form
          onSubmit={(event) => {
            event.preventDefault()
            const treeId = String(new FormData(event.currentTarget).get('tree'))
            void save(async () => {
              const accepted = await acceptComparison(db, id, treeId)
              if (!accepted) return setInvite(null)
              await onAccept()
              location.replace(comparisonLink(accepted))
            })
          }}
        >
          <p>{name} wants to know who is in both of your family trees.</p>
          <ul className="promises">
            <li>{name} doesn’t see your tree, and you don’t see theirs.</li>
            <li>For someone who may be in both, each of you sees your own person, how sure Kin is, and what the two have in common, such as a birthday.</li>
            <li>You can stop at any time.</li>
          </ul>
          {trees.length > 0 ? (
            <>
              <label className="field">
                Your tree
                <select name="tree">{trees.map((tree) => <option key={tree.id} value={tree.id}>{tree.name}</option>)}</select>
              </label>
              <button type="submit" className="button button-primary" aria-disabled={isSaving}>{isSaving ? 'Comparing…' : 'Compare our trees'}</button>
            </>
          ) : (
            <p>First <a href="#">start a tree of your own</a>. Then open the link again.</p>
          )}
        </form>
      )}
      <div role="alert">{problem && <p className="error">{problem}</p>}</div>
      <div className="account-links">
        <AccountMenu auth={db.auth} email={email} />
        <a className="link-button" href="#">Not now</a>
      </div>
    </AccountPage>
  )
}
