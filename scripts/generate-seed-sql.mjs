#!/usr/bin/env node
/* Generates supabase/seed.sql from the same demo data the in-browser backend
   uses (src/data/seed.ts → buildSeed()), so both modes show identical samples.

     npm run seed:sql

   • Column types are read from supabase/migrations/*_schema.sql; a seed field
     with no matching column stops the script (schema and app out of step).
   • Timestamps become `now() + interval …`, so the sample deadlines stay in the
     future whenever the seed is loaded.
   • The seven demo logins (demo.*@ufe.edu.mn, password demo1234) become real
     Supabase auth users with deterministic UUIDs. Sample people without a login
     keep readable ids. */
import { createServer } from 'vite'
import { createHash } from 'node:crypto'
import { readdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const migrationsDir = path.join(root, 'supabase', 'migrations')
const outFile = path.join(root, 'supabase', 'seed.sql')
const DEMO_PASSWORD = 'demo1234'

// ---- 1. schema: table -> column -> type --------------------------------------
const schemaFile = readdirSync(migrationsDir).find((f) => f.endsWith('_schema.sql'))
const schemaSql = readFileSync(path.join(migrationsDir, schemaFile), 'utf8')
const columns = new Map()
for (const m of schemaSql.matchAll(/create table public\.(\w+) \(([\s\S]*?)\n\);/g)) {
  const cols = new Map()
  for (const line of m[2].split('\n')) {
    const c = line.match(/^\s+([a-z_]+)\s+(text\[\]|int\[\]|timestamptz\[\]|text|int|numeric\([^)]*\)|boolean|jsonb|timestamptz)(?=[\s,]|$)/)
    if (c && !['unique', 'check', 'primary', 'constraint'].includes(c[1])) cols.set(c[1], c[2].startsWith('numeric') ? 'numeric' : c[2])
  }
  columns.set(m[1], cols)
}

// ---- 2. demo data ------------------------------------------------------------
const server = await createServer({
  root,
  logLevel: 'error',
  appType: 'custom',
  server: { middlewareMode: true, hmr: false, watch: null },
  optimizeDeps: { noDiscovery: true, include: [] },
})
let seed
try {
  const mod = await server.ssrLoadModule('/src/data/seed.ts')
  seed = mod.buildSeed()
} finally {
  await server.close()
}
const generatedAt = Date.now()

// ---- 3. demo logins get auth uuids ---------------------------------------------
const uuidFor = (s) => {
  const h = createHash('md5').update('ismd-demo:' + s).digest('hex')
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-a${h.slice(17, 20)}-${h.slice(20, 32)}`
}
const demoLogins = seed.profiles.filter((p) => /^demo\.[a-z]+@ufe\.edu\.mn$/.test(p.email))
const idMap = new Map(demoLogins.map((p) => [p.id, uuidFor(p.id)]))
const remap = (v) => {
  if (typeof v === 'string') return idMap.get(v) ?? v
  if (Array.isArray(v)) return v.map(remap)
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, remap(x)]))
  return v
}

// ---- 4. SQL ------------------------------------------------------------------
const q = (s) => `'${String(s).replace(/'/g, "''")}'`
const ts = (iso) => {
  const t = Date.parse(iso)
  if (Number.isNaN(t)) throw new Error(`not a timestamp: ${iso}`)
  const secs = Math.round((t - generatedAt) / 1000)
  return secs === 0 ? 'now()' : `now() ${secs < 0 ? '-' : '+'} interval '${Math.abs(secs)} seconds'`
}
function lit(type, v, where) {
  if (v === null || v === undefined) return 'null'
  switch (type) {
    case 'text': return q(v)
    case 'int':
    case 'numeric':
      if (typeof v !== 'number' || !Number.isFinite(v)) throw new Error(`${where}: expected number, got ${JSON.stringify(v)}`)
      return String(v)
    case 'boolean': return v ? 'true' : 'false'
    case 'jsonb': return `${q(JSON.stringify(v))}::jsonb`
    case 'timestamptz': return ts(v)
    case 'text[]': return v.length ? `array[${v.map(q).join(', ')}]::text[]` : `'{}'::text[]`
    case 'int[]': return `'{${v.join(',')}}'::int[]`
    case 'timestamptz[]': return v.length ? `array[${v.map(ts).join(', ')}]::timestamptz[]` : `'{}'::timestamptz[]`
    default: throw new Error(`${where}: unknown type ${type}`)
  }
}

const ORDER = [
  'organizations', 'profiles', 'user_roles', 'clubs', 'club_memberships',
  'announcements', 'announcement_reads', 'bookmarks', 'notifications', 'reminders',
  'opportunities', 'saved_opportunities', 'positions', 'applications',
  'projects', 'project_members', 'milestones', 'project_comments', 'evaluations', 'certificates',
  'posts', 'comments', 'reactions', 'reports', 'team_requests',
  'plants', 'plant_ownership', 'watering_logs', 'portfolio_items',
  'seminars', 'seminar_registrations', 'seminar_feedback', 'topic_suggestions', 'topic_votes',
  'mentors', 'mentor_bookings', 'mentor_goals', 'faculty', 'course_feedback',
  'alumni_stories', 'talent_requests', 'wellbeing_questions', 'counseling_appointments', 'mood_checkins',
  'tickets', 'improvements', 'thesis_topics', 'thesis_requests', 'internship_reports', 'audit_logs',
]
const skipped = new Set(['auth_users'])
for (const t of Object.keys(seed)) if (!ORDER.includes(t) && !skipped.has(t)) throw new Error(`seed table ${t} has no place in ORDER`)

const out = []
out.push(
  '-- ============================================================================',
  '-- ISMD Student Hub — demo seed. GENERATED by scripts/generate-seed-sql.mjs from',
  '-- src/data/seed.ts; do not edit by hand. All people, organisations and staff',
  '-- here are fictional and flagged is_demo / is_sample.',
  '--',
  `-- Demo logins (password ${DEMO_PASSWORD}): ${demoLogins.map((p) => p.email).join(', ')}`,
  '-- Load into a development or staging project only:  supabase db reset  (runs',
  '-- migrations, then this file), or paste into the SQL editor.',
  '-- ============================================================================',
  '',
  'begin;',
  "set local ismd.seeding = 'on'; -- handle_new_user() leaves the demo profiles to this file",
  '',
  '-- demo logins',
)
for (const p of demoLogins) {
  const id = idMap.get(p.id)
  out.push(
    `insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at, confirmation_token, recovery_token, email_change_token_new, email_change)`,
    `values ('00000000-0000-0000-0000-000000000000', ${q(id)}, 'authenticated', 'authenticated', ${q(p.email)}, extensions.crypt(${q(DEMO_PASSWORD)}, extensions.gen_salt('bf')), now(), '{"provider": "email", "providers": ["email"]}'::jsonb, ${q(JSON.stringify({ full_name: p.full_name }))}::jsonb, now(), now(), '', '', '', '')`,
    'on conflict (id) do nothing;',
    `insert into auth.identities (id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at)`,
    `values (${q(id)}, ${q(id)}, ${q(id)}, ${q(JSON.stringify({ sub: id, email: p.email, email_verified: true }))}::jsonb, 'email', now(), now(), now())`,
    'on conflict do nothing;',
  )
}

let total = 0
for (const table of ORDER) {
  let rows = (seed[table] || []).map(remap)
  if (!rows.length) continue
  const cols = columns.get(table)
  if (!cols) throw new Error(`no table public.${table} in ${schemaFile}`)
  if (table === 'comments') rows = [...rows].sort((a, b) => (a.parent_id ? 1 : 0) - (b.parent_id ? 1 : 0))
  const used = [...new Set(rows.flatMap((r) => Object.keys(r)))]
  for (const k of used) if (!cols.has(k)) throw new Error(`${table}.${k} is in the seed but not in the schema`)
  const names = [...cols.keys()].filter((k) => used.includes(k))
  out.push('', `-- ${table} (${rows.length})`)
  for (let i = 0; i < rows.length; i += 200) {
    const chunk = rows.slice(i, i + 200)
    out.push(`insert into public.${table} (${names.join(', ')}) values`)
    out.push(chunk.map((r) => `  (${names.map((k) => lit(cols.get(k), r[k], `${table}.${k}`)).join(', ')})`).join(',\n'))
    out.push('on conflict do nothing;')
  }
  total += rows.length
}
out.push('', 'commit;', '')
writeFileSync(outFile, out.join('\n'))
console.log(`wrote ${path.relative(root, outFile)}: ${total} rows in ${ORDER.filter((t) => seed[t]?.length).length} tables, ${demoLogins.length} demo logins`)
