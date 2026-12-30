import type { SupabaseClient } from '@supabase/supabase-js'
import { useCallback, useEffect, useState } from 'react'
import { loadTree, type Tree, treeMessage } from './store.ts'

/** A tree from the database. `reload` keeps showing the old one until the new one arrives. */
export function useTree(db: SupabaseClient, treeId: string, userId: string) {
  const [tree, setTree] = useState<Tree>()
  const [state, setState] = useState<'loading' | 'ready' | 'missing' | 'failed'>('loading')
  const [problem, setProblem] = useState('')

  const reload = useCallback(
    () =>
      loadTree(db, treeId, userId).then(
        (loaded) => {
          setTree(loaded)
          setState(loaded ? 'ready' : 'missing')
        },
        (error: unknown) => {
          setProblem(treeMessage(error))
          setState('failed')
        },
      ),
    [db, treeId, userId],
  )

  useEffect(() => void reload(), [reload])
  return { tree, state, problem, reload }
}
