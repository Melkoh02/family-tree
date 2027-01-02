import type { SupabaseClient } from '@supabase/supabase-js'
import { type ReactNode, useState } from 'react'
import { AppNav } from '../ui/AppNav.tsx'
import { useSave } from '../ui/useSave.ts'
import { type Account, type AccountStatus, setAccountStatus, setPassword } from './accounts.ts'
import { SetPasswordDialog } from './SetPasswordDialog.tsx'
import '../trees/trees.css'
import './account.css'

const GROUPS: { status: AccountStatus; title: string }[] = [
  { status: 'pending', title: 'Waiting' },
  { status: 'approved', title: 'Approved' },
  { status: 'blocked', title: 'No access' },
]

const RESULTS: Record<AccountStatus, string> = { approved: 'can use Kin now', blocked: 'can’t use Kin', pending: 'is waiting again' }

const nameOf = ({ name, email }: Account) => name || email || 'No name'
const day = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })

interface AccountsPageProps {
  db: SupabaseClient
  userId: string
  accounts: Account[]
  onChange: () => Promise<unknown>
  navigation: ReactNode
}

/** Where an admin decides who may use the app. */
export function AccountsPage({ db, userId, accounts, onChange, navigation }: AccountsPageProps) {
  const { save, problem } = useSave(() => 'That didn’t work. Check your connection and try again.')
  const [changed, setChanged] = useState<{ account: Account; status: AccountStatus; canUndo: boolean }>()
  /** Who is getting a new password. */
  const [forgetful, setForgetful] = useState<Account>()

  const change = (account: Account, status: AccountStatus, canUndo = true) =>
    save(async () => {
      setChanged(undefined)
      await setAccountStatus(db, account.userId, status)
      setChanged({ account, status, canUndo })
      await onChange()
    })

  const action = (account: Account, status: AccountStatus, label: string) => (
    <button
      type="button"
      className={status === 'approved' ? 'button button-primary' : 'link-button'}
      aria-label={`${label} ${nameOf(account)}`}
      onClick={() => void change(account, status)}
    >
      {label}
    </button>
  )

  return (
    <div className="app app-scrolls">
      <AppNav>{navigation}</AppNav>
      <main className="trees">
        <h1>Accounts</h1>
        <p>People can use Kin once you approve them. They don’t get a message about it, so let them know. Make sure you know who is asking: email addresses aren’t checked.</p>
        <div role="alert">{problem && <p className="error">{problem}</p>}</div>
        {GROUPS.map(({ status, title }) => {
          const group = accounts.filter((account) => account.status === status)
          if (group.length === 0 && status !== 'pending') return null
          return (
            <section key={status} className="accounts">
              <h2>{title}</h2>
              {group.length === 0 && <p>Nobody is waiting for approval.</p>}
              <ul>
                {group.map((account) => (
                  <li key={account.userId}>
                    <div>
                      <strong>{nameOf(account)}{account.userId === userId && ' (you)'}</strong>
                      {account.name && <span>{account.email}</span>}
                      <span>Signed up {day.format(new Date(account.requestedAt))}</span>
                    </div>
                    {account.userId !== userId && (
                      <div className="account-actions">
                        {status === 'approved' && !account.isAdmin && (
                          <button type="button" className="link-button" aria-label={`Set a new password for ${nameOf(account)}`} onClick={() => setForgetful(account)}>New password</button>
                        )}
                        {status !== 'blocked' && action(account, 'blocked', status === 'pending' ? 'Decline' : 'Block')}
                        {status !== 'approved' && action(account, 'approved', 'Approve')}
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          )
        })}
      </main>
      {forgetful && (
        <SetPasswordDialog name={nameOf(forgetful)} onSave={(password) => setPassword(db, forgetful.userId, password)} onClose={() => setForgetful(undefined)} />
      )}
      <div className="tree-notice" role="status">
        {changed && (
          <p>
            {nameOf(changed.account)} {RESULTS[changed.status]}.
            {changed.canUndo && <button type="button" className="link-button" onClick={() => void change(changed.account, changed.account.status, false)}>Undo</button>}
            <button type="button" className="link-button" onClick={() => setChanged(undefined)}>Close</button>
          </p>
        )}
      </div>
    </div>
  )
}
