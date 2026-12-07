import type { Notification, Profile, Role } from '@/types/db'
import { store } from '../store'

/* Shared helpers for every module's actions: who is acting, what they may
   do, notifications and the audit trail. In Supabase mode the same rules
   are enforced again by row-level security. */

export interface Actor {
  id: string
  roles: Role[]
  profile: Profile | null
}

export class PermissionError extends Error {
  constructor(msg = 'Танд энэ үйлдлийг хийх эрх байхгүй.') {
    super(msg)
  }
}

export function requireRole(actor: Actor | null, ...roles: Role[]) {
  if (!actor) throw new PermissionError('Эхлээд нэвтэрнэ үү.')
  if (roles.length && !roles.some((r) => actor.roles.includes(r))) throw new PermissionError()
}

export const isStaff = (a: Actor | null) => !!a && a.roles.some((r) => r === 'teacher' || r === 'head' || r === 'admin')
export const isAdmin = (a: Actor | null) => !!a && a.roles.some((r) => r === 'admin' || r === 'head')

export async function audit(actor: Actor, action: string, entity: string, entity_id: string, meta: Record<string, unknown> = {}) {
  await store.insert('audit_logs', { actor_id: actor.id, action, entity, entity_id, meta }).catch(() => {})
}

export async function notify(userIds: string[], n: Omit<Notification, 'id' | 'created_at' | 'updated_at' | 'user_id' | 'read'>) {
  const existing = n.dedupe_key ? await store.all('notifications') : []
  const targets = Array.from(new Set(userIds))
  await Promise.all(
    targets.map((user_id) => {
      if (n.dedupe_key && existing.some((x) => x.user_id === user_id && x.dedupe_key === n.dedupe_key)) return null
      return store.insert('notifications', { ...n, user_id, read: false })
    }),
  )
}

export async function markNotificationsRead(userId: string, ids?: string[]) {
  const all = await store.all('notifications')
  await Promise.all(all.filter((n) => n.user_id === userId && !n.read && (!ids || ids.includes(n.id))).map((n) => store.update('notifications', n.id, { read: true })))
}

export async function usersWithRole(...roles: Role[]) {
  const rows = await store.all('user_roles')
  return Array.from(new Set(rows.filter((r) => roles.includes(r.role)).map((r) => r.user_id)))
}
