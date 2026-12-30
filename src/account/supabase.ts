import { createClient } from '@supabase/supabase-js'

const { VITE_SUPABASE_URL: url, VITE_SUPABASE_PUBLISHABLE_KEY: key } = import.meta.env

// Emailed links put their result after the # in the address. The client clears it, so read it first.
const linkResult = new URLSearchParams(location.hash.slice(1))

/** The app was opened from a password reset email. */
export const openedToResetPassword = linkResult.get('type') === 'recovery'
/** The app was opened from an emailed link that no longer works. */
export const openedFromBadLink = linkResult.has('error_code')
// The client leaves errors in the address, where a reload would show them again.
if (openedFromBadLink) history.replaceState(null, '', location.pathname)

/** Missing when the project's settings are not in the environment. The samples work without it. */
export const supabase = url && key ? createClient(url, key) : undefined
