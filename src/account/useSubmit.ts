import type { AuthError } from '@supabase/supabase-js'
import { type FormEvent, useState } from 'react'
import { authMessage } from './authMessage.ts'

type Send = (values: { name: string; email: string; password: string }) => Promise<{ error: AuthError | null }>

/** Sends a form once at a time and keeps the last error. */
export function useSubmit(send: Send, onDone?: (email: string) => void) {
  const [error, setError] = useState<AuthError>()
  const [isSending, setIsSending] = useState(false)

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (isSending) return
    const values = new FormData(event.currentTarget)
    const email = String(values.get('email') ?? '').trim()
    setIsSending(true)
    setError(undefined)
    const result = await send({ name: String(values.get('name') ?? '').trim(), email, password: String(values.get('password') ?? '') })
    setIsSending(false)
    if (result.error) setError(result.error)
    else onDone?.(email)
  }
  return { onSubmit, isSending, error, message: error && authMessage(error) }
}
