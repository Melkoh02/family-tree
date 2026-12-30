import { readdir, readFile } from 'node:fs/promises'
import { PGlite } from '@electric-sql/pglite'
import { pgcrypto } from '@electric-sql/pglite/contrib/pgcrypto'
import pg from 'pg'

type Row = Record<string, unknown>

export interface Database {
  /** Runs one statement with full access. */
  sql: <T extends Row = Row>(text: string, values?: unknown[]) => Promise<T[]>
  /** Runs one statement as the API would: for a signed-in user, or signed out when there is no user. */
  as: <T extends Row = Row>(userId: string | null, text: string, values?: unknown[]) => Promise<T[]>
  close: () => Promise<void>
}

/** A running Supabase database with the migrations applied. Without one, tests use PGlite, which needs no Docker. */
export const databaseUrl = process.env.DATABASE_URL

async function connect(): Promise<Pick<Database, 'sql' | 'close'>> {
  if (databaseUrl) {
    const client = new pg.Client({ connectionString: databaseUrl })
    await client.connect()
    return { sql: async (text, values) => (await client.query(text, values)).rows, close: () => client.end() }
  }
  const database = new PGlite({ extensions: { pgcrypto } })
  await database.exec(await readFile(new URL('./supabase-stand-in.sql', import.meta.url), 'utf8'))
  const migrations = new URL('../migrations/', import.meta.url)
  for (const file of (await readdir(migrations)).sort()) await database.exec(await readFile(new URL(file, migrations), 'utf8'))
  return { sql: async <T extends Row>(text: string, values?: unknown[]) => (await database.query<T>(text, values)).rows, close: () => database.close() }
}

/** Use inside a transaction: a refused statement is undone without ending it, so a test can go on. */
export async function openDatabase(): Promise<Database> {
  const { sql: run, close } = await connect()

  async function guarded<T extends Row>(text: string, values: unknown[] | undefined, before?: () => Promise<unknown>): Promise<T[]> {
    await run('savepoint statement')
    try {
      await before?.()
      const rows = await run<T>(text, values)
      if (before) await run(`select set_config('role', 'none', true), set_config('request.jwt.claims', '', true)`)
      await run('release savepoint statement')
      return rows
    } catch (error) {
      await run('rollback to savepoint statement')
      throw error
    }
  }

  return {
    close,
    sql: (text, values) => (/^(begin|rollback|commit)$/.test(text) ? run(text) : guarded(text, values)),
    as: (userId, text, values) =>
      guarded(text, values, () =>
        run(`select set_config('request.jwt.claims', $1, true), set_config('role', $2, true)`, [
          JSON.stringify(userId ? { sub: userId, role: 'authenticated' } : { role: 'anon' }),
          userId ? 'authenticated' : 'anon',
        ]),
      ),
  }
}
