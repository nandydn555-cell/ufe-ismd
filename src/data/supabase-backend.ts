import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import type { TableName } from '@/types/db'
import type { Backend } from './store'

/* Production backend. Row-level security in supabase/migrations decides
   which rows each role can read and write; this adapter never filters
   for security reasons on the client. */

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const key = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

export const supabaseConfigured = Boolean(url && key && import.meta.env.VITE_DATA_MODE === 'supabase')
export const supabase: SupabaseClient | null = supabaseConfigured ? createClient(url!, key!) : null

/** tables that live elsewhere in Supabase mode */
const NOT_IN_DB = new Set<TableName>(['auth_users'])
/** Reads go through views that mask private columns (emails, seminar attendance codes)
    for people who may not see them. Writes still go to the table, guarded by RLS. */
const READ_FROM: Partial<Record<TableName, string>> = {
  profiles: 'profiles_directory',
  seminars: 'seminars_directory',
  course_feedback: 'course_feedback_directory',
  mood_checkins: 'mood_checkins_directory',
  mentor_bookings: 'mentor_bookings_directory',
  counseling_appointments: 'counseling_appointments_directory',
}

/* PostgREST and Realtime return timestamptz as "2026-12-07T06:31:00.123+00:00" (or with a
   space and "+00"); the app compares timestamps as JS ISO strings ("…Z"), so normalise. */
const TS = /^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(:\d{2}(\.\d+)?)?([+-]\d{2}(:?\d{2})?|Z)$/
function normValue(v: unknown): unknown {
  if (typeof v === 'string' && TS.test(v)) {
    const d = new Date(v.replace(' ', 'T').replace(/([+-]\d{2})$/, '$1:00'))
    return Number.isNaN(d.getTime()) ? v : d.toISOString()
  }
  if (Array.isArray(v)) return v.map(normValue)
  return v
}
export function normalizeRow<T extends Record<string, unknown>>(row: T): T {
  const out: Record<string, unknown> = {}
  for (const [k, v] of Object.entries(row)) out[k] = normValue(v)
  return out as T
}

export class PermissionDeniedError extends Error {
  constructor() {
    super('Энэ үйлдлийг хийх эрх танд алга. / You are not allowed to do this.')
  }
}

export function createSupabaseBackend(): Backend {
  const sb = supabase!
  return {
    kind: 'supabase',
    async load(table) {
      if (NOT_IN_DB.has(table)) return []
      const out: any[] = []
      for (let from = 0; ; from += 1000) {
        const { data, error } = await sb.from(READ_FROM[table] || table).select('*').range(from, from + 999)
        if (error) throw error
        out.push(...(data || []).map(normalizeRow))
        if (!data || data.length < 1000) break
      }
      return out
    },
    // No RETURNING: some rows may be written but not read back by their author (a
    // notification for an organiser, an anonymous question). The store keeps its own copy.
    async insert(table, row) {
      const { error } = await sb.from(table).insert(row)
      if (error) throw error
      return null
    },
    // RLS turns a forbidden UPDATE/DELETE into "0 rows" rather than an error; the exact
    // count lets the store roll back its optimistic change and tell the user.
    async update(table, id, patch) {
      const { error, count } = await sb.from(table).update(patch, { count: 'exact' }).eq('id', id)
      if (error) throw error
      if (count === 0) throw new PermissionDeniedError()
      return null
    },
    async remove(table, id) {
      const { error, count } = await sb.from(table).delete({ count: 'exact' }).eq('id', id)
      if (error) throw error
      if (count === 0) throw new PermissionDeniedError()
    },
    watch(onChange) {
      const ch = sb
        .channel('ismd-db')
        .on('postgres_changes', { event: '*', schema: 'public' }, (p: any) => {
          const table = p.table as TableName
          if (p.eventType === 'DELETE') return onChange(table, 'delete', p.old)
          const view = READ_FROM[table]
          if (!view) return onChange(table, 'upsert', normalizeRow(p.new))
          // The raw row lacks what the view adds back for this viewer (their own
          // author id, a host's attendance code): re-read it through the view.
          void sb.from(view).select('*').eq('id', p.new.id).maybeSingle().then(({ data }) => {
            if (data) onChange(table, 'upsert', normalizeRow(data))
          })
        })
        .subscribe()
      return () => {
        void sb.removeChannel(ch)
      }
    },
  }
}

/** Call a SECURITY DEFINER function from supabase/migrations (Supabase mode only). */
export async function rpc<T = unknown>(fn: string, args: Record<string, unknown>): Promise<T> {
  if (!supabase) throw new Error('Supabase is not configured')
  const { data, error } = await supabase.rpc(fn, args)
  if (error) throw new Error(error.message)
  return (Array.isArray(data) ? data.map((r) => (r && typeof r === 'object' ? normalizeRow(r) : r)) : data) as T
}
