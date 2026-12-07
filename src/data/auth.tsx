import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { Profile, Role } from '@/types/db'
import { STAFF_ROLES } from '@/types/db'
import { store, useTable } from './store'
import { supabase, supabaseConfigured } from './supabase-backend'
import { DEFAULT_CHARACTER } from '@/components/character/types'
import { nowIso, shortCode } from '@/lib/utils'

/* Authentication.
   Demo mode: accounts live in this browser (auth_users table) with
   PBKDF2-hashed passwords and an 8-hour idle session. It is labelled as
   demo everywhere it appears — it is not university SSO.
   Supabase mode: Supabase Auth (email + password); a database trigger
   creates the profile and the default "student" role. Roles are only ever
   granted by an administrator — never chosen at sign-up. */

const SESSION_KEY = 'ismd:session'
const IDLE_MS = 8 * 3600 * 1000

interface Session { user_id: string; at: number }

async function hashPassword(password: string, salt: string) {
  const enc = new TextEncoder()
  const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits'])
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: enc.encode(salt), iterations: 120_000, hash: 'SHA-256' }, key, 256)
  return Array.from(new Uint8Array(bits), (b) => b.toString(16).padStart(2, '0')).join('')
}
export { hashPassword }

export interface SignUpInput {
  email: string
  password: string
  full_name: string
  year: number
  program: string
}

interface AuthCtx {
  ready: boolean
  userId: string | null
  profile: Profile | null
  roles: Role[]
  has: (...r: Role[]) => boolean
  isStaff: boolean
  signIn: (email: string, password: string) => Promise<void>
  signUp: (input: SignUpInput) => Promise<string>
  signOut: () => Promise<void>
  mode: 'local' | 'supabase'
}

const Ctx = createContext<AuthCtx | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [userId, setUserId] = useState<string | null>(null)
  const [ready, setReady] = useState(false)
  const profiles = useTable('profiles')
  const roleRows = useTable('user_roles')

  // restore session
  useEffect(() => {
    if (supabaseConfigured && supabase) {
      supabase.auth.getSession().then(({ data }) => {
        setUserId(data.session?.user.id ?? null)
        setReady(true)
      })
      const { data } = supabase.auth.onAuthStateChange((_e, s) => setUserId(s?.user.id ?? null))
      return () => data.subscription.unsubscribe()
    }
    try {
      const s: Session | null = JSON.parse(localStorage.getItem(SESSION_KEY) || 'null')
      if (s && Date.now() - s.at < IDLE_MS) setUserId(s.user_id)
      else localStorage.removeItem(SESSION_KEY)
    } catch {
      localStorage.removeItem(SESSION_KEY)
    }
    setReady(true)
    const onStorage = (e: StorageEvent) => {
      if (e.key !== SESSION_KEY) return
      try {
        const s: Session | null = JSON.parse(e.newValue || 'null')
        setUserId(s?.user_id ?? null)
      } catch {
        setUserId(null)
      }
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  // sliding idle timeout (demo)
  useEffect(() => {
    if (supabaseConfigured || !userId) return
    const touch = () => localStorage.setItem(SESSION_KEY, JSON.stringify({ user_id: userId, at: Date.now() }))
    touch()
    const id = window.setInterval(() => {
      const s: Session | null = JSON.parse(localStorage.getItem(SESSION_KEY) || 'null')
      if (!s || Date.now() - s.at > IDLE_MS) {
        localStorage.removeItem(SESSION_KEY)
        setUserId(null)
      }
    }, 60_000)
    window.addEventListener('pointerdown', touch)
    return () => {
      clearInterval(id)
      window.removeEventListener('pointerdown', touch)
    }
  }, [userId])

  const profile = useMemo(() => profiles.find((p) => p.id === userId) ?? null, [profiles, userId])
  const roles = useMemo<Role[]>(() => (userId ? Array.from(new Set(roleRows.filter((r) => r.user_id === userId).map((r) => r.role))) : []), [roleRows, userId])

  // last-active tracking (for the "active users" metric)
  useEffect(() => {
    if (!profile) return
    const last = new Date(profile.last_active_at || 0).getTime()
    if (Date.now() - last > 10 * 60_000) void store.update('profiles', profile.id, { last_active_at: nowIso() }).catch(() => {})
  }, [profile])

  const signIn = useCallback(async (email: string, password: string) => {
    const e = email.trim().toLowerCase()
    if (supabaseConfigured && supabase) {
      const { error } = await supabase.auth.signInWithPassword({ email: e, password })
      if (error) throw new Error(error.message === 'Invalid login credentials' ? 'Имэйл эсвэл нууц үг буруу байна.' : error.message)
      return
    }
    const users = await store.all('auth_users')
    const u = users.find((x) => x.email === e)
    if (!u || (await hashPassword(password, u.salt)) !== u.password_hash) throw new Error('Имэйл эсвэл нууц үг буруу байна.')
    localStorage.setItem(SESSION_KEY, JSON.stringify({ user_id: u.id, at: Date.now() }))
    setUserId(u.id)
  }, [])

  const signUp = useCallback(async (input: SignUpInput) => {
    const email = input.email.trim().toLowerCase()
    if (supabaseConfigured && supabase) {
      const { data, error } = await supabase.auth.signUp({
        email,
        password: input.password,
        options: { data: { full_name: input.full_name, year: input.year, program: input.program } },
      })
      if (error) throw error
      if (!data.session) throw new Error('Имэйлээ баталгаажуулсны дараа нэвтэрнэ үү.')
      return data.user!.id
    }
    const users = await store.all('auth_users')
    if (users.some((u) => u.email === email)) throw new Error('Энэ имэйлээр бүртгэл үүссэн байна. Нэвтэрч орно уу.')
    const salt = shortCode(16)
    const user = await store.insert('auth_users', { email, salt, password_hash: await hashPassword(input.password, salt) })
    await store.insert('profiles', {
      id: user.id,
      public_id: shortCode(10).toLowerCase(),
      email,
      full_name: input.full_name.trim(),
      nickname: '',
      year: input.year,
      program: input.program,
      group_name: '',
      character: DEFAULT_CHARACTER,
      interests: [],
      skills: [],
      career_goals: [],
      preferred_opps: [],
      clubs: [],
      notify: { inapp: true, email: true, telegram: false, digest: true },
      public_crowd: false,
      share: { year: true, program: true, skills: true, interests: false },
      portfolio_public: false,
      talent_visible: false,
      completed_courses: [],
      org_id: null,
      status: 'active',
      is_demo: false,
      last_active_at: nowIso(),
      onboarded: false,
    })
    await store.insert('user_roles', { user_id: user.id, role: 'student', granted_by: null })
    localStorage.setItem(SESSION_KEY, JSON.stringify({ user_id: user.id, at: Date.now() }))
    setUserId(user.id)
    return user.id
  }, [])

  const signOut = useCallback(async () => {
    if (supabaseConfigured && supabase) await supabase.auth.signOut()
    localStorage.removeItem(SESSION_KEY)
    setUserId(null)
  }, [])

  const value = useMemo<AuthCtx>(
    () => ({
      ready,
      userId,
      profile,
      roles,
      has: (...r) => r.some((x) => roles.includes(x)),
      isStaff: roles.some((r) => STAFF_ROLES.includes(r)),
      signIn,
      signUp,
      signOut,
      mode: supabaseConfigured ? 'supabase' : 'local',
    }),
    [ready, userId, profile, roles, signIn, signUp, signOut],
  )
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}

export function useAuth() {
  const c = useContext(Ctx)
  if (!c) throw new Error('useAuth outside AuthProvider')
  return c
}

export const DEMO_MODE = import.meta.env.VITE_DEMO_MODE !== 'false'
export const DEMO_PASSWORD = 'demo1234'
export const DEMO_ACCOUNTS: { role: Role; email: string; mn: string; en: string }[] = [
  { role: 'student', email: 'demo.student@ufe.edu.mn', mn: 'Оюутан', en: 'Student' },
  { role: 'teacher', email: 'demo.teacher@ufe.edu.mn', mn: 'Багш', en: 'Teacher' },
  { role: 'head', email: 'demo.head@ufe.edu.mn', mn: 'Эрхлэгч', en: 'Dept. head' },
  { role: 'admin', email: 'demo.admin@ufe.edu.mn', mn: 'Админ', en: 'Admin' },
  { role: 'org', email: 'demo.org@ufe.edu.mn', mn: 'Байгууллага', en: 'Organization' },
  { role: 'alumni', email: 'demo.alumni@ufe.edu.mn', mn: 'Төгсөгч', en: 'Alumni' },
  { role: 'counselor', email: 'demo.counselor@ufe.edu.mn', mn: 'Зөвлөх', en: 'Counselor' },
]
