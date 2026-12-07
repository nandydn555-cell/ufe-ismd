import { useMemo, useState } from 'react'
import { ArrowBigUp, CalendarPlus, Check, ExternalLink, Lightbulb, MapPin, Pencil, Plus, Presentation, QrCode, Star, Users, Video } from 'lucide-react'
import type { Seminar } from '@/types/db'
import { useLang } from '@/lib/i18n'
import { dayOfMonth, fmtDateTime, fmtMonthWeekday, fmtShortDay, fromLocalInput, toIcs, toLocalInput } from '@/lib/time'
import { cn, download } from '@/lib/utils'
import { useAuth } from '@/data/auth'
import { useTable } from '@/data/store'
import { cancelSeminar, checkInSeminar, markAttendance, registerSeminar, saveSeminar, seminarFeedback, suggestTopic, toggleTopicVote } from '@/data/actions/growth'
import { useActor, useProfileMap } from '@/hooks/data'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Field, Input, Select, Textarea } from '@/components/ui/form'
import { Badge, Dialog, Empty, PageHeader, Tabs } from '@/components/ui/misc'
import { useToast } from '@/components/ui/toast'

/* Seminars (FR-56…FR-61): register with waitlist, QR/code attendance →
   certificate, materials and recordings, feedback, topic voting. */

type Tab = 'upcoming' | 'past' | 'topics'

export default function Seminars() {
  const { t } = useLang()
  const { has } = useAuth()
  const seminars = useTable('seminars')
  const [tab, setTab] = useState<Tab>('upcoming')
  const [edit, setEdit] = useState<Seminar | 'new' | null>(null)
  const isStaff = has('teacher', 'head', 'admin')
  const now = Date.now()
  const upcoming = seminars.filter((s) => new Date(s.ends_at).getTime() >= now).sort((a, b) => a.starts_at.localeCompare(b.starts_at))
  const past = seminars.filter((s) => new Date(s.ends_at).getTime() < now).sort((a, b) => b.starts_at.localeCompare(a.starts_at))
  return (
    <div>
      <PageHeader
        title={t('Семинар', 'Seminars')}
        description={t('Мэргэжлийн семинар, workshop. Бүртгүүлж, ирцээ кодоор баталгаажуулбал гэрчилгээ портфолиод автоматаар нэмэгдэнэ.', 'Talks and workshops. Register, confirm attendance with the code, and a certificate is added to your portfolio.')}
        actions={isStaff ? <Button onClick={() => setEdit('new')}><Plus aria-hidden /> {t('Семинар нэмэх', 'New seminar')}</Button> : null}
      />
      <Tabs className="mb-5" value={tab} onChange={setTab} tabs={[{ value: 'upcoming', label: t('Удахгүй', 'Upcoming'), count: upcoming.length }, { value: 'past', label: t('Өнгөрсөн', 'Past'), count: past.length }, { value: 'topics', label: t('Сэдэв санал болгох', 'Suggest topics') }]} />
      {tab === 'topics' ? (
        <Topics />
      ) : (tab === 'upcoming' ? upcoming : past).length ? (
        <ul className="grid gap-4">
          {(tab === 'upcoming' ? upcoming : past).map((s) => (
            <SeminarCard key={s.id} s={s} onEdit={isStaff ? () => setEdit(s) : undefined} />
          ))}
        </ul>
      ) : (
        <Empty icon={<Presentation />} title={tab === 'upcoming' ? t('Удахгүй болох семинар алга', 'No upcoming seminars') : t('Өнгөрсөн семинар алга', 'No past seminars')} />
      )}
      {edit ? <SeminarEditor initial={edit === 'new' ? undefined : edit} onClose={() => setEdit(null)} /> : null}
    </div>
  )
}

function SeminarCard({ s, onEdit }: { s: Seminar; onEdit?: () => void }) {
  const { t, lang } = useLang()
  const { userId, has } = useAuth()
  const actor = useActor()!
  const { run } = useToast()
  const regs = useTable('seminar_registrations')
  const fbs = useTable('seminar_feedback')
  const clubs = useTable('clubs')
  const pmap = useProfileMap()
  const [code, setCode] = useState('')
  const [roster, setRoster] = useState(false)
  const [fb, setFb] = useState(false)
  const now = Date.now()
  const live = regs.filter((r) => r.seminar_id === s.id && r.status !== 'cancelled')
  const registered = live.filter((r) => r.status === 'registered')
  const waitlist = live.filter((r) => r.status === 'waitlist')
  const mine = live.find((r) => r.user_id === userId)
  const isPast = new Date(s.ends_at).getTime() < now
  const checkinOpen = now >= new Date(s.starts_at).getTime() - 30 * 60000 && now <= new Date(s.ends_at).getTime() + 2 * 3600000
  const isStaff = has('teacher', 'head', 'admin')
  const myFb = fbs.find((f) => f.seminar_id === s.id && f.user_id === userId)
  const ratings = fbs.filter((f) => f.seminar_id === s.id)
  const avg = ratings.length ? (ratings.reduce((a, b) => a + b.useful, 0) / ratings.length).toFixed(1) : null
  const club = s.club_id ? clubs.find((c) => c.id === s.club_id) : undefined
  const ics = () => download(`${s.title.slice(0, 40)}.ics`, toIcs([{ uid: s.id, title: s.title, start: s.starts_at, description: s.description, url: s.link || location.origin + '/app/seminars' }]), 'text/calendar;charset=utf-8')

  return (
    <li>
      <Card className="grid gap-4 p-5 md:grid-cols-[120px_1fr]">
        <div className="flex flex-row items-baseline gap-2 md:flex-col md:items-start md:gap-0">
          <p className="font-display text-[34px] leading-none text-ink">{dayOfMonth(s.starts_at)}</p>
          <p className="text-[13px] font-semibold text-brand">{fmtMonthWeekday(s.starts_at, lang)}</p>
          <p className="text-[12.5px] text-muted">{fmtDateTime(s.starts_at, lang).split(' ').pop()}</p>
        </div>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge tone="brand">{s.mode === 'online' ? t('Онлайн', 'Online') : s.mode === 'hybrid' ? t('Хосолсон', 'Hybrid') : t('Танхим', 'In person')}</Badge>
            {club ? <Badge tone="navy">{club.name}</Badge> : null}
            {s.is_demo ? <Badge tone="demo">{t('Жишээ', 'Sample')}</Badge> : null}
            {mine ? <Badge tone={mine.status === 'registered' ? 'leaf' : 'warn'}>{mine.attended_at ? t('Ирсэн ✓', 'Attended ✓') : mine.status === 'registered' ? t('Бүртгүүлсэн', 'Registered') : t('Хүлээлгэд', 'Waitlisted')}</Badge> : null}
            {avg ? <Badge><Star aria-hidden /> {avg}</Badge> : null}
          </div>
          <h2 className="mt-2 text-[17px] font-semibold text-ink">{s.title}</h2>
          <p className="text-[13.5px] text-muted">{s.speaker}</p>
          <p className="mt-2 text-[14px] leading-6 text-ink-2">{s.description}</p>
          <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[12.5px] text-muted">
            {s.location ? <span className="inline-flex items-center gap-1"><MapPin className="size-3.5" aria-hidden /> {s.location}</span> : null}
            {s.link && mine?.status === 'registered' ? <a href={s.link} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-semibold text-brand"><Video className="size-3.5" aria-hidden /> {t('Онлайн холбоос', 'Join link')}</a> : null}
            <span className="inline-flex items-center gap-1"><Users className="size-3.5" aria-hidden /> {registered.length}/{s.capacity}{waitlist.length ? ` · +${waitlist.length} ${t('хүлээлгэд', 'waitlisted')}` : ''}</span>
          </p>
          {s.materials.length || s.recording_url ? (
            <div className="mt-3 flex flex-wrap gap-3 text-[13px]">
              {s.materials.map((m) => <a key={m.url} href={m.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-semibold text-brand"><ExternalLink className="size-3.5" aria-hidden /> {m.name}</a>)}
              {s.recording_url ? <a href={s.recording_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-semibold text-brand"><Video className="size-3.5" aria-hidden /> {t('Бичлэг', 'Recording')}</a> : null}
            </div>
          ) : null}

          <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-line pt-4">
            {!isPast ? (
              mine ? (
                <>
                  <Button size="sm" variant="ghost" onClick={() => void run(() => cancelSeminar(actor, s), t('Бүртгэл цуцлагдлаа', 'Registration cancelled'))}>{t('Цуцлах', 'Cancel')}</Button>
                  <Button size="sm" variant="ghost" onClick={ics}><CalendarPlus aria-hidden /> {t('Календарьт нэмэх', 'Add to calendar')}</Button>
                </>
              ) : (
                <Button size="sm" onClick={() => void run(async () => { const r = await registerSeminar(actor, s); return r }, registered.length >= s.capacity ? t('Хүлээлгийн жагсаалтад орлоо', 'Added to the waitlist') : t('Бүртгэгдлээ', 'Registered'))}>
                  {registered.length >= s.capacity ? t('Хүлээлгэд бүртгүүлэх', 'Join waitlist') : t('Бүртгүүлэх', 'Register')}
                </Button>
              )
            ) : null}
            {mine?.status === 'registered' && !mine.attended_at && checkinOpen ? (
              <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); void run(() => checkInSeminar(actor, s, code), t('Ирц бүртгэгдлээ. Гэрчилгээ портфолиод нэмэгдлээ!', 'Attendance confirmed. Certificate added to your portfolio!')) }}>
                <Input value={code} onChange={(e) => setCode(e.target.value)} placeholder={t('Ирцийн код', 'Attendance code')} className="h-8 w-36 font-mono uppercase" aria-label={t('Ирцийн код', 'Attendance code')} />
                <Button type="submit" size="sm" variant="leaf"><QrCode aria-hidden /> {t('Ирц', 'Check in')}</Button>
              </form>
            ) : null}
            {mine?.attended_at ? (
              <Button size="sm" variant="secondary" onClick={() => setFb(true)}><Star aria-hidden /> {myFb ? t('Үнэлгээ засах', 'Edit feedback') : t('Үнэлэх', 'Give feedback')}</Button>
            ) : null}
            {isStaff ? (
              <>
                <span className="ml-auto rounded-chip bg-canvas px-2 py-1 font-mono text-[12px] text-ink-2 ring-1 ring-line" title={t('Илтгэгчийн дэлгэц дээр харуулна', 'Show on the presenter screen')}>{t('Код', 'Code')}: {s.attendance_code}</span>
                <Button size="sm" variant="ghost" onClick={() => setRoster(true)}><Users aria-hidden /> {t('Ирц', 'Roster')}</Button>
                {onEdit ? <Button size="sm" variant="ghost" onClick={onEdit}><Pencil aria-hidden /> {t('Засах', 'Edit')}</Button> : null}
              </>
            ) : null}
          </div>
        </div>
      </Card>
      {roster ? (
        <Dialog open onClose={() => setRoster(false)} size="lg" title={t('Бүртгэл ба ирц', 'Registrations & attendance')} description={s.title}>
          {!live.length ? (
            <p className="text-[14px] text-muted">{t('Бүртгэл алга.', 'No registrations.')}</p>
          ) : (
            <ul className="divide-y divide-line">
              {live.map((r) => (
                <li key={r.id} className="flex items-center justify-between gap-3 py-2">
                  <span className="text-[14px]"><b>{pmap.get(r.user_id)?.full_name}</b> <span className="text-muted">@{pmap.get(r.user_id)?.nickname}</span> {r.status === 'waitlist' ? <Badge tone="warn">{t('Хүлээлгэд', 'Waitlist')}</Badge> : null}</span>
                  {r.attended_at ? (
                    <Badge tone="leaf"><Check aria-hidden /> {t('Ирсэн', 'Attended')}</Badge>
                  ) : r.status === 'registered' ? (
                    <Button size="sm" variant="secondary" onClick={() => void run(() => markAttendance(actor, r.id), t('Ирц тэмдэглэгдлээ', 'Marked present'))}>{t('Ирсэн гэж тэмдэглэх', 'Mark present')}</Button>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
          {ratings.length ? (
            <div className="mt-5">
              <p className="text-[13px] font-semibold text-ink-2">{t('Санал', 'Feedback')} · {avg}/5</p>
              <ul className="mt-2 grid gap-1 text-[13.5px] text-ink-2">
                {ratings.filter((f) => f.comment).map((f) => <li key={f.id}>“{f.comment}”</li>)}
              </ul>
            </div>
          ) : null}
        </Dialog>
      ) : null}
      {fb ? <FeedbackDialog seminarId={s.id} initial={myFb ? { useful: myFb.useful, comment: myFb.comment } : undefined} onClose={() => setFb(false)} /> : null}
    </li>
  )
}

function FeedbackDialog({ seminarId, initial, onClose }: { seminarId: string; initial?: { useful: number; comment: string }; onClose: () => void }) {
  const { t } = useLang()
  const actor = useActor()!
  const { run } = useToast()
  const [useful, setUseful] = useState(initial?.useful ?? 4)
  const [comment, setComment] = useState(initial?.comment ?? '')
  return (
    <Dialog open onClose={onClose} size="sm" title={t('Семинар хэр хэрэгтэй байсан бэ?', 'How useful was it?')} footer={<><Button variant="secondary" onClick={onClose}>{t('Болих', 'Cancel')}</Button><Button onClick={async () => { const ok = await run(async () => { await seminarFeedback(actor, seminarId, useful, comment.trim()); return true }, t('Баярлалаа!', 'Thank you!')); if (ok) onClose() }}>{t('Илгээх', 'Send')}</Button></>}>
      <div className="flex gap-1">
        {[1, 2, 3, 4, 5].map((v) => (
          <button key={v} type="button" aria-pressed={useful === v} aria-label={`${v}/5`} onClick={() => setUseful(v)} className="p-0.5">
            <Star className={cn('size-7', v <= useful ? 'fill-[#f2b33d] text-[#f2b33d]' : 'text-line-2')} aria-hidden />
          </button>
        ))}
      </div>
      <Textarea className="mt-3" rows={3} value={comment} onChange={(e) => setComment(e.target.value)} placeholder={t('Сэтгэгдэл (заавал биш)', 'Comment (optional)')} aria-label={t('Сэтгэгдэл', 'Comment')} />
    </Dialog>
  )
}

function Topics() {
  const { t, lang } = useLang()
  const { userId } = useAuth()
  const actor = useActor()!
  const { run } = useToast()
  const topics = useTable('topic_suggestions')
  const votes = useTable('topic_votes')
  const pmap = useProfileMap()
  const [title, setTitle] = useState('')
  const [desc, setDesc] = useState('')
  const rows = useMemo(() => topics.map((x) => ({ x, n: votes.filter((v) => v.topic_id === x.id).length, mine: votes.some((v) => v.topic_id === x.id && v.user_id === userId) })).sort((a, b) => b.n - a.n), [topics, votes, userId])
  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
      <ul className="grid content-start gap-2">
        {!rows.length ? <Empty icon={<Lightbulb />} title={t('Санал алга', 'No suggestions yet')} /> : null}
        {rows.map(({ x, n, mine }) => (
          <li key={x.id}>
            <Card className="flex items-start gap-3 p-4">
              <button type="button" aria-pressed={mine} aria-label={t('Дэмжих', 'Upvote')} onClick={() => void run(() => toggleTopicVote(actor, x.id))} className={cn('flex w-12 shrink-0 flex-col items-center rounded-item py-1', mine ? 'bg-brand text-white' : 'bg-canvas text-ink-2 hover:bg-sky')}>
                <ArrowBigUp className="size-5" aria-hidden />
                <span className="text-[13px] font-bold tabular-nums">{n}</span>
              </button>
              <div className="min-w-0">
                <p className="text-[15px] font-semibold text-ink">{x.title} {x.status === 'scheduled' ? <Badge tone="leaf" className="ml-1">{t('Төлөвлөгдсөн', 'Scheduled')}</Badge> : null}</p>
                {x.description ? <p className="mt-0.5 text-[13.5px] text-muted">{x.description}</p> : null}
                <p className="mt-1 text-[12px] text-muted">@{pmap.get(x.user_id)?.nickname} · {fmtShortDay(x.created_at, lang)}</p>
              </div>
            </Card>
          </li>
        ))}
      </ul>
      <Card className="h-fit p-5">
        <p className="text-[15px] font-semibold text-ink">{t('Ямар сэдэв сонирхож байна?', 'What should we cover?')}</p>
        <form className="mt-3 grid gap-3" onSubmit={(e) => { e.preventDefault(); void run(async () => { await suggestTopic(actor, title, desc.trim()); setTitle(''); setDesc('') }, t('Санал нэмэгдлээ', 'Suggestion added')) }}>
          <Input value={title} onChange={(e) => setTitle(e.target.value)} placeholder={t('Сэдэв', 'Topic')} aria-label={t('Сэдэв', 'Topic')} />
          <Textarea rows={3} value={desc} onChange={(e) => setDesc(e.target.value)} placeholder={t('Яагаад хэрэгтэй вэ?', 'Why is it useful?')} aria-label={t('Тайлбар', 'Description')} />
          <Button type="submit" disabled={title.trim().length < 4}>{t('Санал болгох', 'Suggest')}</Button>
        </form>
      </Card>
    </div>
  )
}

function SeminarEditor({ initial, onClose }: { initial?: Seminar; onClose: () => void }) {
  const { t } = useLang()
  const actor = useActor()!
  const { run } = useToast()
  const clubs = useTable('clubs')
  const start = initial?.starts_at ?? new Date(Date.now() + 7 * 86400000).toISOString()
  const [f, setF] = useState(() => ({
    title: initial?.title ?? '',
    description: initial?.description ?? '',
    speaker: initial?.speaker ?? '',
    mode: initial?.mode ?? ('offline' as Seminar['mode']),
    starts_at: start,
    ends_at: initial?.ends_at ?? new Date(new Date(start).getTime() + 90 * 60000).toISOString(),
    location: initial?.location ?? '',
    link: initial?.link ?? '',
    capacity: initial?.capacity ?? 40,
    recording_url: initial?.recording_url ?? '',
    materials: initial?.materials ?? [],
    club_id: initial?.club_id ?? null,
  }))
  const [mats, setMats] = useState(f.materials.map((m) => `${m.name} | ${m.url}`).join('\n'))
  const save = async () => {
    const ok = await run(async () => {
      if (f.title.trim().length < 4) throw new Error(t('Нэр хэт богино.', 'Title is too short.'))
      if (new Date(f.ends_at) <= new Date(f.starts_at)) throw new Error(t('Дуусах цаг эхлэхээс хойш байна.', 'End must be after start.'))
      const materials = mats.split('\n').map((l) => l.split('|').map((x) => x.trim())).filter(([n, u]) => n && /^https?:\/\//.test(u || '')).map(([name, url]) => ({ name, url }))
      await saveSeminar(actor, { ...f, materials }, initial?.id)
      return true
    }, t('Хадгалагдлаа', 'Saved'))
    if (ok) onClose()
  }
  return (
    <Dialog open onClose={onClose} size="lg" title={initial ? t('Семинар засах', 'Edit seminar') : t('Шинэ семинар', 'New seminar')} footer={<><Button variant="secondary" onClick={onClose}>{t('Болих', 'Cancel')}</Button><Button onClick={() => void save()}>{t('Хадгалах', 'Save')}</Button></>}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t('Нэр', 'Title')} required className="sm:col-span-2">{(id) => <Input id={id} value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} />}</Field>
        <Field label={t('Илтгэгч', 'Speaker')}>{(id) => <Input id={id} value={f.speaker} onChange={(e) => setF({ ...f, speaker: e.target.value })} />}</Field>
        <Field label={t('Хэлбэр', 'Format')}>
          {(id) => (
            <Select id={id} value={f.mode} onChange={(e) => setF({ ...f, mode: e.target.value as Seminar['mode'] })}>
              <option value="offline">{t('Танхим', 'In person')}</option>
              <option value="online">{t('Онлайн', 'Online')}</option>
              <option value="hybrid">{t('Хосолсон', 'Hybrid')}</option>
            </Select>
          )}
        </Field>
        <Field label={t('Тайлбар', 'Description')} className="sm:col-span-2">{(id) => <Textarea id={id} rows={3} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} />}</Field>
        <Field label={t('Эхлэх (Улаанбаатар)', 'Starts (Ulaanbaatar)')}>{(id) => <Input id={id} type="datetime-local" value={toLocalInput(f.starts_at)} onChange={(e) => setF({ ...f, starts_at: fromLocalInput(e.target.value) || f.starts_at })} />}</Field>
        <Field label={t('Дуусах', 'Ends')}>{(id) => <Input id={id} type="datetime-local" value={toLocalInput(f.ends_at)} onChange={(e) => setF({ ...f, ends_at: fromLocalInput(e.target.value) || f.ends_at })} />}</Field>
        <Field label={t('Байршил', 'Location')}>{(id) => <Input id={id} value={f.location} onChange={(e) => setF({ ...f, location: e.target.value })} />}</Field>
        <Field label={t('Онлайн холбоос', 'Online link')}>{(id) => <Input id={id} value={f.link} onChange={(e) => setF({ ...f, link: e.target.value })} placeholder="https://" />}</Field>
        <Field label={t('Суудал', 'Capacity')}>{(id) => <Input id={id} type="number" min={1} value={f.capacity} onChange={(e) => setF({ ...f, capacity: Math.max(1, Number(e.target.value) || 1) })} />}</Field>
        <Field label={t('Клуб', 'Club')}>
          {(id) => (
            <Select id={id} value={f.club_id ?? ''} onChange={(e) => setF({ ...f, club_id: e.target.value || null })}>
              <option value="">{t('Тэнхим', 'Department')}</option>
              {clubs.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </Select>
          )}
        </Field>
        <Field label={t('Бичлэгийн холбоос', 'Recording link')} className="sm:col-span-2">{(id) => <Input id={id} value={f.recording_url} onChange={(e) => setF({ ...f, recording_url: e.target.value })} placeholder="https://" />}</Field>
        <Field label={t('Материал (мөр бүрт "нэр | https://…")', 'Materials (one per line: "name | https://…")')} className="sm:col-span-2">{(id) => <Textarea id={id} rows={2} value={mats} onChange={(e) => setMats(e.target.value)} />}</Field>
      </div>
    </Dialog>
  )
}
