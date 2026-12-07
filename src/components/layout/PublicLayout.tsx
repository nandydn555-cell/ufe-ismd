import { useState } from 'react'
import { Link, NavLink, Outlet } from 'react-router'
import { Menu, X } from 'lucide-react'
import { Logo } from '@/components/ui/logo'
import { ButtonLink } from '@/components/ui/button'
import { useLang } from '@/lib/i18n'
import { useAuth } from '@/data/auth'
import { cn } from '@/lib/utils'
import { SiteFooter } from './Footer'
import { LangSwitch } from './LangSwitch'

export const PUBLIC_NAV = [
  { to: '/', mn: 'Нүүр', en: 'Home', end: true },
  { to: '/about', mn: 'Тэнхимийн тухай', en: 'Department' },
  { to: '/news', mn: 'Мэдээ мэдээлэл', en: 'News' },
  { to: '/opportunities', mn: 'Боломжууд', en: 'Opportunities' },
  { to: '/community', mn: 'Community', en: 'Community' },
  { to: '/clubs', mn: 'Клуб', en: 'Clubs' },
]

export function SiteHeader() {
  const { t, lang } = useLang()
  const { userId } = useAuth()
  const [open, setOpen] = useState(false)
  return (
    <header className="sticky top-0 z-40 border-b border-line/80 bg-white/85 pt-[env(safe-area-inset-top)] backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-[1240px] items-center justify-between gap-4 px-5">
        <Link to="/" aria-label="ISMD Student Hub">
          <Logo />
        </Link>
        <nav className="hidden items-center gap-1 lg:flex" aria-label={t('Үндсэн цэс', 'Main')}>
          {PUBLIC_NAV.map((n) => (
            <NavLink key={n.to} to={n.to} end={n.end} className={({ isActive }) => cn('rounded-chip px-3 py-2 text-sm font-medium transition-colors', isActive ? 'text-brand' : 'text-ink-2 hover:text-ink')}>
              {lang === 'en' ? n.en : n.mn}
            </NavLink>
          ))}
        </nav>
        <div className="flex items-center gap-2">
          <LangSwitch />
          {userId ? (
            <ButtonLink to="/app" size="sm">{t('Миний самбар', 'Dashboard')}</ButtonLink>
          ) : (
            <>
              <ButtonLink to="/login" variant="ghost" size="sm" className="hidden sm:inline-flex">{t('Нэвтрэх', 'Sign in')}</ButtonLink>
              <ButtonLink to="/join" size="sm">{t('Нэгдэх', 'Join')}</ButtonLink>
            </>
          )}
          <button type="button" className="grid size-9 place-items-center rounded-item text-ink-2 hover:bg-canvas lg:hidden" aria-expanded={open} aria-label={t('Цэс', 'Menu')} onClick={() => setOpen((v) => !v)}>
            {open ? <X className="size-5" /> : <Menu className="size-5" />}
          </button>
        </div>
      </div>
      {open ? (
        <nav className="border-t border-line bg-white px-3 py-2 lg:hidden" aria-label={t('Үндсэн цэс', 'Main')}>
          {PUBLIC_NAV.map((n) => (
            <NavLink key={n.to} to={n.to} end={n.end} onClick={() => setOpen(false)} className={({ isActive }) => cn('block rounded-item px-3 py-3 text-[15px] font-semibold', isActive ? 'bg-sky text-brand' : 'text-ink')}>
              {lang === 'en' ? n.en : n.mn}
            </NavLink>
          ))}
        </nav>
      ) : null}
    </header>
  )
}

/** Public pages other than the landing (which has its own hero navigation). */
export function PublicLayout() {
  return (
    <div className="flex min-h-svh flex-col">
      <SiteHeader />
      <main id="main" className="mx-auto w-full max-w-[1240px] flex-1 px-5 py-8 md:py-12">
        <Outlet />
      </main>
      <SiteFooter />
    </div>
  )
}
