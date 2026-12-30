import type { SupabaseClient } from '@supabase/supabase-js'
import { useState } from 'react'
import { AccountPage } from './AccountPage.tsx'
import { PasswordField } from './PasswordField.tsx'
import { openedFromBadLink } from './supabase.ts'
import { useSubmit } from './useSubmit.ts'

/** Where emailed links lead: this page, wherever it is hosted. */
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
}

export function SignIn({ auth, onSeeSamples }: SignInProps) {
  const [mode, setMode] = useState<Mode>('signIn')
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
        {/* Says the same whether or not the address has an account, so nobody can find out who has one. */}
        <p role="status">
          {mode === 'signUp' ? 'To finish, open the link we sent to ' : 'If there is an account for this address, a link to choose a new password is on its way to '}
          <strong>{sentTo}</strong>.
        </p>
        <p className="hint">
          Nothing after a few minutes? Check your spam folder.
          {mode === 'signUp' && ' If you already have an account, sign in instead.'}
        </p>
        <button type="button" className="button" onClick={() => open('signIn')}>Back to sign in</button>
      </AccountPage>
    )

  return (
    <AccountPage title={TEXT[mode].title}>
      {notice && <p className="notice" role="status">{notice}</p>}
      <SignInForm key={mode} mode={mode} auth={auth} onSent={mode === 'signIn' ? undefined : setSentTo} onForgot={() => open('reset')} />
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
  const [email, setEmail] = useState('')
  const [wasResent, setWasResent] = useState(false)
  const { onSubmit, isSending, error, message } = useSubmit((values) => {
    setWasResent(false)
    if (mode === 'signUp') return auth.signUp({ ...values, options: { emailRedirectTo: appAddress() } })
    if (mode === 'reset') return auth.resetPasswordForEmail(values.email, { redirectTo: appAddress() })
    return auth.signInWithPassword(values)
  }, onSent)

  const resend = async () => {
    const { error: failed } = await auth.resend({ type: 'signup', email: email.trim(), options: { emailRedirectTo: appAddress() } })
    if (!failed) setWasResent(true)
  }

  return (
    <form onSubmit={onSubmit}>
      <label className="field">
        Email
        <input name="email" type="email" required autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} />
      </label>
      {mode !== 'reset' && <PasswordField label="Password" isNew={mode === 'signUp'} />}
      {mode === 'signIn' && <button type="button" className="link-button" onClick={onForgot}>Forgot your password?</button>}
      <div role="alert">{message && <p className="error">{message}</p>}</div>
      {error?.code === 'email_not_confirmed' &&
        (wasResent ? <p role="status">We sent it again.</p> : <button type="button" className="link-button" onClick={resend}>Send the link again</button>)}
      <button type="submit" className="button button-primary" aria-disabled={isSending}>{isSending ? 'One moment…' : TEXT[mode].button}</button>
    </form>
  )
}
