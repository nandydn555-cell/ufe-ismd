import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { Bookmark, BookmarkCheck, Megaphone, Paperclip, Pin, Plus, Search } from 'lucide-react'
import type { Announcement, AnnouncementCategory, Priority } from '@/types/db'
import { ANN_CAT_L, pickL, PRIORITY_L, useLang } from '@/lib/i18n'
import { fmtDate } from '@/lib/time'
import { cn, pct } from '@/lib/utils'
import { useAuth } from '@/data/auth'
import { useTable } from '@/data/store'
import { isTargeted, toggleBookmark } from '@/data/actions/news'
import { Button } from '@/components/ui/button'
import { Input, Select } from '@/components/ui/form'
import { Badge, Empty, PageHeader, Tabs } from '@/components/ui/misc'
import { useToast } from '@/components/ui/toast'
import { AnnouncementEditor } from './AnnouncementEditor'
import { Countdown, LoginPrompt, PriorityBadge, useBase } from '../shared'

type View = 'all' | 'unread' | 'mandatory' | 'saved' | 'drafts'
const CATS: AnnouncementCategory[] = ['general', 'notice', 'course', 'practice', 'absd', 'thesis', 'seminar', 'scholarship', 'club']

export default function News() {
  const { t, lang } = useLang()
  const base = useBase()
  const { userId, profile, isStaff } = useAuth()
  const anns = useTable('announcements')
  const reads = useTable('announcement_reads')
  const bookmarks = useTable('bookmarks')
  const profiles = useTable('profiles')
  const roles = useTable('user_roles')
  const { run } = useToast()
  const [q, setQ] = useState('')
  const [cat, setCat] = useState<AnnouncementCategory | ''>('')
  const [prio, setPrio] = useState<Priority | ''>('')
  const [params] = useSearchParams()
  const [view, setView] = useState<View>(() => (params.get('filter') === 'must' ? 'mandatory' : 'all'))
  const [editor, setEditor] = useState(() => params.get('compose') === '1' && isStaff)

  const signedIn = !!userId && base === '/app'
  const myReads = useMemo(() => new Map(reads.filter((r) => r.user_id === userId).map((r) => [r.announcement_id, r])), [reads, userId])
  const saved = useMemo(() => new Set(bookmarks.filter((b) => b.user_id === userId && b.kind === 'announcement').map((b) => b.ref_id)), [bookmarks, userId])

  const visible = useMemo(() => {
    return anns
      .filter((a) => (a.status === 'published' ? (signedIn ? isStaff || isTargeted(a, profile) : isTargeted(a, null)) : signedIn && isStaff && view === 'drafts'))
      .sort((a, b) => Number(b.pinned) - Number(a.pinned) || (b.published_at || b.created_at).localeCompare(a.published_at || a.created_at))
  }, [anns, signedIn, isStaff, profile, view])

  const list = useMemo(() => {
    const s = q.trim().toLowerCase()
    return visible.filter((a) => {
      if (view === 'drafts') return a.status === 'draft'
      if (a.status !== 'published') return false
      if (cat && a.category !== cat) return false
      if (prio && a.priority !== prio) return false
      if (view === 'unread' && myReads.has(a.id)) return false
      if (view === 'mandatory' && !(a.priority === 'mandatory' && !myReads.get(a.id)?.acknowledged_at)) return false
      if (view === 'saved' && !saved.has(a.id)) return false
      if (s && !(a.title.toLowerCase().includes(s) || a.body.toLowerCase().includes(s))) return false
      return true
    })
  }, [visible, q, cat, prio, view, myReads, saved])

  /* reach analytics for staff (FR-12) */
  const students = useMemo(() => {
    const ids = new Set(roles.filter((r) => r.role === 'student').map((r) => r.user_id))
    return profiles.filter((p) => ids.has(p.id))
  }, [roles, profiles])
  const reach = (a: Announcement) => {
    const target = students.filter((p) => isTargeted(a, p))
    const ids = new Set(target.map((p) => p.id))
    const r = reads.filter((x) => x.announcement_id === a.id && ids.has(x.user_id))
    return { n: target.length, read: r.length, ack: r.filter((x) => x.acknowledged_at).length }
  }

  const pendingMust = signedIn && !isStaff ? visible.filter((a) => a.status === 'published' && a.priority === 'mandatory' && !myReads.get(a.id)?.acknowledged_at).length : 0
  const unread = signedIn ? visible.filter((a) => a.status === 'published' && !myReads.has(a.id)).length : 0

  return (
    <div>
      <PageHeader
        title={t('Мэдээ мэдээлэл', 'News & notices')}
        description={t('Тэнхимийн албан ёсны мэдээ, зар. Танд хамаатай мэдээ л харагдана.', 'Official department news and notices — targeted to you.')}
        actions={
          signedIn && isStaff ? (
            <Button onClick={() => setEditor(true)}>
              <Plus aria-hidden /> {t('Мэдээ нийтлэх', 'New announcement')}
            </Button>
          ) : null
        }
      />
      {!signedIn ? <LoginPrompt text={t('Танд зориулсан (курс, хөтөлбөрөөр) мэдээ, “Ойлголоо” баталгаа, сануулгыг харахын тулд нэвтэрнэ үү.', 'Sign in to see notices targeted to your year and programme, confirm them and set reminders.')} /> : null}
      {pendingMust ? (
        <button type="button" onClick={() => setView('mandatory')} className="mb-5 flex w-full items-center gap-3 rounded-panel border border-[#f7c6cf] bg-must-bg px-4 py-3 text-left text-sm text-must">
          <Megaphone className="size-5 shrink-0" aria-hidden />
          <span>
            <b>{t(`${pendingMust} заавал мэдээ`, `${pendingMust} mandatory notice(s)`)}</b> {t('“Ойлголоо” гэж баталгаажуулаагүй байна.', 'still need your “Got it”.')}
          </span>
        </button>
      ) : null}

      {signedIn ? (
        <Tabs<View>
          className="mb-4"
          value={view}
          onChange={setView}
          tabs={[
            { value: 'all', label: t('Бүгд', 'All') },
            { value: 'unread', label: t('Уншаагүй', 'Unread'), count: unread },
            { value: 'mandatory', label: t('Баталгаажуулах', 'To confirm'), count: pendingMust },
            { value: 'saved', label: t('Хадгалсан', 'Saved') },
            ...(isStaff ? [{ value: 'drafts' as View, label: t('Ноорог', 'Drafts') }] : []),
          ]}
        />
      ) : null}

      <div className="mb-5 mt-4 grid gap-2 sm:grid-cols-[1fr_200px_180px]">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
          <Input className="pl-9" placeholder={t('Хайх…', 'Search…')} value={q} onChange={(e) => setQ(e.target.value)} aria-label={t('Мэдээ хайх', 'Search news')} />
        </div>
        <Select value={cat} onChange={(e) => setCat(e.target.value as AnnouncementCategory | '')} aria-label={t('Ангилал', 'Category')}>
          <option value="">{t('Бүх ангилал', 'All categories')}</option>
          {CATS.map((c) => (
            <option key={c} value={c}>{pickL(ANN_CAT_L, c, lang)}</option>
          ))}
        </Select>
        <Select value={prio} onChange={(e) => setPrio(e.target.value as Priority | '')} aria-label={t('Ач холбогдол', 'Priority')}>
          <option value="">{t('Бүх зэрэглэл', 'Any priority')}</option>
          {(['mandatory', 'important', 'info'] as Priority[]).map((p) => (
            <option key={p} value={p}>{pickL(PRIORITY_L, p, lang)}</option>
          ))}
        </Select>
      </div>

      {list.length === 0 ? (
        <Empty icon={<Megaphone />} title={t('Мэдээ олдсонгүй', 'No announcements found')}>
          {t('Шүүлтүүрээ өөрчилж үзнэ үү.', 'Try changing the filters.')}
        </Empty>
      ) : (
        <ul className="divide-y divide-line overflow-hidden rounded-panel border border-line bg-white shadow-soft">
          {list.map((a) => {
            const r = myReads.get(a.id)
            const isUnread = signedIn && !r && a.status === 'published'
            const st = signedIn && isStaff ? reach(a) : null
            return (
              <li key={a.id} className={cn('relative', isUnread && 'bg-sky/30')}>
                <div className="flex gap-4 px-4 py-4 md:px-5">
                  <span className={cn('mt-2 size-2 shrink-0 rounded-full', isUnread ? 'bg-brand' : 'bg-transparent')} aria-hidden />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      {a.pinned ? <Pin className="size-3.5 text-brand" aria-label={t('Бэхэлсэн', 'Pinned')} /> : null}
                      <PriorityBadge p={a.priority} />
                      <Badge>{pickL(ANN_CAT_L, a.category, lang)}</Badge>
                      {a.status === 'draft' ? <Badge tone="warn">{t('Ноорог', 'Draft')}</Badge> : null}
                      {a.deadline ? <Countdown iso={a.deadline} /> : null}
                      {a.is_demo ? <Badge tone="demo">{t('Жишээ', 'Sample')}</Badge> : null}
                    </div>
                    <Link to={`${base}/news/${a.id}`} className="mt-1.5 block text-[16px] font-semibold leading-6 text-ink after:absolute after:inset-0 hover:text-brand">
                      {a.title}
                    </Link>
                    <p className="mt-1 line-clamp-2 text-[14px] leading-6 text-muted">{a.body}</p>
                    <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[12.5px] text-muted">
                      <span>{fmtDate(a.published_at || a.created_at, lang)}</span>
                      {a.attachments.length ? (
                        <span className="inline-flex items-center gap-1">
                          <Paperclip className="size-3.5" aria-hidden /> {a.attachments.length}
                        </span>
                      ) : null}
                      {a.priority === 'mandatory' && r?.acknowledged_at ? <span className="font-semibold text-leaf">✓ {t('Ойлголоо', 'Confirmed')}</span> : null}
                      {st ? (
                        <span className="font-medium text-ink-2">
                          {t('Уншсан', 'Read')} {pct(st.read, st.n)}% · {a.priority === 'mandatory' ? `${t('Ойлголоо', 'Confirmed')} ${pct(st.ack, st.n)}% · ` : ''}
                          {st.n} {t('оюутан', 'students')}
                        </span>
                      ) : null}
                    </div>
                  </div>
                  {signedIn ? (
                    <button
                      type="button"
                      className="relative z-10 grid size-9 shrink-0 place-items-center rounded-item text-muted hover:bg-canvas hover:text-brand"
                      aria-pressed={saved.has(a.id)}
                      aria-label={saved.has(a.id) ? t('Хадгалснаас хасах', 'Remove bookmark') : t('Хадгалах', 'Bookmark')}
                      onClick={() => void run(() => toggleBookmark(userId!, 'announcement', a.id))}
                    >
                      {saved.has(a.id) ? <BookmarkCheck className="size-[18px] text-brand" /> : <Bookmark className="size-[18px]" />}
                    </button>
                  ) : null}
                </div>
              </li>
            )
          })}
        </ul>
      )}
      {editor ? <AnnouncementEditor open={editor} onClose={() => setEditor(false)} /> : null}
    </div>
  )
}
