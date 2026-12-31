import type { SupabaseClient } from '@supabase/supabase-js'
import { useCallback, useEffect, useRef, useState } from 'react'
import { loadTree, type Tree, treeMessage } from './store.ts'

/** A tree from the database. `reload` keeps showing the old one until the new one arrives. */
export function useTree(db: SupabaseClient, treeId: string, userId: string) {
  const [tree, setTree] = useState<Tree>()
  const [state, setState] = useState<'loading' | 'ready' | 'missing' | 'failed'>('loading')
  const [problem, setProblem] = useState('')

  /** Loads can overlap and arrive in any order. Only the latest counts. */
  const latest = useRef(0)

  const reload = useCallback(
    () => {
      const load = ++latest.current
      return loadTree(db, treeId, userId).then(
        (loaded) => {
          if (load !== latest.current) return
          setTree(loaded)
          setState(loaded ? 'ready' : 'missing')
        },
        (error: unknown) => {
          if (load !== latest.current) return
          setProblem(treeMessage(error))
          setState('failed')
        },
      )
    },
    [db, treeId, userId],
  )

  useEffect(() => void reload(), [reload])
  return { tree, state, problem, reload }
}
