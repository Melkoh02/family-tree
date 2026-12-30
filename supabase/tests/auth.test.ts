import { randomUUID } from 'node:crypto'
import { createClient } from '@supabase/supabase-js'
import pg from 'pg'
import { describe, expect, it } from 'vitest'
import { listAccounts, setAccountStatus, setPassword } from '../../src/account/accounts.ts'
import { databaseUrl } from './database.ts'

const { SUPABASE_URL: url, SUPABASE_KEY: key, MAIL_URL: mailUrl } = process.env
const connect = () => createClient(url!, key!, { auth: { persistSession: false, autoRefreshToken: false } })

async function getMail<T>(path: string): Promise<T> {
  return (await fetch(`${mailUrl}/api/v1/${path}`)).json() as Promise<T>
}

/** The link in an email to someone, waiting for the email to arrive. */
async function emailedLink(email: string, type: 'recovery'): Promise<string> {
  for (let tries = 0; tries < 40; tries++) {
    const { messages } = await getMail<{ messages: { ID: string }[] }>(`search?query=${encodeURIComponent(`to:${email}`)}`)
    for (const { ID } of messages) {
      const { HTML } = await getMail<{ HTML: string }>(`message/${ID}`)
      const link = HTML.match(/href="([^"]*\/verify[^"]*)"/)?.[1].replaceAll('&amp;', '&')
      if (link?.includes(`type=${type}`)) return link
    }
    await new Promise((resolve) => setTimeout(resolve, 250))
  }
  throw new Error(`No ${type} email arrived`)
}

/** What the app would find after the # in its address when someone opens a link. */
async function openLink(link: string) {
  const { headers } = await fetch(link, { redirect: 'manual' })
  const { origin, hash } = new URL(headers.get('location')!)
  expect(origin).toBe('http://localhost:5199')
  return new URLSearchParams(hash.slice(1))
}

// Needs the whole local Supabase stack, which CI starts. The app relies on each of these answers.
describe.runIf(url)('accounts', () => {
  it('sign up, wait for approval, save a tree and reset the password', { timeout: 60_000 }, async () => {
    const email = `${randomUUID()}@example.test`
    const password = randomUUID()
    const [user, visitor] = [connect(), connect()]

    expect((await user.auth.signUp({ email, password: 'short' })).error?.code).toBe('weak_password')
    const signedUp = await user.auth.signUp({ email, password, options: { data: { name: 'Ruth' } } })
    expect(signedUp.error).toBeNull()
    expect(signedUp.data.session).not.toBeNull()
    expect((await user.auth.signInWithPassword({ email, password: 'wrong-password' })).error?.code).toBe('invalid_credentials')
    expect((await user.auth.signInWithPassword({ email, password })).error).toBeNull()

    const userId = signedUp.data.user!.id
    expect(await listAccounts(user)).toMatchObject([{ userId, name: 'Ruth', email, status: 'pending', isAdmin: false }])
    expect((await user.from('trees').insert({ name: 'Too soon' })).error?.code).toBe('42501')
    await expect(setAccountStatus(user, userId, 'approved')).rejects.toThrow()

    const boss = connect()
    const bossId = (await boss.auth.signUp({ email: `${randomUUID()}@example.test`, password })).data.user!.id
    const database = new pg.Client(databaseUrl)
    await database.connect()
    await database.query(`update accounts set status = 'approved', is_admin = true where user_id = $1`, [bossId])
    await database.end()
    await setAccountStatus(boss, userId, 'approved')

    const tree = await user.from('trees').insert({ name: 'Mine' }).select().single()
    expect(tree.error).toBeNull()
    const person = await user.from('people').insert({ tree_id: tree.data.id, given_name: 'Ruth', avatar: { sex: 'female' } }).select().single()
    expect(person.error).toBeNull()
    expect((await visitor.from('trees').select()).error?.code).toBe('42501')

    expect((await visitor.auth.signUp({ email, password })).error?.code).toBe('user_already_exists')

    expect((await visitor.auth.resetPasswordForEmail(email)).error).toBeNull()
    const link = await emailedLink(email, 'recovery')
    const result = await openLink(link)
    expect(result.get('type')).toBe('recovery')
    await visitor.auth.setSession({ access_token: result.get('access_token')!, refresh_token: result.get('refresh_token')! })
    expect((await visitor.auth.updateUser({ password })).error?.code).toBe('same_password')
    expect((await visitor.auth.updateUser({ password: `${password}-new` })).error).toBeNull()
    expect((await openLink(link)).get('error_code')).toBe('otp_expired')
    expect((await user.auth.signInWithPassword({ email, password })).error?.code).toBe('invalid_credentials')

    // Someone who can't get that email asks an admin instead.
    await expect(setPassword(visitor, bossId, 'taken-over')).rejects.toMatchObject({ code: '42501' })
    await setPassword(boss, userId, 'from-the-admin')
    expect((await visitor.auth.refreshSession()).error).not.toBeNull()
    expect((await user.auth.signInWithPassword({ email, password: `${password}-new` })).error?.code).toBe('invalid_credentials')
    expect((await user.auth.signInWithPassword({ email, password: 'from-the-admin' })).error).toBeNull()
    expect((await user.auth.updateUser({ password })).error).toBeNull()
    expect((await visitor.auth.signInWithPassword({ email, password })).error).toBeNull()
  })
})
