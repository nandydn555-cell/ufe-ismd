import type { TableName } from '@/types/db'
import type { Backend } from './store'
import { buildSeed, SEED_VERSION } from './seed'

/* Demo-mode backend: every table is a JSON array in localStorage.
   Changes are broadcast to other tabs of the same browser so the
   landing-page crowd updates live while you register in another tab.
   This is NOT shared between devices — that needs the Supabase backend. */

const PREFIX = 'ismd:v1:'
const key = (t: TableName) => PREFIX + t

function read(table: TableName): any[] {
  try {
    const raw = localStorage.getItem(key(table))
    return raw ? JSON.parse(raw) : []
  } catch {
    return []
  }
}
function write(table: TableName, rows: any[]) {
  try {
    localStorage.setItem(key(table), JSON.stringify(rows))
  } catch (e) {
    console.error('[local] storage full?', e)
    throw new Error('Хөтчийн санах ой дүүрсэн байна. Хавсралтын хэмжээг багасгаад дахин оролдоно уу.')
  }
}

export function seedIfNeeded(force = false) {
  if (!force && localStorage.getItem(PREFIX + 'seed') === String(SEED_VERSION)) return
  for (let i = localStorage.length - 1; i >= 0; i--) {
    const k = localStorage.key(i)
    if (k && k.startsWith(PREFIX)) localStorage.removeItem(k)
  }
  const seed = buildSeed()
  for (const [table, rows] of Object.entries(seed)) write(table as TableName, rows as any[])
  localStorage.setItem(PREFIX + 'seed', String(SEED_VERSION))
}

export function resetDemoData() {
  seedIfNeeded(true)
  localStorage.removeItem('ismd:session')
  location.href = '/'
}

type Msg = { table: TableName; kind: 'upsert' | 'delete'; row: any }

export function createLocalBackend(): Backend {
  seedIfNeeded()
  const channel = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('ismd-db') : null
  const post = (m: Msg) => channel?.postMessage(m)

  return {
    kind: 'local',
    async load(table) {
      return read(table)
    },
    async insert(table, row) {
      const rows = read(table)
      rows.push(row)
      write(table, rows)
      post({ table, kind: 'upsert', row })
      return row
    },
    async update(table, id, patch) {
      const rows = read(table)
      const i = rows.findIndex((r) => r.id === id)
      if (i < 0) throw new Error('Not found')
      rows[i] = { ...rows[i], ...patch }
      write(table, rows)
      post({ table, kind: 'upsert', row: rows[i] })
      return rows[i]
    },
    async remove(table, id) {
      const rows = read(table).filter((r) => r.id !== id)
      write(table, rows)
      post({ table, kind: 'delete', row: { id } })
    },
    watch(onChange) {
      if (!channel) return () => {}
      const h = (e: MessageEvent<Msg>) => onChange(e.data.table, e.data.kind, e.data.row)
      channel.addEventListener('message', h)
      return () => channel.removeEventListener('message', h)
    },
  }
}
