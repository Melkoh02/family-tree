import type { Session, SupabaseClient } from '@supabase/supabase-js'
import { useState } from 'react'
import { AccountsPage } from './account/AccountsPage.tsx'
import { AccountMenu } from './account/AccountMenu.tsx'
import { NewPassword } from './account/NewPassword.tsx'
import { SignIn } from './account/SignIn.tsx'
import { openedToResetPassword, supabase } from './account/supabase.ts'
import { useAccounts } from './account/useAccounts.ts'
import { useSession } from './account/useSession.ts'
import { WaitingPage } from './account/WaitingPage.tsx'
import { samples } from './family/samples/index.ts'
import { SamplesPage } from './SamplesPage.tsx'
import { InvitePage } from './trees/InvitePage.tsx'
import { TreePage } from './trees/TreePage.tsx'
import { TreesPage } from './trees/TreesPage.tsx'
import { inviteInRoute, treeInRoute, useRoute } from './ui/useRoute.ts'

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
  if (!session) return <SignIn auth={supabase.auth} onSeeSamples={seeSamples} isInvited={inviteInRoute(route) !== undefined} />
  return <SignedIn db={supabase} user={session.user} route={route} />
}

const seeSamples = () => (location.hash = samples[0].id)

/** The pages for someone with an account, once an admin has approved it. */
function SignedIn({ db, user, route }: { db: SupabaseClient; user: Session['user']; route: string }) {
  const { accounts, hasFailed, reload } = useAccounts(db, user.id)
  if (!accounts && !hasFailed) return <p className="opening" role="status">Opening Kin…</p>

  const own = accounts?.find(({ userId }) => userId === user.id)
  const inviteId = inviteInRoute(route)
  if (inviteId && own && own.status !== 'blocked')
    return <InvitePage key={inviteId} db={db} inviteId={inviteId} email={user.email} isApproved={own.status === 'approved'} />

  if (own?.status !== 'approved')
    return <WaitingPage auth={db.auth} email={user.email} state={accounts ? (own?.status ?? 'pending') : 'failed'} hasTree={treeInRoute(route) !== undefined} onCheck={reload} onSeeSamples={seeSamples} />

  const account = <AccountMenu auth={db.auth} email={user.email} />
  const treeId = treeInRoute(route)
  if (treeId) {
    const knownEmails = accounts!.filter(({ userId, status }) => userId !== user.id && status === 'approved').map(({ email }) => email)
    return <TreePage key={treeId} db={db} treeId={treeId} userId={user.id} knownEmails={knownEmails} navigation={<><a href="#">Your trees</a>{account}</>} />
  }
  if (own.isAdmin && route === 'accounts')
    return <AccountsPage db={db} userId={user.id} accounts={accounts!} onChange={reload} navigation={<><a href="#">Your trees</a>{account}</>} />

  if (route === 'password') return <NewPassword auth={db.auth} onDone={() => (location.hash = '')} />

  const waiting = accounts!.filter(({ status }) => status === 'pending').length
  const links = (
    <div className="app-links">
      <a href={`#${samples[0].id}`}>Sample families</a>
      <a href="#password">Change password</a>
      {own.isAdmin && <a href="#accounts">Accounts{waiting > 0 && ` (${waiting} waiting)`}</a>}
    </div>
  )
  return <TreesPage db={db} userId={user.id} navigation={<>{links}{account}</>} />
}
