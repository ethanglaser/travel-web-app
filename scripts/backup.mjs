// Backs up every table (as JSON) and every file in the post-media bucket.
// Usage: SUPABASE_SERVICE_ROLE_KEY=... node scripts/backup.mjs
// (or put SUPABASE_SERVICE_ROLE_KEY in .env). Output: backups/<timestamp>/
import { createClient } from '@supabase/supabase-js'
import { readFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'

const BUCKET = 'post-media'
const PAGE = 1000

function loadEnv() {
  if (!existsSync('.env')) return
  for (const line of readFileSync('.env', 'utf8').split('\n')) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/)
    if (m && !(m[1] in process.env)) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '')
  }
}
loadEnv()

const url = process.env.VITE_SUPABASE_URL
const key = process.env.SUPABASE_SERVICE_ROLE_KEY
if (!url || !key) {
  console.error('Need VITE_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY (Dashboard → Settings → API → service_role).')
  process.exit(1)
}

const supabase = createClient(url, key, { auth: { persistSession: false } })
const stamp = new Date().toISOString().replace(/[:.]/g, '-')
const outDir = join('backups', stamp)
mkdirSync(join(outDir, 'tables'), { recursive: true })

// Tables come from the schema file so new ones are picked up automatically.
const schema = readFileSync('supabase-schema.sql', 'utf8')
const tables = [...new Set([...schema.matchAll(/create table if not exists public\.(\w+)/gi)].map((m) => m[1]))]

let failed = false

for (const table of tables) {
  const rows = []
  let error = null
  for (let from = 0; ; from += PAGE) {
    const res = await supabase.from(table).select('*').range(from, from + PAGE - 1)
    if (res.error) { error = res.error; break }
    rows.push(...res.data)
    if (res.data.length < PAGE) break
  }
  if (error) {
    console.error(`✗ ${table}: ${error.message}`)
    failed = true
    continue
  }
  writeFileSync(join(outDir, 'tables', `${table}.json`), JSON.stringify(rows, null, 2))
  console.log(`✓ ${table}: ${rows.length} rows`)
}

// Auth users (emails) live outside the public schema.
const users = []
for (let page = 1; ; page++) {
  const { data, error } = await supabase.auth.admin.listUsers({ page, perPage: PAGE })
  if (error) { console.error(`✗ auth.users: ${error.message}`); failed = true; break }
  users.push(...data.users)
  if (data.users.length < PAGE) break
}
writeFileSync(join(outDir, 'tables', 'auth_users.json'), JSON.stringify(users, null, 2))
console.log(`✓ auth_users: ${users.length} users`)

async function listFiles(prefix = '') {
  const files = []
  for (let offset = 0; ; offset += PAGE) {
    const { data, error } = await supabase.storage.from(BUCKET).list(prefix, { limit: PAGE, offset })
    if (error) throw error
    for (const item of data) {
      const path = prefix ? `${prefix}/${item.name}` : item.name
      if (item.id === null) files.push(...(await listFiles(path))) // folder
      else files.push(path)
    }
    if (data.length < PAGE) break
  }
  return files
}

try {
  const files = await listFiles()
  let ok = 0
  for (const path of files) {
    const { data, error } = await supabase.storage.from(BUCKET).download(path)
    if (error) { console.error(`✗ ${path}: ${error.message}`); failed = true; continue }
    const dest = join(outDir, BUCKET, path)
    mkdirSync(dirname(dest), { recursive: true })
    writeFileSync(dest, Buffer.from(await data.arrayBuffer()))
    ok++
  }
  console.log(`✓ ${BUCKET}: ${ok}/${files.length} files`)
} catch (e) {
  console.error(`✗ ${BUCKET}: ${e.message}`)
  failed = true
}

console.log(`\nBackup written to ${outDir}${failed ? ' (WITH ERRORS — see above)' : ''}`)
process.exit(failed ? 1 : 0)
