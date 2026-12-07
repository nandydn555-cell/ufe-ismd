import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import { BellRing, Bookmark, BookmarkCheck, CalendarPlus, Check, Download, Pencil, Pin, Trash } from 'lucide-react'
import { ANN_CAT_L, pickL, useLang } from '@/lib/i18n'
import { fmtDateTime, toIcs } from '@/lib/time'
import { download, pct, toCsv } from '@/lib/utils'
import { useAuth } from '@/data/auth'
import { useTable } from '@/data/store'
import { acknowledge, deleteAnnouncement, isTargeted, markRead, setReminder, togglePin, toggleBookmark } from '@/data/actions/news'
import { useActor, useProfileMap } from '@/hooks/data'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { ChipSelect } from '@/components/ui/form'
import { Badge, Dialog, Empty, Progress } from '@/components/ui/misc'
import { useToast } from '@/components/ui/toast'
import { AnnouncementEditor } from './AnnouncementEditor'
import { Author, BackLink, Countdown, FileList, LoginPrompt, PriorityBadge, RichText, useBase } from '../shared'

const OFFSETS = [10080, 1440, 180, 60] // 7 days, 1 day, 3 h, 1 h

export default function NewsDetail() {
  const { id } = useParams()
  const { t, lang } = useLang()
  const base = useBase()
  const navigate = useNavigate()
  const { userId, profile, isStaff } = useAuth()
  const actor = useActor()
  const anns = useTable('announcements')
  const reads = useTable('announcement_reads')
  const bookmarks = useTable('bookmarks')
  const reminders = useTable('reminders')
  const roles = useTable('user_roles')
  const profiles = useTable('profiles')
  const pmap = useProfileMap()
  const { run } = useToast()
  const [edit, setEdit] = useState(false)
  const [confirmDel, setConfirmDel] = useState(false)
  const a = anns.find((x) => x.id === id)
  const signedIn = !!userId && base === '/app'
  const canSee = a && (a.status === 'published' ? (signedIn ? isStaff || isTargeted(a, profile) : isTargeted(a, null)) : signedIn && isStaff)

  useEffect(() => {
    if (signedIn && a && a.status === 'published' && canSee) void markRead(userId!, a.id)
  }, [signedIn, a, canSee, userId])

  const mine = reads.find((r) => r.user_id === userId && r.announcement_id === id)
  const saved = bookmarks.some((b) => b.user_id === userId && b.kind === 'announcement' && b.ref_id === id)
  const rem = reminders.find((r) => r.user_id === userId && r.source === 'announcement:' + id)

  const stats = useMemo(() => {
    if (!a || !isStaff) return null
    const studentIds = new Set(roles.filter((r) => r.role === 'student').map((r) => r.user_id))
    const target = profiles.filter((p) => studentIds.has(p.id) && isTargeted(a, p))
    const rmap = new Map(reads.filter((r) => r.announcement_id === a.id).map((r) => [r.user_id, r]))
    const read = target.filter((p) => rmap.has(p.id))
    const ack = target.filter((p) => rmap.get(p.id)?.acknowledged_at)
    return { target, read, ack, missing: target.filter((p) => !(a.priority === 'mandatory' ? rmap.get(p.id)?.acknowledged_at : rmap.has(p.id))) }
  }, [a, isStaff, roles, profiles, reads])

  if (!a || !canSee) {
    return (
      <Empty title={t('Мэдээ олдсонгүй', 'Announcement not found')} action={<Button variant="secondary" onClick={() => navigate(`${base}/news`)}>{t('Бүх мэдээ', 'All news')}</Button>}>
        {t('Устгагдсан, эсвэл танд хамааралгүй мэдээ байж магадгүй.', 'It may have been removed or is not targeted to you.')}
      </Empty>
    )
  }

  return (
    <div className="mx-auto max-w-3xl">
      <BackLink to={`${base}/news`}>{t('Мэдээ мэдээлэл', 'News')}</BackLink>
      <article>
        <div className="flex flex-wrap items-center gap-1.5">
          {a.pinned ? <Pin className="size-3.5 text-brand" aria-hidden /> : null}
          <PriorityBadge p={a.priority} />
          <Badge>{pickL(ANN_CAT_L, a.category, lang)}</Badge>
          {a.status === 'draft' ? <Badge tone="warn">{t('Ноорог', 'Draft')}</Badge> : null}
          {a.is_demo ? <Badge tone="demo">{t('Жишээ', 'Sample')}</Badge> : null}
        </div>
        <h1 className="mt-3 font-display text-[30px] leading-tight tracking-[-0.015em] text-ink md:text-[38px]">{a.title}</h1>
        <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-[13px] text-muted">
          <Author p={pmap.get(a.author_id)} sub={fmtDateTime(a.published_at || a.created_at, lang)} />
          {a.audience_years.length || a.audience_programs.length ? (
            <span>
              {t('Хамрах хүрээ', 'Audience')}: {[a.audience_years.map((y) => t(`${y}-р курс`, `Y${y}`)).join(', '), a.audience_programs.join(', ')].filter(Boolean).join(' · ')}
            </span>
          ) : (
            <span>{t('Бүх оюутанд', 'All students')}</span>
          )}
        </div>

        {a.deadline ? (
          <Card className="mt-6 flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-[12.5px] font-semibold text-muted">{t('Эцсийн хугацаа', 'Deadline')}</p>
              <p className="mt-0.5 text-[15px] font-semibold text-ink">{fmtDateTime(a.deadline, lang)} <span className="text-[12.5px] font-normal text-muted">(UB)</span></p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Countdown iso={a.deadline} />
              <Button size="sm" variant="secondary" onClick={() => download(`ismd-${a.id}.ics`, toIcs([{ uid: a.id, title: a.title, start: a.deadline!, description: a.body.slice(0, 300), url: location.origin + '/app/news/' + a.id }]), 'text/calendar;charset=utf-8')}>
                <CalendarPlus aria-hidden /> {t('Календарт нэмэх', 'Add to calendar')}
              </Button>
            </div>
          </Card>
        ) : null}

        <RichText text={a.body} className="mt-6" />
        {a.attachments.length ? (
          <div className="mt-6">
            <p className="mb-2 text-[13px] font-semibold text-ink-2">{t('Хавсралт', 'Attachments')}</p>
            <FileList files={a.attachments} />
          </div>
        ) : null}
      </article>

      {!signedIn ? (
        <div className="mt-8">
          <LoginPrompt />
        </div>
      ) : (
        <div className="mt-8 grid gap-4">
          <div className="flex flex-wrap gap-2">
            {a.priority === 'mandatory' && !isStaff ? (
              mine?.acknowledged_at ? (
                <Badge tone="leaf" className="h-10 px-4 text-sm">
                  <Check aria-hidden /> {t('Ойлголоо', 'Confirmed')} · {fmtDateTime(mine.acknowledged_at, lang)}
                </Badge>
              ) : (
                <Button size="lg" onClick={() => void run(() => acknowledge(userId!, a.id), t('Баталгаажууллаа', 'Confirmed'))}>
                  <Check aria-hidden /> {t('Ойлголоо', 'Got it')}
                </Button>
              )
            ) : null}
            <Button variant="secondary" onClick={() => void run(() => toggleBookmark(userId!, 'announcement', a.id))} aria-pressed={saved}>
              {saved ? <BookmarkCheck aria-hidden /> : <Bookmark aria-hidden />} {saved ? t('Хадгалсан', 'Saved') : t('Хадгалах', 'Save')}
            </Button>
            {isStaff && actor ? (
              <>
                <Button variant="secondary" onClick={() => setEdit(true)}>
                  <Pencil aria-hidden /> {t('Засах', 'Edit')}
                </Button>
                <Button variant="secondary" onClick={() => void run(() => togglePin(actor, a))}>
                  <Pin aria-hidden /> {a.pinned ? t('Бэхэлгээ авах', 'Unpin') : t('Бэхлэх', 'Pin')}
                </Button>
                <Button variant="danger-soft" onClick={() => setConfirmDel(true)}>
                  <Trash aria-hidden /> {t('Устгах', 'Delete')}
                </Button>
              </>
            ) : null}
          </div>

          {a.deadline && !isStaff ? (
            <Card className="p-4">
              <p className="flex items-center gap-2 text-sm font-semibold text-ink">
                <BellRing className="size-4 text-brand" aria-hidden /> {t('Надад сануулах', 'Remind me')}
              </p>
              <p className="mt-1 text-[12.5px] text-muted">{t('Сануулга нь самбар ба мэдэгдлийн хэсэгт гарна.', 'Reminders appear on your dashboard and in notifications.')}</p>
              <div className="mt-3">
                <ChipSelect
                  options={OFFSETS}
                  value={rem && !rem.muted ? rem.offsets_min : []}
                  onChange={(v) => void run(() => setReminder(userId!, 'announcement:' + a.id, v, v.length === 0))}
                  render={(m) => (m >= 1440 ? t(`${m / 1440} өдрийн өмнө`, `${m / 1440} day(s) before`) : t(`${m / 60} цагийн өмнө`, `${m / 60} h before`))}
                />
              </div>
            </Card>
          ) : null}

          {stats ? (
            <Card className="p-5">
              <div className="flex items-center justify-between gap-3">
                <p className="text-sm font-semibold text-ink">{t('Хүрэлт', 'Reach')}</p>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => download(`ismd-${a.id}-pending.csv`, toCsv(stats.missing.map((p) => ({ nickname: p.nickname, full_name: p.full_name, email: p.email, year: p.year, program: p.program }))), 'text/csv;charset=utf-8')}
                  disabled={!stats.missing.length}
                >
                  <Download aria-hidden /> {t('Хүлээгдэж буй жагсаалт (CSV)', 'Pending list (CSV)')}
                </Button>
              </div>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <div>
                  <div className="flex justify-between text-[13px]"><span className="text-muted">{t('Уншсан', 'Read')}</span><b>{stats.read.length}/{stats.target.length}</b></div>
                  <Progress value={pct(stats.read.length, stats.target.length)} className="mt-1.5" />
                </div>
                {a.priority === 'mandatory' ? (
                  <div>
                    <div className="flex justify-between text-[13px]"><span className="text-muted">{t('Ойлголоо', 'Confirmed')}</span><b>{stats.ack.length}/{stats.target.length}</b></div>
                    <Progress value={pct(stats.ack.length, stats.target.length)} tone="leaf" className="mt-1.5" />
                  </div>
                ) : null}
              </div>
            </Card>
          ) : null}
        </div>
      )}

      {edit ? <AnnouncementEditor open={edit} onClose={() => setEdit(false)} initial={a} /> : null}
      <Dialog
        open={confirmDel}
        onClose={() => setConfirmDel(false)}
        size="sm"
        title={t('Мэдээг устгах уу?', 'Delete this announcement?')}
        description={t('Уншсан, баталгаажуулсан бүртгэл хамт устна. Буцаах боломжгүй.', 'Read and confirmation records are removed too. This cannot be undone.')}
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirmDel(false)}>{t('Болих', 'Cancel')}</Button>
            <Button
              variant="danger"
              onClick={async () => {
                const ok = await run(async () => {
                  await deleteAnnouncement(actor!, a.id)
                  return true
                }, t('Устгагдлаа', 'Deleted'))
                if (ok) navigate(`${base}/news`)
              }}
            >
              {t('Устгах', 'Delete')}
            </Button>
          </>
        }
      />
    </div>
  )
}
