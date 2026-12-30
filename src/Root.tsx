import { useState } from 'react'
import { AccountMenu } from './account/AccountMenu.tsx'
import { NewPassword } from './account/NewPassword.tsx'
import { SignIn } from './account/SignIn.tsx'
import { openedToResetPassword, supabase } from './account/supabase.ts'
import { useSession } from './account/useSession.ts'
import { samples } from './family/samples/index.ts'
import { SamplesPage } from './SamplesPage.tsx'
import { TreePage } from './trees/TreePage.tsx'
import { TreesPage } from './trees/TreesPage.tsx'
import { treeInRoute, useRoute } from './ui/useRoute.ts'

/** Decides which page to show from the address and whether someone is signed in. */
export function Root() {
  const session = useSession()
  const route = useRoute()
  const [isResetting, setIsResetting] = useState(openedToResetPassword)
  const sample = samples.find(({ id }) => id === route)

  if (!supabase) return <SamplesPage key={sample?.id} sample={sample ?? samples[0]} navigation={null} />
  if (session === undefined) return null
  if (session && isResetting) return <NewPassword auth={supabase.auth} onDone={() => setIsResetting(false)} />

  const account = session && <AccountMenu auth={supabase.auth} email={session.user.email} />
  if (sample) return <SamplesPage key={sample.id} sample={sample} navigation={<><a href="#">{session ? 'Your trees' : 'Sign in'}</a>{account}</>} />
  if (!session) return <SignIn auth={supabase.auth} onSeeSamples={() => (location.hash = samples[0].id)} />

  const treeId = treeInRoute(route)
  if (treeId) return <TreePage key={treeId} db={supabase} treeId={treeId} userId={session.user.id} navigation={<><a href="#">Your trees</a>{account}</>} />
  return <TreesPage db={supabase} userId={session.user.id} navigation={<><a href={`#${samples[0].id}`}>Sample families</a>{account}</>} />
}
