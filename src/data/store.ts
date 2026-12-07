import { useSyncExternalStore } from 'react'
import type { NewRow, Row, TableName } from '@/types/db'
import { nowIso, uid } from '@/lib/utils'

/* ------------------------------------------------------------------ */
/* One client-side table store, two backends.                           */
/*                                                                      */
/*  • local   — demo mode. Persists to localStorage, syncs across tabs  */
/*              of the same browser with BroadcastChannel. No server.   */
/*  • supabase — Postgres + RLS + Realtime. The cache is filled from    */
/*              the API (RLS decides what rows come back) and kept       */
/*              fresh by postgres_changes subscriptions.                */
/*                                                                      */
/* Pages read synchronously with useTable(); writes go through the      */
/* service layer, which calls insert/update/remove below.               */
/* ------------------------------------------------------------------ */

export interface Backend {
  kind: 'local' | 'supabase'
  load(table: TableName): Promise<any[]>
  insert(table: TableName, row: any): Promise<any>
  update(table: TableName, id: string, patch: any): Promise<any>
  remove(table: TableName, id: string): Promise<void>
  /** called with remote changes so the cache can follow */
  watch(onChange: (table: TableName, kind: 'upsert' | 'delete', row: any) => void): () => void
}

type Listener = () => void

class TableStore {
  backend!: Backend
  private data = new Map<TableName, any[]>()
  private loaded = new Set<TableName>()
  private loading = new Map<TableName, Promise<void>>()
  private listeners = new Map<TableName, Set<Listener>>()
  private stopWatch: (() => void) | null = null

  use(backend: Backend) {
    this.stopWatch?.()
    this.backend = backend
    this.data.clear()
    this.loaded.clear()
    this.loading.clear()
    this.stopWatch = backend.watch((table, kind, row) => {
      if (!this.loaded.has(table)) return
      const rows = this.data.get(table) || []
      const i = rows.findIndex((r) => r.id === row.id)
      let next = rows
      if (kind === 'delete') next = i >= 0 ? rows.filter((r) => r.id !== row.id) : rows
      else next = i >= 0 ? rows.map((r) => (r.id === row.id ? { ...r, ...row } : r)) : [...rows, row]
      this.set(table, next)
    })
    for (const t of this.listeners.keys()) this.emit(t)
  }

  private emit(table: TableName) {
    this.listeners.get(table)?.forEach((l) => l())
  }
  private set(table: TableName, rows: any[]) {
    this.data.set(table, rows)
    this.emit(table)
  }

  ensure(table: TableName) {
    if (this.loaded.has(table) || this.loading.has(table)) return this.loading.get(table)
    const p = this.backend
      .load(table)
      .then((rows) => {
        this.loaded.add(table)
        this.set(table, rows)
      })
      .catch((err) => {
        console.error('[store] load failed', table, err)
        this.loaded.add(table)
        this.set(table, [])
      })
      .finally(() => this.loading.delete(table))
    this.loading.set(table, p)
    return p
  }

  /** Forget every cached table and refetch the ones on screen. Supabase mode calls this
      when the signed-in user changes, because RLS returns different rows per user. */
  reset() {
    this.data.clear()
    this.loaded.clear()
    this.loading.clear()
    for (const t of this.listeners.keys()) this.emit(t)
  }

  /** Put rows fetched outside load() (e.g. an RPC by receipt code) into the cache. */
  merge(table: TableName, rows: any[]) {
    if (!rows.length) return
    const cur = this.data.get(table) || []
    const byId = new Map(cur.map((r) => [r.id, r]))
    for (const r of rows) byId.set(r.id, { ...byId.get(r.id), ...r })
    this.set(table, [...byId.values()])
  }

  isLoaded(table: TableName) {
    return this.loaded.has(table)
  }

  snapshot<T extends TableName>(table: T): Row<T>[] {
    if (!this.loaded.has(table)) void this.ensure(table)
    let rows = this.data.get(table)
    if (!rows) {
      rows = EMPTY as any[]
    }
    return rows as Row<T>[]
  }

  subscribe(table: TableName, l: Listener) {
    let set = this.listeners.get(table)
    if (!set) this.listeners.set(table, (set = new Set()))
    set.add(l)
    return () => set!.delete(l)
  }

  async all<T extends TableName>(table: T): Promise<Row<T>[]> {
    await this.ensure(table)
    return (this.data.get(table) || []) as Row<T>[]
  }

  async insert<T extends TableName>(table: T, input: NewRow<T>): Promise<Row<T>> {
    await this.ensure(table)
    const row = { id: uid(), created_at: nowIso(), updated_at: nowIso(), ...input } as Row<T>
    const prev = this.data.get(table) || []
    this.set(table, [...prev, row])
    try {
      const saved = await this.backend.insert(table, row)
      if (saved) this.set(table, (this.data.get(table) || []).map((r) => (r.id === row.id ? { ...r, ...saved } : r)))
      return (saved || row) as Row<T>
    } catch (e) {
      this.set(table, (this.data.get(table) || []).filter((r) => r.id !== row.id))
      throw e
    }
  }

  async update<T extends TableName>(table: T, id: string, patch: Partial<Row<T>>): Promise<Row<T>> {
    await this.ensure(table)
    const prev = this.data.get(table) || []
    const old = prev.find((r) => r.id === id)
    if (!old) throw new Error(`${table} ${id} not found`)
    const next = { ...old, ...patch, updated_at: nowIso() }
    this.set(table, prev.map((r) => (r.id === id ? next : r)))
    try {
      const saved = await this.backend.update(table, id, { ...patch, updated_at: next.updated_at })
      return (saved || next) as Row<T>
    } catch (e) {
      this.set(table, (this.data.get(table) || []).map((r) => (r.id === id ? old : r)))
      throw e
    }
  }

  async remove(table: TableName, id: string) {
    await this.ensure(table)
    const prev = this.data.get(table) || []
    const old = prev.find((r) => r.id === id)
    this.set(table, prev.filter((r) => r.id !== id))
    try {
      await this.backend.remove(table, id)
    } catch (e) {
      if (old) this.set(table, [...(this.data.get(table) || []), old])
      throw e
    }
  }
}

const EMPTY: any[] = []
export const store = new TableStore()

/** Live rows of a table. Re-renders on any change (local or remote). */
export function useTable<T extends TableName>(table: T): Row<T>[] {
  return useSyncExternalStore(
    (l) => store.subscribe(table, l),
    () => store.snapshot(table),
    () => store.snapshot(table),
  )
}

/** true once every listed table has been fetched at least once */
export function useLoaded(...tables: TableName[]) {
  return useSyncExternalStore(
    (l) => {
      const offs = tables.map((t) => store.subscribe(t, l))
      return () => offs.forEach((o) => o())
    },
    () => tables.every((t) => store.isLoaded(t)),
    () => true,
  )
}
