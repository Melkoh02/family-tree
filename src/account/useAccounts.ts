import type { SupabaseClient } from '@supabase/supabase-js'
import { useCallback, useEffect, useState } from 'react'
import { type Account, listAccounts } from './accounts.ts'

/** The accounts this person may see, or undefined until they are loaded. Looks again when they come back to the app. */
export function useAccounts(db: SupabaseClient, userId: string) {
  const [loaded, setLoaded] = useState<{ userId: string; accounts: Account[] }>()
  const [hasFailed, setHasFailed] = useState(false)

  const reload = useCallback(
    () =>
      listAccounts(db).then(
        (accounts) => {
          setLoaded({ userId, accounts })
          setHasFailed(false)
        },
        () => setHasFailed(true),
      ),
    [db, userId],
  )

  useEffect(() => {
    void reload()
    const onReturn = () => document.visibilityState === 'visible' && void reload()
    document.addEventListener('visibilitychange', onReturn)
    return () => document.removeEventListener('visibilitychange', onReturn)
  }, [reload])

  return { accounts: loaded?.userId === userId ? loaded.accounts : undefined, hasFailed, reload }
}
