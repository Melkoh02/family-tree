import { useState } from 'react'
import { AccountMenu } from './account/AccountMenu.tsx'
import { NewPassword } from './account/NewPassword.tsx'
import { SignIn } from './account/SignIn.tsx'
import { openedToResetPassword, supabase } from './account/supabase.ts'
import { useSession } from './account/useSession.ts'
import { App } from './App.tsx'
import { samples } from './family/samples/index.ts'

/** Decides between signing in and the tree. Until trees can be saved, everyone sees the samples. */
export function Root() {
  const session = useSession()
  const [isResetting, setIsResetting] = useState(openedToResetPassword)
  const [isVisiting, setIsVisiting] = useState(() => samples.some(({ id }) => `#${id}` === location.hash))

  if (!supabase) return <App />
  if (session === undefined) return null
  if (session && isResetting) return <NewPassword auth={supabase.auth} onDone={() => setIsResetting(false)} />
  if (session) return <App account={<AccountMenu auth={supabase.auth} email={session.user.email} />} />
  if (!isVisiting) return <SignIn auth={supabase.auth} onSeeSamples={() => setIsVisiting(true)} />

  const leaveSamples = () => {
    history.replaceState(null, '', location.pathname)
    setIsVisiting(false)
  }
  return <App account={<button type="button" className="link-button" onClick={leaveSamples}>Sign in</button>} />
}
