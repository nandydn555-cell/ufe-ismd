import { useEffect, useMemo, useRef, useState, type ComponentType, type ReactNode } from 'react'
import { Link, Navigate, NavLink, Outlet, useLocation, useNavigate } from 'react-router'
import {
  Bell, BookOpen, BookUser, Briefcase, CalendarDays, ClipboardCheck, Coffee, FolderKanban, GraduationCap, HeartHandshake, Home, Inbox,
  LayoutDashboard, LogOut, Megaphone, Menu, MessagesSquare, Presentation, Radar, Settings, Shield, ShieldCheck, Sparkles, Sprout, TrendingUp, UserRound, X,
} from 'lucide-react'
import type { Role } from '@/types/db'
import { cn } from '@/lib/utils'
import { pickL, ROLE_L, useLang } from '@/lib/i18n'
import { relative } from '@/lib/time'
import { DEMO_ACCOUNTS, DEMO_MODE, DEMO_PASSWORD, useAuth } from '@/data/auth'
import { useLoaded } from '@/data/store'
import { markNotificationsRead } from '@/data/actions/core'
import { runReminders } from '@/data/actions/reminders'
import { sweepNeglected } from '@/data/actions/green'
import { useUnreadNotifications } from '@/hooks/data'
import { Logo } from '@/components/ui/logo'
import { Loading } from '@/components/ui/misc'
import { useToast } from '@/components/ui/toast'
import { CharacterBust } from '@/components/character/CharacterRenderer'
import { LangSwitch } from './LangSwitch'

type Item = { to: string; mn: string; en: string; icon: ComponentType<{ className?: string }>; roles?: Role[]; end?: boolean }
type Group = { mn: string; en: string; items: Item[] }

const STUDENTISH: Role[] = ['student']
const STAFF: Role[] = ['teacher', 'head', 'admin']

export const APP_NAV: Group[] = [
  {
    mn: 'Үндсэн', en: 'Main',
    items: [
      { to: '/app', mn: 'Нүүр самбар', en: 'Dashboard', icon: LayoutDashboard, end: true },
      { to: '/app/news', mn: 'Мэдээ мэдээлэл', en: 'News', icon: Megaphone },
      { to: '/app/radar', mn: 'Deadline Radar', en: 'Deadline Radar', icon: Radar },
    ],
  },
  {
    mn: 'Боломж', en: 'Opportunities',
    items: [
      { to: '/app/opportunities', mn: 'Боломжууд', en: 'Opportunity Hub', icon: Sparkles },
      { to: '/app/absd', mn: 'АБСД ба дадлага', en: 'Work-based learning', icon: Briefcase, roles: [...STUDENTISH, ...STAFF] },
      { to: '/app/review', mn: 'Өргөдөл хянах', en: 'Review applications', icon: ClipboardCheck, roles: ['org', 'admin', 'head'] },
      { to: '/app/projects', mn: 'Бичил төсөл', en: 'Micro-projects', icon: FolderKanban },
      { to: '/app/career', mn: 'Карьер', en: 'Career', icon: TrendingUp },
    ],
  },
  {
    mn: 'Нийгэмлэг', en: 'Community',
    items: [
      { to: '/app/community', mn: 'Community', en: 'Community', icon: MessagesSquare },
      { to: '/app/clubs', mn: 'Клубууд', en: 'Clubs', icon: Shield },
      { to: '/app/seminars', mn: 'Семинар', en: 'Seminars', icon: Presentation },
      { to: '/app/mentoring', mn: 'Ментор, кофе чат', en: 'Mentoring', icon: Coffee },
    ],
  },
  {
    mn: 'Хөгжил', en: 'Growth',
    items: [
      { to: '/app/portfolio', mn: 'Портфолио', en: 'Portfolio', icon: BookUser, roles: [...STUDENTISH, 'alumni'] },
      { to: '/app/green', mn: 'Ногоон найз', en: 'Green Friend', icon: Sprout, roles: [...STUDENTISH, 'admin'] },
      { to: '/app/thesis', mn: 'Диплом, дадлага', en: 'Thesis & internship', icon: BookOpen, roles: [...STUDENTISH, ...STAFF] },
      { to: '/app/faculty', mn: 'Багш нар', en: 'Faculty', icon: GraduationCap },
    ],
  },
  {
    mn: 'Дэмжлэг', en: 'Support',
    items: [
      { to: '/app/wellbeing', mn: 'Сэтгэл зүйн дэмжлэг', en: 'Wellbeing', icon: HeartHandshake },
      { to: '/app/tickets', mn: 'Санал, хүсэлт', en: 'Requests & feedback', icon: Inbox },
    ],
  },
  {
    mn: 'Удирдлага', en: 'Manage',
    items: [
      { to: '/app/verify', mn: 'Портфолио баталгаажуулах', en: 'Verify portfolios', icon: ShieldCheck, roles: ['teacher', 'head', 'admin'] },
      { to: '/app/admin', mn: 'Админ самбар', en: 'Admin dashboard', icon: CalendarDays, roles: ['admin', 'head'] },
    ],
  },
]

const visible = (it: Item, has: (...r: Role[]) => boolean) => !it.roles || has(...it.roles)

/* -------------------------------------------------------------------------- */
/* Route guards                                                                */
/* -------------------------------------------------------------------------- */
export function RequireAuth() {
  const { ready, userId, profile, roles } = useAuth()
  const loaded = useLoaded('profiles', 'user_roles')
  const loc = useLocation()
  if (!ready || (userId && !loaded)) return <Loading />
  if (!userId) return <Navigate to={`/login?next=${encodeURIComponent(loc.pathname + loc.search)}`} replace />
  if (!profile) return <Loading />
  // students finish onboarding (nickname, character, consent) before the hub
  if (!profile.onboarded && roles.includes('student')) return <Navigate to="/join" replace />
  return <AppShell />
}

export function RequireRole({ roles, children }: { roles: Role[]; children: ReactNode }) {
  const { has } = useAuth()
  const { t } = useLang()
  if (!has(...roles)) {
    return (
      <div className="mx-auto max-w-lg py-16 text-center">
        <p className="font-display text-2xl text-ink">{t('Энэ хэсэг танд нээлттэй биш', 'This area is not available to you')}</p>
        <p className="mt-2 text-sm text-muted">{t('Эрхийг зөвхөн тэнхимийн админ олгоно.', 'Access is granted by the department administrator.')}</p>
        <Link to="/app" className="mt-6 inline-block text-sm font-semibold text-brand">{t('Нүүр самбар руу буцах', 'Back to dashboard')}</Link>
      </div>
    )
  }
  return <>{children}</>
}

/* -------------------------------------------------------------------------- */
/* Shell                                                                       */
/* -------------------------------------------------------------------------- */
function AppShell() {
  const { t } = useLang()
  const [drawer, setDrawer] = useState(false)
  const loc = useLocation()
  const { userId } = useAuth()
  useEffect(() => setDrawer(false), [loc.pathname])
  // reminders and plant-care nudges run while the hub is open
  useEffect(() => {
    if (!userId) return
    const tick = () => {
      void runReminders(userId).catch(() => {})
      void sweepNeglected().catch(() => {})
    }
    tick()
    const id = window.setInterval(tick, 5 * 60_000)
    return () => clearInterval(id)
  }, [userId])
  return (
    <div className="min-h-svh bg-canvas">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-[200] focus:rounded-item focus:bg-white focus:px-4 focus:py-2 focus:shadow-lift">
        {t('Үндсэн агуулга руу шилжих', 'Skip to content')}
      </a>
      <aside className="no-print fixed inset-y-0 left-0 z-30 hidden w-[264px] flex-col border-r border-line bg-white lg:flex">
        <Sidebar />
      </aside>
      {drawer ? (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-navy/40" onClick={() => setDrawer(false)} aria-hidden />
          <aside className="absolute inset-y-0 left-0 flex w-[84%] max-w-[300px] flex-col bg-white shadow-lift animate-rise">
            <Sidebar onClose={() => setDrawer(false)} />
          </aside>
        </div>
      ) : null}
      <div className="lg:pl-[264px] print:pl-0">
        <TopBar onMenu={() => setDrawer(true)} />
        <main id="main" className="mx-auto w-full max-w-[1180px] px-4 pb-28 pt-6 md:px-8 md:pt-8 lg:pb-16 print:max-w-none print:p-0">
          <Outlet />
        </main>
      </div>
      <BottomNav onMenu={() => setDrawer(true)} />
    </div>
  )
}

function Sidebar({ onClose }: { onClose?: () => void }) {
  const { lang, t } = useLang()
  const { has } = useAuth()
  return (
    <>
      <div className="flex h-16 shrink-0 items-center justify-between border-b border-line px-5">
        <Link to="/" aria-label={t('Нийтийн нүүр хуудас', 'Public home')}>
          <Logo />
        </Link>
        {onClose ? (
          <button type="button" onClick={onClose} className="grid size-9 place-items-center rounded-item text-muted hover:bg-canvas" aria-label={t('Хаах', 'Close')}>
            <X className="size-5" />
          </button>
        ) : null}
      </div>
      <nav className="rail flex-1 overflow-y-auto px-3 py-4" aria-label={t('Модулиуд', 'Modules')}>
        {APP_NAV.map((g) => {
          const items = g.items.filter((it) => visible(it, has))
          if (!items.length) return null
          return (
            <div key={g.en} className="mb-4">
              <p className="mb-1 px-3 text-xs font-semibold text-muted">{lang === 'en' ? g.en : g.mn}</p>
              <ul className="grid gap-0.5">
                {items.map((it) => (
                  <li key={it.to}>
                    <NavLink
                      to={it.to}
                      end={it.end}
                      className={({ isActive }) =>
                        cn('flex h-9 items-center gap-3 rounded-item px-3 text-[13.5px] font-medium transition-colors', isActive ? 'bg-sky font-semibold text-royal' : 'text-ink-2 hover:bg-canvas hover:text-ink')
                      }
                    >
                      <it.icon className="size-[17px] shrink-0" />
                      {lang === 'en' ? it.en : it.mn}
                    </NavLink>
                  </li>
                ))}
              </ul>
            </div>
          )
        })}
      </nav>
      <div className="border-t border-line p-3">
        <NavLink to="/app/settings" className={({ isActive }) => cn('flex h-9 items-center gap-3 rounded-item px-3 text-[13.5px] font-medium', isActive ? 'bg-sky text-royal' : 'text-ink-2 hover:bg-canvas')}>
          <Settings className="size-[17px]" /> {t('Тохиргоо', 'Settings')}
        </NavLink>
      </div>
    </>
  )
}

function TopBar({ onMenu }: { onMenu: () => void }) {
  const { t } = useLang()
  return (
    <header className="no-print sticky top-0 z-20 flex h-[calc(4rem+env(safe-area-inset-top))] items-center justify-between gap-3 border-b border-line/80 bg-white/85 px-4 pt-[env(safe-area-inset-top)] backdrop-blur-md md:px-8">
      <div className="flex items-center gap-2">
        <button type="button" onClick={onMenu} className="grid size-9 place-items-center rounded-item text-ink-2 hover:bg-canvas lg:hidden" aria-label={t('Цэс нээх', 'Open menu')}>
          <Menu className="size-5" />
        </button>
        <Link to="/app" className="lg:hidden" aria-label="ISMD Student Hub">
          <Logo showText={false} />
        </Link>
      </div>
      <div className="flex items-center gap-2">
        <DemoSwitcher />
        <LangSwitch className="hidden sm:inline-flex" />
        <NotificationBell />
        <UserMenu />
      </div>
    </header>
  )
}

/** Demo only: switch between the seeded demo accounts. Hidden in production. */
function DemoSwitcher() {
  const { t, lang } = useLang()
  const { mode, profile, signIn } = useAuth()
  const { run } = useToast()
  const navigate = useNavigate()
  if (!DEMO_MODE || mode !== 'local') return null
  const current = DEMO_ACCOUNTS.find((a) => a.email === profile?.email)
  return (
    <label className="hidden items-center gap-2 rounded-chip bg-[#fff8db] px-2 py-1 text-[12px] font-semibold text-[#7a5a12] ring-1 ring-[#f0e2a8] md:flex">
      <span>{t('Демо данс', 'Demo account')}</span>
      <select
        className="h-6 rounded-[5px] border-0 bg-white px-1 text-[12px] font-semibold text-ink focus:ring-2 focus:ring-accent"
        value={current?.email ?? ''}
        onChange={(e) => {
          const email = e.target.value
          if (!email) return
          // Local signIn replaces the session in place, so route guards never see a signed-out gap.
          void run(async () => {
            navigate('/app')
            await signIn(email, DEMO_PASSWORD)
          })
        }}
      >
        {!current ? <option value="">{t('Таны данс', 'Your account')}</option> : null}
        {DEMO_ACCOUNTS.map((a) => (
          <option key={a.email} value={a.email}>
            {lang === 'en' ? a.en : a.mn}
          </option>
        ))}
      </select>
    </label>
  )
}

function useClickOutside(open: boolean, close: () => void) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const onDown = (e: PointerEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) close()
    }
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close()
    document.addEventListener('pointerdown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open, close])
  return ref
}

function NotificationBell() {
  const { t, lang } = useLang()
  const { userId } = useAuth()
  const items = useUnreadNotifications()
  const unread = items.filter((n) => !n.read).length
  const [open, setOpen] = useState(false)
  const ref = useClickOutside(open, () => setOpen(false))
  const navigate = useNavigate()
  const latest = useMemo(() => items.slice(0, 12), [items])
  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="relative grid size-9 place-items-center rounded-item text-ink-2 hover:bg-canvas"
        aria-label={t(`Мэдэгдэл, ${unread} уншаагүй`, `Notifications, ${unread} unread`)}
        aria-expanded={open}
      >
        <Bell className="size-[19px]" />
        {unread ? <span className="absolute right-1 top-1 grid min-w-4 place-items-center rounded-full bg-must px-1 text-xs font-bold leading-4 text-white">{unread > 9 ? '9+' : unread}</span> : null}
      </button>
      {open ? (
        <div className="absolute right-0 top-11 z-50 w-[min(92vw,380px)] overflow-hidden rounded-panel border border-line bg-white shadow-lift animate-pop">
          <div className="flex items-center justify-between border-b border-line px-4 py-3">
            <p className="text-sm font-semibold">{t('Мэдэгдэл', 'Notifications')}</p>
            {unread ? (
              <button type="button" className="text-[12.5px] font-semibold text-brand" onClick={() => userId && void markNotificationsRead(userId)}>
                {t('Бүгдийг уншсан болгох', 'Mark all read')}
              </button>
            ) : null}
          </div>
          <ul className="max-h-[60vh] overflow-y-auto">
            {latest.length === 0 ? <li className="px-4 py-8 text-center text-sm text-muted">{t('Одоогоор мэдэгдэл алга.', 'No notifications yet.')}</li> : null}
            {latest.map((n) => (
              <li key={n.id}>
                <button
                  type="button"
                  onClick={() => {
                    setOpen(false)
                    if (userId) void markNotificationsRead(userId, [n.id])
                    if (n.link.startsWith('http')) window.open(n.link, '_blank', 'noopener')
                    else if (n.link) navigate(n.link)
                  }}
                  className={cn('flex w-full gap-3 border-b border-line/70 px-4 py-3 text-left hover:bg-canvas', !n.read && 'bg-sky/40')}
                >
                  <span className={cn('mt-1.5 size-2 shrink-0 rounded-full', n.read ? 'bg-transparent' : 'bg-brand')} aria-hidden />
                  <span className="min-w-0">
                    <span className="block text-[13.5px] font-semibold leading-5 text-ink">{n.title}</span>
                    {n.body ? <span className="mt-0.5 line-clamp-2 block text-[12.5px] leading-5 text-muted">{n.body}</span> : null}
                    <span className="mt-1 block text-xs text-muted">{relative(n.created_at, lang)}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </div>
  )
}

function UserMenu() {
  const { t, lang } = useLang()
  const { profile, roles, signOut } = useAuth()
  const [open, setOpen] = useState(false)
  const ref = useClickOutside(open, () => setOpen(false))
  const navigate = useNavigate()
  if (!profile) return null
  return (
    <div className="relative" ref={ref}>
      <button type="button" onClick={() => setOpen((v) => !v)} className="flex items-center gap-2 rounded-full p-0.5 pr-2 hover:bg-canvas" aria-expanded={open} aria-label={t('Хэрэглэгчийн цэс', 'Account menu')}>
        <CharacterBust config={profile.character} className="size-8" />
        <span className="hidden max-w-[12ch] truncate text-[13px] font-semibold text-ink md:inline">@{profile.nickname || profile.full_name}</span>
      </button>
      {open ? (
        <div className="absolute right-0 top-11 z-50 w-64 overflow-hidden rounded-panel border border-line bg-white p-1.5 shadow-lift animate-pop">
          <div className="px-3 py-2.5">
            <p className="truncate text-sm font-semibold text-ink">{profile.full_name}</p>
            <p className="truncate text-[12.5px] text-muted">{roles.map((r) => pickL(ROLE_L, r, lang)).join(', ')}</p>
          </div>
          <div className="my-1 h-px bg-line" />
          {[
            { to: '/app/settings', icon: UserRound, label: t('Профайл, нууцлал', 'Profile & privacy') },
            { to: '/app/settings/character', icon: Sparkles, label: t('Дүрээ засах', 'Edit character') },
            { to: '/', icon: Home, label: t('Нийтийн нүүр хуудас', 'Public home') },
          ].map((x) => (
            <Link key={x.to} to={x.to} onClick={() => setOpen(false)} className="flex h-9 items-center gap-3 rounded-item px-3 text-[13.5px] font-medium text-ink-2 hover:bg-canvas">
              <x.icon className="size-4" /> {x.label}
            </Link>
          ))}
          <LangSwitch className="mx-3 my-1.5 sm:hidden" />
          <button
            type="button"
            onClick={async () => {
              await signOut()
              navigate('/')
            }}
            className="flex h-9 w-full items-center gap-3 rounded-item px-3 text-[13.5px] font-medium text-must hover:bg-must-bg"
          >
            <LogOut className="size-4" /> {t('Гарах', 'Sign out')}
          </button>
        </div>
      ) : null}
    </div>
  )
}

function BottomNav({ onMenu }: { onMenu: () => void }) {
  const { t } = useLang()
  const items = [
    { to: '/app', icon: LayoutDashboard, label: t('Нүүр', 'Home'), end: true },
    { to: '/app/news', icon: Megaphone, label: t('Мэдээ', 'News') },
    { to: '/app/opportunities', icon: Sparkles, label: t('Боломж', 'Opps') },
    { to: '/app/community', icon: MessagesSquare, label: 'Community' },
  ]
  return (
    <nav className="no-print fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-line bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden" aria-label={t('Доод цэс', 'Bottom navigation')}>
      {items.map((it) => (
        <NavLink key={it.to} to={it.to} end={it.end} className={({ isActive }) => cn('flex h-14 flex-col items-center justify-center gap-0.5 text-xs font-semibold', isActive ? 'text-brand' : 'text-muted')}>
          <it.icon className="size-5" />
          {it.label}
        </NavLink>
      ))}
      <button type="button" onClick={onMenu} className="flex h-14 flex-col items-center justify-center gap-0.5 text-xs font-semibold text-muted">
        <Menu className="size-5" />
        {t('Бусад', 'More')}
      </button>
    </nav>
  )
}
