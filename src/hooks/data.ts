import { useEffect, useMemo } from 'react'
import { useAuth } from '@/data/auth'
import { store, useTable } from '@/data/store'
import { rpc } from '@/data/supabase-backend'
import type { Actor } from '@/data/actions/core'
import type { Profile } from '@/types/db'
import { isTargeted } from '@/data/actions/news'
import { toCrowd, type CrowdMember } from '@/data/actions/profile'

/** The signed-in user as an action "actor" (null when signed out). */
export function useActor(): Actor | null {
  const { userId, roles, profile } = useAuth()
  return useMemo(() => (userId ? { id: userId, roles, profile } : null), [userId, roles, profile])
}

/** Same, for pages behind RequireAuth where a user always exists. */
export function useMe(): Actor & { profile: Profile } {
  const a = useActor()
  if (!a || !a.profile) throw new Error('useMe outside an authenticated route')
  return a as Actor & { profile: Profile }
}

export function useProfileMap() {
  const profiles = useTable('profiles')
  return useMemo(() => new Map(profiles.map((p) => [p.id, p])), [profiles])
}

/** Students who agreed to appear in the public crowd. */
export function useCrowd(): CrowdMember[] {
  const profiles = useTable('profiles')
  const roles = useTable('user_roles')
  const { userId } = useAuth()
  return useMemo(() => {
    const students = new Set(roles.filter((r) => r.role === 'student').map((r) => r.user_id))
    return profiles
      .filter((p) => p.public_crowd && p.onboarded && p.nickname && students.has(p.id) && p.status === 'active')
      .sort((a, b) => Number(a.is_demo) - Number(b.is_demo) || b.created_at.localeCompare(a.created_at))
      .map((p) => toCrowd(p, userId))
  }, [profiles, roles, userId])
}

/** Published announcements this user should see (staff see everything). */
export function useMyAnnouncements() {
  const anns = useTable('announcements')
  const { profile, isStaff } = useAuth()
  return useMemo(
    () =>
      anns
        .filter((a) => a.status === 'published' && (isStaff || isTargeted(a, profile)))
        .sort((a, b) => Number(b.pinned) - Number(a.pinned) || (b.published_at || b.created_at).localeCompare(a.published_at || a.created_at)),
    [anns, profile, isStaff],
  )
}

export function useUnreadNotifications() {
  const all = useTable('notifications')
  const { userId } = useAuth()
  return useMemo(() => all.filter((n) => n.user_id === userId).sort((a, b) => b.created_at.localeCompare(a.created_at)), [all, userId])
}

/** Anonymous rows (wellbeing questions, anonymous tickets) carry no user id, so RLS cannot
    hand them back to their author. In Supabase mode, fetch them by receipt code through a
    SECURITY DEFINER function and merge them into the cache; in demo mode they are already there. */
export function useReceiptLookup(table: 'wellbeing_questions' | 'tickets', codes: string[]) {
  const key = codes.map((c) => c.trim().toUpperCase()).filter((c) => c.length >= 6).sort().join(',')
  useEffect(() => {
    if (!key || store.backend.kind !== 'supabase') return
    let live = true
    const fn = table === 'tickets' ? 'tickets_by_receipts' : 'wellbeing_by_receipts'
    void (async () => {
      try {
        const rows = await rpc<any[]>(fn, { p_receipts: key.split(',') })
        await store.all(table)
        if (live) store.merge(table, rows || [])
      } catch (e) {
        console.error('[receipts]', e)
      }
    })()
    return () => {
      live = false
    }
  }, [table, key])
}
