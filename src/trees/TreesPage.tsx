import type { SupabaseClient } from '@supabase/supabase-js'
import { type ReactNode, useCallback, useEffect, useState } from 'react'
import { AppNav } from '../ui/AppNav.tsx'
import { useSave } from '../ui/useSave.ts'
import { treeLink } from '../ui/useRoute.ts'
import { createTree, createTreeFrom, listTrees, type Role, treeMessage, type TreeSummary } from './store.ts'
import { readTree } from './treeFile.ts'
import './trees.css'

const ROLE_NOTES: Record<Role, string> = { owner: '', editor: 'Shared with you, you can edit', viewer: 'Shared with you, view only' }

export function TreesPage({ db, userId, navigation }: { db: SupabaseClient; userId: string; navigation: ReactNode }) {
  const [trees, setTrees] = useState<TreeSummary[]>()
  const [loadProblem, setLoadProblem] = useState<string>()
  const { save, isSaving, problem, setProblem } = useSave(treeMessage)

  const load = useCallback(
    () =>
      listTrees(db, userId).then(
        (loaded) => {
          setTrees(loaded)
          setLoadProblem(undefined)
        },
        (error: unknown) => setLoadProblem(treeMessage(error)),
      ),
    [db, userId],
  )
  useEffect(() => void load(), [load])

  return (
    <div className="app app-scrolls">
      <AppNav>{navigation}</AppNav>
      <main className="trees">
        <h1>Your trees</h1>
        {loadProblem && (
          <div role="alert">
            <p className="error">{loadProblem}</p>
            <button type="button" className="button" onClick={load}>Try again</button>
          </div>
        )}
        {!trees && !loadProblem && <p role="status">Opening your trees…</p>}
        {trees && trees.length > 0 && (
          <ul className="tree-list">
            {trees.map(({ id, name, role, peopleCount, isLimited }) => (
              <li key={id}>
                <a href={treeLink(id)}>
                  <strong>{name}</strong>
                  {!isLimited && <span>{peopleCount} {peopleCount === 1 ? 'person' : 'people'}</span>}
                  {ROLE_NOTES[role] && <span>{ROLE_NOTES[role]}{isLimited && ', some of it left out'}</span>}
                </a>
              </li>
            ))}
          </ul>
        )}
        {trees && (
          <form
            className="new-tree"
            onSubmit={(event) => {
              event.preventDefault()
              const name = String(new FormData(event.currentTarget).get('name')).trim()
              if (!name) return setProblem('Give the tree a name.')
              void save(async () => (location.hash = treeLink(await createTree(db, name))))
            }}
          >
            <h2>{trees.length > 0 ? 'Start another tree' : 'Start your first tree'}</h2>
            <label className="field">
              Name
              <input name="name" maxLength={120} autoComplete="off" placeholder="Such as The Halvorsen family" />
            </label>
            <div role="alert">{problem && <p className="error">{problem}</p>}</div>
            <button type="submit" className="button button-primary" aria-disabled={isSaving}>{isSaving ? 'One moment…' : 'Create tree'}</button>
            <label className="file-field">
              Or bring back a tree you downloaded from Kin
              <input
                type="file"
                accept=".json,application/json"
                onChange={(event) => {
                  const input = event.target
                  const file = input.files?.[0]
                  if (!file) return
                  void save(async () => (location.hash = treeLink(await createTreeFrom(db, readTree(await file.text())))))
                  // So that choosing the same file again counts as a change.
                  input.value = ''
                }}
              />
            </label>
          </form>
        )}
      </main>
    </div>
  )
}
