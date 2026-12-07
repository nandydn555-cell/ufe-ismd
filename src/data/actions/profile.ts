import type { Profile } from '@/types/db'
import { store } from '../store'
import { PermissionError, requireRole, type Actor } from './core'
import { normalizeCharacter, type CharacterConfig } from '@/components/character/types'
import { validateNickname } from '@/lib/moderation'
import { download } from '@/lib/utils'

/* Profile, nickname, character and consent (FR-01, NFR-09, NFR-10). */

type Editable = Partial<Pick<Profile,
  'full_name' | 'year' | 'program' | 'group_name' | 'interests' | 'skills' | 'career_goals' | 'preferred_opps' | 'clubs' |
  'notify' | 'public_crowd' | 'share' | 'portfolio_public' | 'talent_visible' | 'completed_courses' | 'onboarded'>>

export async function updateMyProfile(actor: Actor, patch: Editable) {
  requireRole(actor)
  // a student cannot touch role, org or demo flags through this path
  return store.update('profiles', actor.id, patch)
}

export function nicknameTaken(profiles: Profile[], nick: string, selfId?: string) {
  const n = nick.trim().toLowerCase()
  return profiles.some((p) => p.id !== selfId && p.nickname.toLowerCase() === n)
}

export async function setNickname(actor: Actor, nick: string) {
  const profiles = await store.all('profiles')
  const v = validateNickname(nick, (n) => nicknameTaken(profiles, n, actor.id))
  if (!v.ok) throw new Error(v.mn)
  return store.update('profiles', actor.id, { nickname: nick.trim() })
}

export async function saveCharacter(actor: Actor, config: CharacterConfig) {
  requireRole(actor)
  return store.update('profiles', actor.id, { character: normalizeCharacter(config) })
}

/** Public crowd shape — the only fields the landing page ever sees. */
export interface CrowdMember {
  id: string // public id
  nickname: string
  character: CharacterConfig
  year: number | null
  program: string | null
  skills: string[]
  interests: string[]
  joined_at: string
  is_demo: boolean
  self: boolean
}

export function toCrowd(p: Profile, selfId: string | null): CrowdMember {
  return {
    id: p.public_id,
    nickname: p.nickname,
    character: p.character,
    year: p.share.year && p.year > 0 ? p.year : null,
    program: p.share.program ? p.program : null,
    skills: p.share.skills ? p.skills.slice(0, 5) : [],
    interests: p.share.interests ? p.interests.slice(0, 4) : [],
    joined_at: p.created_at,
    is_demo: p.is_demo,
    self: p.id === selfId,
  }
}

export async function exportMyData(actor: Actor) {
  requireRole(actor)
  const tables = ['profiles', 'announcement_reads', 'bookmarks', 'saved_opportunities', 'applications', 'posts', 'comments', 'portfolio_items', 'certificates', 'watering_logs', 'seminar_registrations', 'mentor_bookings', 'mood_checkins', 'counseling_appointments', 'tickets'] as const
  const out: Record<string, unknown[]> = {}
  for (const t of tables) {
    const rows = (await store.all(t)) as any[]
    out[t] = rows.filter((r) => r.id === actor.id || r.user_id === actor.id || r.author_id === actor.id || r.applicant_id === actor.id || r.student_id === actor.id)
  }
  download(`ismd-my-data-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(out, null, 2), 'application/json')
}

/** NFR-10 delete request: removes public traces immediately, account data on admin confirmation. */
export async function deleteMyAccount(actor: Actor) {
  requireRole(actor)
  if (actor.roles.includes('admin')) throw new PermissionError('Админ бүртгэлийг энд устгах боломжгүй.')
  await store.update('profiles', actor.id, { public_crowd: false, portfolio_public: false, talent_visible: false, nickname: 'deleted_' + actor.id.slice(0, 6), full_name: '—', email: '' })
  for (const p of (await store.all('posts')).filter((x) => x.author_id === actor.id)) await store.update('posts', p.id, { hidden: true })
  const users = await store.all('auth_users')
  const u = users.find((x) => x.id === actor.id)
  if (u) await store.remove('auth_users', u.id)
}
