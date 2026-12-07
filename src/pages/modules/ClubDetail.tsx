import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { CalendarDays, Check, LogOut, Megaphone, Shield, UserPlus, Users, X } from 'lucide-react'
import { useLang } from '@/lib/i18n'
import { fmtDateTime, relative } from '@/lib/time'
import { useAuth } from '@/data/auth'
import { useTable } from '@/data/store'
import { applyToClub, decideMembership, leaveClub } from '@/data/actions/support'
import { isAdmin } from '@/data/actions/core'
import { useActor, useProfileMap } from '@/hooks/data'
import { Button } from '@/components/ui/button'
import { Card, CardHeader } from '@/components/ui/card'
import { Field, Textarea } from '@/components/ui/form'
import { Badge, Dialog, Empty } from '@/components/ui/misc'
import { useToast } from '@/components/ui/toast'
import { Author, BackLink, LoginPrompt, useBase } from '../shared'

export default function ClubDetail() {
  const { slug } = useParams()
  const { t, lang } = useLang()
  const base = useBase()
  const { userId } = useAuth()
  const actor = useActor()
  const { run } = useToast()
  const clubs = useTable('clubs')
  const members = useTable('club_memberships')
  const anns = useTable('announcements')
  const seminars = useTable('seminars')
  const pmap = useProfileMap()
  const [applyOpen, setApplyOpen] = useState(false)
  const [motivation, setMotivation] = useState('')
  const c = clubs.find((x) => x.slug === slug)
  if (!c) return <Empty title={t('Клуб олдсонгүй', 'Club not found')} action={<Link to={`${base}/clubs`} className="text-sm font-semibold text-brand">{t('Бүх клуб', 'All clubs')}</Link>} />

  const signedIn = !!userId && base === '/app'
  const approved = members.filter((m) => m.club_id === c.id && m.status === 'approved')
  const pending = members.filter((m) => m.club_id === c.id && m.status === 'pending')
  const mine = members.find((m) => m.club_id === c.id && m.user_id === userId && m.status !== 'declined')
  const canManage = !!actor && (c.lead_id === actor.id || isAdmin(actor))
  const news = anns.filter((a) => a.club_id === c.id && a.status === 'published').sort((a, b) => (b.published_at || '').localeCompare(a.published_at || ''))
  const events = seminars.filter((s) => s.club_id === c.id).sort((a, b) => a.starts_at.localeCompare(b.starts_at))
  const upcoming = events.filter((s) => new Date(s.ends_at).getTime() > Date.now())

  return (
    <div>
      <BackLink to={`${base}/clubs`}>{t('Клубууд', 'Clubs')}</BackLink>
      <header className="rounded-panel bg-navy p-6 text-white md:p-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-center gap-4">
            <span className="grid size-14 place-items-center rounded-item bg-white/10">
              <Shield className="size-7" aria-hidden />
            </span>
            <div>
              <h1 className="font-display text-[30px] leading-tight md:text-[38px]">{c.name}</h1>
              <p className="mt-1 text-[14.5px] text-white/75">{c.tagline}</p>
            </div>
          </div>
          {c.is_demo ? <Badge tone="demo">{t('Жишээ клуб', 'Sample club')}</Badge> : null}
        </div>
        <div className="mt-6 flex flex-wrap items-center gap-3">
          {signedIn ? (
            mine?.status === 'approved' ? (
              <>
                <Badge tone="leaf">{t('Та гишүүн', 'You are a member')}</Badge>
                {c.lead_id !== userId ? (
                  <Button size="sm" variant="ghost" className="text-white hover:bg-white/10 hover:text-white" onClick={() => actor && void run(() => leaveClub(actor, c.id), t('Клубээс гарлаа', 'You left the club'))}>
                    <LogOut aria-hidden /> {t('Клубээс гарах', 'Leave club')}
                  </Button>
                ) : null}
              </>
            ) : mine?.status === 'pending' ? (
              <Badge tone="warn">{t('Хүсэлт хянагдаж байна', 'Request under review')}</Badge>
            ) : (
              <Button onClick={() => setApplyOpen(true)} className="bg-white text-navy hover:bg-sky">
                <UserPlus aria-hidden /> {t('Элсэх хүсэлт илгээх', 'Ask to join')}
              </Button>
            )
          ) : null}
          <span className="inline-flex items-center gap-1.5 text-[13px] text-white/70">
            <Users className="size-4" aria-hidden /> {approved.length} {t('гишүүн', 'members')}
          </span>
        </div>
      </header>
      {!signedIn ? (
        <div className="mt-4">
          <LoginPrompt text={t('Клубт элсэхийн тулд нэвтэрнэ үү.', 'Sign in to join this club.')} />
        </div>
      ) : null}

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_320px]">
        <div className="grid content-start gap-6">
          <Card className="p-5 md:p-6">
            <h2 className="text-[15px] font-semibold text-ink">{t('Клубын тухай', 'About')}</h2>
            <p className="mt-2 whitespace-pre-line text-[14.5px] leading-7 text-ink-2">{c.description}</p>
            <div className="mt-4 flex flex-wrap gap-1.5">
              {c.focus.map((f) => (
                <Badge key={f} tone="brand">{f}</Badge>
              ))}
            </div>
          </Card>

          <Card>
            <CardHeader icon={<CalendarDays />} title={t('Арга хэмжээ', 'Events')} description={upcoming.length ? undefined : t('Удахгүй болох арга хэмжээ алга.', 'No upcoming events.')} />
            {events.length ? (
              <ul className="divide-y divide-line border-t border-line">
                {events.slice(-6).reverse().map((s) => (
                  <li key={s.id} className="flex items-center justify-between gap-3 px-5 py-3">
                    <div className="min-w-0">
                      <p className="truncate text-[14px] font-semibold text-ink">{s.title}</p>
                      <p className="text-[12.5px] text-muted">{fmtDateTime(s.starts_at, lang)} · {s.location || s.mode}</p>
                    </div>
                    {signedIn ? (
                      <Link to="/app/seminars" className="shrink-0 text-[13px] font-semibold text-brand">{t('Бүртгүүлэх', 'Register')}</Link>
                    ) : null}
                  </li>
                ))}
              </ul>
            ) : null}
          </Card>

          <Card>
            <CardHeader icon={<Megaphone />} title={t('Клубын мэдээ', 'Club news')} />
            {news.length ? (
              <ul className="divide-y divide-line border-t border-line">
                {news.slice(0, 8).map((a) => (
                  <li key={a.id}>
                    <Link to={`${base}/news/${a.id}`} className="block px-5 py-3 hover:bg-canvas">
                      <p className="text-[14px] font-semibold text-ink">{a.title}</p>
                      <p className="text-[12.5px] text-muted">{relative(a.published_at || a.created_at, lang)}</p>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="border-t border-line px-5 py-4 text-[13.5px] text-muted">{t('Одоогоор мэдээ алга.', 'No news yet.')}</p>
            )}
          </Card>
        </div>

        <aside className="grid content-start gap-6">
          {canManage && pending.length ? (
            <Card className="p-5">
              <h2 className="text-[15px] font-semibold text-ink">{t('Элсэх хүсэлтүүд', 'Join requests')} · {pending.length}</h2>
              <ul className="mt-3 grid gap-3">
                {pending.map((m) => (
                  <li key={m.id} className="rounded-item border border-line p-3">
                    <Author p={pmap.get(m.user_id)} sub={relative(m.created_at, lang)} />
                    {m.motivation ? <p className="mt-2 text-[13px] leading-5 text-ink-2">{m.motivation}</p> : null}
                    <div className="mt-2 flex gap-1.5">
                      <Button size="sm" variant="leaf" onClick={() => actor && void run(() => decideMembership(actor, m.id, true), t('Гишүүнээр авлаа', 'Approved'))}>
                        <Check aria-hidden /> {t('Батлах', 'Approve')}
                      </Button>
                      <Button size="sm" variant="secondary" onClick={() => actor && void run(() => decideMembership(actor, m.id, false))}>
                        <X aria-hidden /> {t('Татгалзах', 'Decline')}
                      </Button>
                    </div>
                  </li>
                ))}
              </ul>
            </Card>
          ) : null}
          <Card className="p-5">
            <h2 className="text-[15px] font-semibold text-ink">{t('Гишүүд', 'Members')} · {approved.length}</h2>
            {approved.length ? (
              <ul className="mt-3 grid gap-2.5">
                {approved.map((m) => (
                  <li key={m.id} className="flex items-center justify-between gap-2">
                    <Author p={pmap.get(m.user_id)} />
                    {m.user_id === c.lead_id || m.role === 'lead' ? <Badge tone="navy">{t('Ахлагч', 'Lead')}</Badge> : null}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-[13px] text-muted">{t('Анхны гишүүн нь та болоорой.', 'Be the first member.')}</p>
            )}
          </Card>
        </aside>
      </div>

      {applyOpen && actor ? (
        <Dialog
          open
          onClose={() => setApplyOpen(false)}
          title={`${c.name} — ${t('элсэх хүсэлт', 'join request')}`}
          description={t('Ахлагч болон тэнхимийн админ таны хүсэлтийг хянана.', 'The club lead or department admin will review it.')}
          footer={
            <>
              <Button variant="secondary" onClick={() => setApplyOpen(false)}>{t('Болих', 'Cancel')}</Button>
              <Button
                onClick={async () => {
                  const ok = await run(async () => {
                    await applyToClub(actor, c.id, motivation.trim())
                    return true
                  }, t('Хүсэлт илгээгдлээ', 'Request sent'))
                  if (ok) setApplyOpen(false)
                }}
              >
                {t('Илгээх', 'Send request')}
              </Button>
            </>
          }
        >
          <Field label={t('Яагаад нэгдэх гэж байна вэ?', 'Why do you want to join?')} hint={t('Заавал биш, гэхдээ ахлагчид тусална.', 'Optional, but it helps the lead.')}>
            {(id, d) => <Textarea id={id} aria-describedby={d} rows={4} value={motivation} onChange={(e) => setMotivation(e.target.value)} />}
          </Field>
        </Dialog>
      ) : null}
    </div>
  )
}
