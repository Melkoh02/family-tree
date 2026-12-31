import type { SupabaseClient } from '@supabase/supabase-js'
import { useState } from 'react'
import { AccountPage } from './AccountPage.tsx'
import { PasswordField } from './PasswordField.tsx'
import { openedFromBadLink } from './supabase.ts'
import { useSubmit } from './useSubmit.ts'

/** Where the link in a password reset email leads: this page, wherever it is hosted. */
const appAddress = () => location.origin + location.pathname

type Mode = 'signIn' | 'signUp' | 'reset'

const TEXT = {
  signIn: { title: 'Sign in', button: 'Sign in' },
  signUp: { title: 'Create your account', button: 'Create account' },
  reset: { title: 'Reset your password', button: 'Email me a link' },
} satisfies Record<Mode, { title: string; button: string }>

interface SignInProps {
  auth: SupabaseClient['auth']
  onSeeSamples: () => void
  /** What the link they opened is for. They probably have no account yet. */
  invitedTo?: 'join' | 'compare'
}

export function SignIn({ auth, onSeeSamples, invitedTo }: SignInProps) {
  const [mode, setMode] = useState<Mode>(invitedTo ? 'signUp' : 'signIn')
  /** The address an email was just sent to. */
  const [sentTo, setSentTo] = useState<string>()
  const [notice, setNotice] = useState(openedFromBadLink ? 'That link has already been used or ran out. Sign in, or ask for a new one.' : undefined)

  const open = (next: Mode) => {
    setMode(next)
    setSentTo(undefined)
    setNotice(undefined)
  }

  if (sentTo)
    return (
      <AccountPage title="Check your email">
        <p role="status">If there is an account for this address, a link to choose a new password is on its way to <strong>{sentTo}</strong>.</p>
        <p className="hint">Nothing after a few minutes? Check your spam folder, or ask the person who runs Kin for a new password.</p>
        <button type="button" className="button" onClick={() => open('signIn')}>Back to sign in</button>
      </AccountPage>
    )

  return (
    <AccountPage title={TEXT[mode].title}>
      {invitedTo && mode !== 'reset' && (
        <p>
          {invitedTo === 'join' ? 'You’re invited to a family tree.' : 'Someone wants to know who is in both your family tree and theirs. Neither of you sees the other’s tree.'}{' '}
          {mode === 'signUp' ? 'Create an account first, or go back to sign in if you have one.' : 'Sign in to go on.'}
        </p>
      )}
      {notice && <p className="notice" role="status">{notice}</p>}
      <SignInForm key={mode} mode={mode} auth={auth} onSent={mode === 'reset' ? setSentTo : undefined} onForgot={() => open('reset')} />
      <div className="account-links">
        {mode === 'signIn' ? (
          <button type="button" className="link-button" onClick={() => open('signUp')}>Create an account</button>
        ) : (
          <button type="button" className="link-button" onClick={() => open('signIn')}>Back to sign in</button>
        )}
        <button type="button" className="link-button" onClick={onSeeSamples}>See the sample families</button>
      </div>
    </AccountPage>
  )
}

interface SignInFormProps {
  mode: Mode
  auth: SupabaseClient['auth']
  onSent?: (email: string) => void
  onForgot: () => void
}

function SignInForm({ mode, auth, onSent, onForgot }: SignInFormProps) {
  const { onSubmit, isSending, message } = useSubmit((values) => {
    if (mode === 'signUp') return auth.signUp({ email: values.email, password: values.password, options: { data: { name: values.name } } })
    if (mode === 'reset') return auth.resetPasswordForEmail(values.email, { redirectTo: appAddress() })
    return auth.signInWithPassword(values)
  }, onSent)

  return (
    <form onSubmit={onSubmit}>
      {mode === 'signUp' && (
        <label className="field">
          Your name
          <input name="name" required maxLength={100} autoComplete="name" />
        </label>
      )}
      <label className="field">
        Email
        <input name="email" type="email" required autoComplete="email" />
      </label>
      {mode !== 'reset' && <PasswordField label="Password" isNew={mode === 'signUp'} />}
      {mode === 'signIn' && <button type="button" className="link-button" onClick={onForgot}>Forgot your password?</button>}
      <div role="alert">{message && <p className="error">{message}</p>}</div>
      {mode === 'signUp' && <p className="hint">New accounts are approved by hand, so you may have to wait a little before you can start.</p>}
      <button type="submit" className="button button-primary" aria-disabled={isSending}>{isSending ? 'One moment…' : TEXT[mode].button}</button>
    </form>
  )
}
