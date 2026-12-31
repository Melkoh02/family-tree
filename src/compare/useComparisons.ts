import type { SupabaseClient } from '@supabase/supabase-js'
import { useCallback, useEffect, useState } from 'react'
import { type Comparison, listComparisons } from './comparisons.ts'

/** Someone's comparisons, looked up again whenever they go to another page or come back to the app. */
export function useComparisons(db: SupabaseClient, isOn: boolean, route: string) {
  const [comparisons, setComparisons] = useState<Comparison[]>()
  const [hasFailed, setHasFailed] = useState(false)

  const reload = useCallback(
    () =>
      listComparisons(db).then(
        (loaded) => {
          setComparisons(loaded)
          setHasFailed(false)
        },
        () => setHasFailed(true),
      ),
    [db],
  )

  useEffect(() => {
    if (!isOn) return
    void reload()
    const onReturn = () => document.visibilityState === 'visible' && void reload()
    document.addEventListener('visibilitychange', onReturn)
    return () => document.removeEventListener('visibilitychange', onReturn)
  }, [isOn, reload, route])

  return { comparisons, hasFailed, reload }
}
