/** Saves everything in the linked Supabase project to a folder on this computer. It only reads. See the README. */
import { execFile } from 'node:child_process'
import { mkdir, rename, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import { backupFiles, backupQuery, type Rows, TABLES_QUERY } from './backupFiles.ts'

const project = path.dirname(path.dirname(fileURLToPath(import.meta.url)))
const [target] = process.argv.slice(2)
if (!target) throw new Error('Say where to: yarn backup <folder>')
const folder = path.resolve(target)
const fromProject = path.relative(project, folder)
if (!fromProject.startsWith('..') && !path.isAbsolute(fromProject)) throw new Error('Choose a folder outside this repository, because it is public')

// The CLI answers in another shape when a coding agent runs it, unless told not to.
// npx is a script on Windows, which only a shell can run. A shell would also change the query, so that goes through a file.
const now = new Date()
await mkdir(folder, { recursive: true })
const queryFile = path.join(project, 'supabase', '.temp', 'backup.sql')
async function read<Row>(query: string): Promise<Row[]> {
  await writeFile(queryFile, query)
  const { stdout } = await promisify(execFile)(
    'npx',
    ['--yes', 'supabase@3.8.0', 'db', 'query', '--remote', '--read-only', '--output-format', 'json', '--agent', 'no', '--file', 'supabase/.temp/backup.sql'],
    { cwd: project, shell: true, maxBuffer: 1024 ** 3 },
  )
  return JSON.parse(stdout) as Row[]
}
const tables = await read<{ name: string }>(TABLES_QUERY)
const [{ backup }] = await read<{ backup: Rows }>(backupQuery(tables.map(({ name }) => name)))
const { files, refused } = backupFiles(backup, now)

// It gets its real name last, so a folder with a plain date is always complete.
const name = now.toISOString().slice(0, 16).replace('T', ' ').replace(':', '.')
const unfinished = path.join(folder, `${name} unfinished`)
await mkdir(unfinished)
for (const [file, text] of files) await writeFile(path.join(unfinished, file), text)
await rename(unfinished, path.join(folder, name))
console.log(`Saved ${files.size - 1} trees to ${path.join(folder, name)}`)
if (refused.length > 0) {
  console.error(`The app can’t bring these back, but everything.json has their rows: ${refused.join(', ')}`)
  process.exitCode = 1
}
