import type { Session } from '@supabase/supabase-js'
import { useEffect, useState } from 'react'
import { supabase } from './supabase.ts'

/** The signed-in session, null when signed out, or undefined until that is known. */
export function useSession(): Session | null | undefined {
  const [session, setSession] = useState<Session | null | undefined>(supabase ? undefined : null)
  useEffect(() => supabase?.auth.onAuthStateChange((_, next) => setSession(next)).data.subscription.unsubscribe, [])
  return session
}
