import type { SupabaseClient } from '@supabase/supabase-js'
import { type ReactNode, useEffect, useState } from 'react'
import { listTrees, treeMessage, type TreeSummary } from '../trees/store.ts'
import { AppNav } from '../ui/AppNav.tsx'
import { comparisonAddress, comparisonLink } from '../ui/useRoute.ts'
import { useSave } from '../ui/useSave.ts'
import { compareWithShared, type Comparison, createComparison, endComparison } from './comparisons.ts'
import '../trees/trees.css'
import './compare.css'

const day = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long' })

/** Such as "2 to answer, 1 confirmed". */
function progressOf({ toAnswer, waiting, confirmed }: Comparison): string {
  const parts = [toAnswer > 0 && `${toAnswer} to answer`, waiting > 0 && `${waiting} waiting for them`, confirmed > 0 && `${confirmed} confirmed`].filter(Boolean)
  return parts.join(', ') || 'Nothing to answer'
}

interface ComparePageProps {
  db: SupabaseClient
  userId: string
  comparisons?: Comparison[]
  hasFailed: boolean
  onChange: () => Promise<unknown>
  navigation: ReactNode
}

/** Where someone starts comparing trees, and finds what still needs an answer. */
export function ComparePage({ db, userId, comparisons, hasFailed, onChange, navigation }: ComparePageProps) {
  const [trees, setTrees] = useState<TreeSummary[]>()
  const [done, setDone] = useState('')
  const { save, isSaving, problem, setProblem } = useSave(treeMessage)
  useEffect(() => void listTrees(db, userId).then(setTrees, (error: unknown) => setProblem(treeMessage(error))), [db, userId, setProblem])

  const own = trees?.filter(({ role }) => role === 'owner') ?? []
  const shared = trees?.filter(({ role, isLimited }) => role !== 'owner' && !isLimited) ?? []
  const open = comparisons?.filter(({ isAccepted }) => isAccepted) ?? []
  const pending = comparisons?.filter(({ isAccepted }) => !isAccepted) ?? []

  const copy = async (id: string) => {
    try {
      await navigator.clipboard.writeText(comparisonAddress(id))
      setDone('Link copied.')
    } catch {
      setDone('Your browser didn’t let Kin copy the link. Select it and copy it yourself.')
    }
  }

  return (
    <div className="app app-scrolls">
      <AppNav>{navigation}</AppNav>
      <main className="trees compare">
        <h1>Compare trees</h1>
        <p>
          Find out who is in both your tree and someone else’s. Neither of you sees the other’s tree. You only see your own people, how sure Kin is, and what the two have in common. Then you each say whether it’s the same person.
        </p>
        {hasFailed && (
          <div role="alert">
            <p className="error">We can’t reach the server. Check your connection and try again.</p>
            <button type="button" className="button" onClick={() => void onChange()}>Try again</button>
          </div>
        )}

        {open.length > 0 && (
          <ul className="tree-list">
            {open.map((comparison) => (
              <li key={comparison.id}>
                <a href={comparisonLink(comparison.id)}>
                  <strong>{comparison.otherName || 'Someone'}</strong>
                  <span>With {comparison.treeName}</span>
                  <span>{progressOf(comparison)}</span>
                </a>
              </li>
            ))}
          </ul>
        )}

        {trees && own.length === 0 && <p>You need a tree of your own to compare. <a href="#">Start one</a></p>}
        {own.length > 0 && (
          <form
            className="new-tree"
            onSubmit={(event) => {
              event.preventDefault()
              const values = new FormData(event.currentTarget)
              const [treeId, sharedId] = [String(values.get('tree')), String(values.get('with') ?? '')]
              setDone('')
              void save(async () => {
                if (sharedId) return void (location.hash = comparisonLink(await compareWithShared(db, treeId, sharedId)))
                await createComparison(db, treeId)
                await onChange()
                setDone('The link is ready below. Send it to the person whose tree you want to compare with.')
              })
            }}
          >
            <h2>Compare with someone</h2>
            <label className="field">
              Your tree
              <select name="tree">{own.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}</select>
            </label>
            {shared.length > 0 && (
              <label className="field">
                With
                <select name="with">
                  <option value="">Someone I send a link to</option>
                  {shared.map(({ id, name }) => <option key={id} value={id}>{name}, shared with you</option>)}
                </select>
              </label>
            )}
            <div role="alert">{problem && <p className="error">{problem}</p>}</div>
            <button type="submit" className="button button-primary" aria-disabled={isSaving}>{isSaving ? 'One moment…' : 'Compare'}</button>
          </form>
        )}
        <p role="status" className="share-result">{done}</p>

        {pending.length > 0 && (
          <section>
            <h2>Waiting for someone to open the link</h2>
            <p className="hint">Each link works for one person. They need an account and a tree of their own.</p>
            <ul className="members">
              {pending.map(({ id, treeName, expiresAt }) => (
                <li key={id}>
                  <div>
                    <span>{treeName}, until {day.format(new Date(expiresAt))}</span>
                    <input readOnly aria-label={`Link to compare with ${treeName}`} value={comparisonAddress(id)} onFocus={(event) => event.target.select()} />
                  </div>
                  <button type="button" className="button" onClick={() => void copy(id)}>Copy</button>
                  <button
                    type="button"
                    className="link-button"
                    onClick={() =>
                      void save(async () => {
                        await endComparison(db, id)
                        await onChange()
                        setDone('That link doesn’t work any more.')
                      })
                    }
                  >
                    Cancel link
                  </button>
                </li>
              ))}
            </ul>
          </section>
        )}
      </main>
    </div>
  )
}
