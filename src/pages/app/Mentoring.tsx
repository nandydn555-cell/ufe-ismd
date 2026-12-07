import { useMemo, useState } from 'react'
import { Coffee, Plus, Star, Target, Trash } from 'lucide-react'
import type { Mentor } from '@/types/db'
import { useLang } from '@/lib/i18n'
import { fmtDateTime, fromLocalInput, relative, toLocalInput, ubNowParts } from '@/lib/time'
import { cn } from '@/lib/utils'
import { useAuth } from '@/data/auth'
import { useTable } from '@/data/store'
import { bookMentor, cancelBooking, goalCheckin, rateBooking, saveGoal, saveMentorSlots } from '@/data/actions/growth'
import { useActor, useProfileMap } from '@/hooks/data'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Field, Input, Select, Textarea } from '@/components/ui/form'
import { Badge, Dialog, Empty, PageHeader, Progress, Tabs } from '@/components/ui/misc'
import { useToast } from '@/components/ui/toast'

/* Mentoring (FR-62…FR-65): 15-minute coffee chats with alumni and
   professionals, monthly goals with check-ins. */

type Tab = 'mentors' | 'mine' | 'host'
const KIND_L: Record<Mentor['kind'], [string, string]> = { alumni: ['Төгсөгч', 'Alumni'], professional: ['Мэргэжилтэн', 'Professional'], senior: ['Ахлах курс', 'Senior student'] }

export default function Mentoring() {
  const { t } = useLang()
  const { userId } = useAuth()
  const mentors = useTable('mentors')
  const mine = mentors.find((m) => m.user_id === userId)
  const [tab, setTab] = useState<Tab>(mine ? 'host' : 'mentors')
  const tabs = [
    { value: 'mentors' as Tab, label: t('Менторууд', 'Mentors') },
    { value: 'mine' as Tab, label: t('Миний уулзалт, зорилго', 'My chats & goals') },
    ...(mine ? [{ value: 'host' as Tab, label: t('Ментор самбар', 'Mentor desk') }] : []),
  ]
  return (
    <div>
      <PageHeader title={t('Ментор, кофе чат', 'Mentoring & coffee chats')} description={t('Төгсөгчид, мэргэжилтнүүдтэй 15 минутын кофе чат захиалж, сарын зорилгоо тавиад явцаа тэмдэглээрэй.', 'Book a 15-minute coffee chat with alumni and professionals, set a monthly goal and track it.')} />
      <Tabs className="mb-5" tabs={tabs} value={tab} onChange={setTab} />
      {tab === 'mentors' ? <MentorList /> : null}
      {tab === 'mine' ? <MyChats /> : null}
      {tab === 'host' && mine ? <HostDesk mentor={mine} /> : null}
    </div>
  )
}

function MentorList() {
  const { t, lang } = useLang()
  const mentors = useTable('mentors')
  const bookings = useTable('mentor_bookings')
  const [kind, setKind] = useState<Mentor['kind'] | ''>('')
  const [q, setQ] = useState('')
  const [book, setBook] = useState<Mentor | null>(null)
  const now = Date.now()
  const list = mentors
    .filter((m) => (!kind || m.kind === kind) && (!q.trim() || [m.name, m.headline, m.company, m.expertise.join(' ')].join(' ').toLowerCase().includes(q.trim().toLowerCase())))
    .map((m) => ({ m, free: m.slots.filter((s) => new Date(s).getTime() > now && !bookings.some((b) => b.mentor_id === m.id && b.slot === s && b.status === 'booked')) }))
    .sort((a, b) => b.free.length - a.free.length)
  return (
    <>
      <div className="mb-4 grid gap-2 sm:grid-cols-[1fr_200px]">
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('Нэр, компани, чиглэл…', 'Name, company, expertise…')} aria-label={t('Ментор хайх', 'Search mentors')} />
        <Select value={kind} onChange={(e) => setKind(e.target.value as typeof kind)} aria-label={t('Төрөл', 'Type')}>
          <option value="">{t('Бүх төрөл', 'All types')}</option>
          {(Object.keys(KIND_L) as Mentor['kind'][]).map((k) => <option key={k} value={k}>{lang === 'en' ? KIND_L[k][1] : KIND_L[k][0]}</option>)}
        </Select>
      </div>
      {!list.length ? (
        <Empty icon={<Coffee />} title={t('Ментор олдсонгүй', 'No mentors found')} />
      ) : (
        <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {list.map(({ m, free }) => {
            const rated = bookings.filter((b) => b.mentor_id === m.id && b.rating)
            const avg = rated.length ? (rated.reduce((a, b) => a + (b.rating || 0), 0) / rated.length).toFixed(1) : null
            return (
              <li key={m.id}>
                <Card className="flex h-full flex-col p-5">
                  <div className="flex items-start justify-between gap-2">
                    <span className="grid size-11 place-items-center rounded-full bg-sky font-display text-[18px] text-royal">{m.name.slice(0, 1)}</span>
                    <div className="flex flex-wrap justify-end gap-1">
                      <Badge>{lang === 'en' ? KIND_L[m.kind][1] : KIND_L[m.kind][0]}</Badge>
                      {m.is_demo ? <Badge tone="demo">{t('Жишээ', 'Sample')}</Badge> : null}
                      {avg ? <Badge><Star aria-hidden /> {avg}</Badge> : null}
                    </div>
                  </div>
                  <h2 className="mt-3 text-[16px] font-semibold text-ink">{m.name}</h2>
                  <p className="text-[13px] text-muted">{m.headline}{m.company ? ` · ${m.company}` : ''}</p>
                  <p className="mt-2 line-clamp-3 text-[13.5px] leading-6 text-ink-2">{m.bio}</p>
                  <div className="mt-3 flex flex-wrap gap-1">
                    {m.expertise.map((e) => <span key={e} className="rounded-chip bg-canvas px-2 py-0.5 text-[11.5px] font-medium text-ink-2 ring-1 ring-line">{e}</span>)}
                  </div>
                  <div className="mt-auto flex items-center justify-between gap-3 pt-4">
                    <span className="text-[12.5px] text-muted">{free.length ? t(`${free.length} сул цаг`, `${free.length} free slots`) : t('Сул цаггүй', 'No free slots')}</span>
                    <Button size="sm" disabled={!free.length} onClick={() => setBook(m)}><Coffee aria-hidden /> {t('Захиалах', 'Book')}</Button>
                  </div>
                </Card>
              </li>
            )
          })}
        </ul>
      )}
      {book ? <BookDialog mentor={book} onClose={() => setBook(null)} /> : null}
    </>
  )
}

function BookDialog({ mentor, onClose }: { mentor: Mentor; onClose: () => void }) {
  const { t, lang } = useLang()
  const actor = useActor()!
  const { run } = useToast()
  const bookings = useTable('mentor_bookings')
  const [slot, setSlot] = useState('')
  const [topic, setTopic] = useState('')
  const free = mentor.slots.filter((s) => new Date(s).getTime() > Date.now() && !bookings.some((b) => b.mentor_id === mentor.id && b.slot === s && b.status === 'booked'))
  return (
    <Dialog open onClose={onClose} title={t(`${mentor.name}-тэй кофе чат`, `Coffee chat with ${mentor.name}`)} description={t('15 минут. Юу ярихаа товч бичээрэй.', '15 minutes. Say briefly what you want to talk about.')} footer={<><Button variant="secondary" onClick={onClose}>{t('Болих', 'Cancel')}</Button><Button disabled={!slot || topic.trim().length < 5} onClick={async () => { const ok = await run(async () => { await bookMentor(actor, mentor.id, slot, topic.trim()); return true }, t('Захиалга баталгаажлаа ☕', 'Booked ☕')); if (ok) onClose() }}>{t('Захиалах', 'Book')}</Button></>}>
      <fieldset>
        <legend className="text-[13px] font-semibold text-ink-2">{t('Цаг сонгох (Улаанбаатар)', 'Pick a time (Ulaanbaatar)')}</legend>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {free.map((s) => (
            <button key={s} type="button" aria-pressed={slot === s} onClick={() => setSlot(s)} className={cn('h-9 rounded-item border px-3 text-[13px] font-medium', slot === s ? 'border-brand bg-brand text-white' : 'border-line bg-white text-ink-2')}>
              {fmtDateTime(s, lang)}
            </button>
          ))}
        </div>
      </fieldset>
      <Field label={t('Сэдэв', 'Topic')} className="mt-4">{(id) => <Textarea id={id} rows={3} value={topic} onChange={(e) => setTopic(e.target.value)} placeholder={t('Жишээ нь: Data analyst болохын тулд юунаас эхлэх вэ?', 'e.g. Where do I start to become a data analyst?')} />}</Field>
    </Dialog>
  )
}

function MyChats() {
  const { t, lang } = useLang()
  const actor = useActor()!
  const { run } = useToast()
  const bookings = useTable('mentor_bookings')
  const mentors = useTable('mentors')
  const goals = useTable('mentor_goals')
  const [rate, setRate] = useState<string | null>(null)
  const [stars, setStars] = useState(5)
  const [fb, setFb] = useState('')
  const [goalFor, setGoalFor] = useState('')
  const [goalText, setGoalText] = useState('')
  const [check, setCheck] = useState<{ id: string; note: string; progress: number } | null>(null)
  const now = Date.now()
  const mine = bookings.filter((b) => b.student_id === actor.id && b.status !== 'cancelled').sort((a, b) => b.slot.localeCompare(a.slot))
  const { y, m } = ubNowParts()
  const month = `${y}-${String(m).padStart(2, '0')}`
  const myGoals = goals.filter((g) => g.student_id === actor.id).sort((a, b) => b.month.localeCompare(a.month))
  const myMentors = useMemo(() => Array.from(new Set(mine.map((b) => b.mentor_id))), [mine])
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <section>
        <h2 className="mb-3 text-[15px] font-semibold text-ink">{t('Кофе чатууд', 'Coffee chats')}</h2>
        {!mine.length ? (
          <Empty icon={<Coffee />} title={t('Захиалга алга', 'No chats yet')} />
        ) : (
          <ul className="grid gap-2">
            {mine.map((b) => {
              const mt = mentors.find((x) => x.id === b.mentor_id)
              const past = new Date(b.slot).getTime() < now
              return (
                <li key={b.id}>
                  <Card className="p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-[14.5px] font-semibold text-ink">☕ {mt?.name}</p>
                      <Badge tone={b.status === 'done' ? 'leaf' : past ? 'warn' : 'brand'}>{b.status === 'done' ? t('Болсон', 'Done') : past ? t('Үнэлгээ хүлээж буй', 'Awaiting rating') : fmtDateTime(b.slot, lang)}</Badge>
                    </div>
                    <p className="mt-1 text-[13.5px] text-ink-2">{b.topic}</p>
                    {b.rating ? <p className="mt-1 text-[12.5px] text-muted">{'★'.repeat(b.rating)} {b.feedback}</p> : null}
                    <div className="mt-2 flex gap-2">
                      {!past && b.status === 'booked' ? <Button size="sm" variant="ghost" onClick={() => void run(() => cancelBooking(actor, b.id), t('Цуцлагдлаа', 'Cancelled'))}>{t('Цуцлах', 'Cancel')}</Button> : null}
                      {past && b.status === 'booked' ? <Button size="sm" variant="secondary" onClick={() => setRate(b.id)}><Star aria-hidden /> {t('Үнэлэх', 'Rate')}</Button> : null}
                    </div>
                  </Card>
                </li>
              )
            })}
          </ul>
        )}
      </section>
      <section>
        <h2 className="mb-3 text-[15px] font-semibold text-ink">{t('Сарын зорилго', 'Monthly goals')}</h2>
        {myMentors.length ? (
          <Card className="mb-3 grid gap-2 p-4">
            <Select value={goalFor} onChange={(e) => setGoalFor(e.target.value)} aria-label={t('Ментор', 'Mentor')}>
              <option value="">{t('Ментор сонгох…', 'Choose mentor…')}</option>
              {myMentors.map((id) => <option key={id} value={id}>{mentors.find((x) => x.id === id)?.name}</option>)}
            </Select>
            <Input value={goalText} onChange={(e) => setGoalText(e.target.value)} placeholder={t(`${month}-ийн зорилго`, `Goal for ${month}`)} aria-label={t('Зорилго', 'Goal')} />
            <Button size="sm" disabled={!goalFor || goalText.trim().length < 4} onClick={() => void run(async () => { await saveGoal(actor, goalFor, month, goalText.trim()); setGoalText('') }, t('Зорилго хадгалагдлаа', 'Goal saved'))}><Target aria-hidden /> {t('Хадгалах', 'Save goal')}</Button>
          </Card>
        ) : (
          <p className="mb-3 text-[13px] text-muted">{t('Эхлээд ментортой кофе чат хийгээрэй.', 'Have a coffee chat with a mentor first.')}</p>
        )}
        <ul className="grid gap-2">
          {myGoals.map((g) => {
            const pr = g.checkins.length ? g.checkins[g.checkins.length - 1].progress : 0
            return (
              <li key={g.id}>
                <Card className="p-4">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-[14.5px] font-semibold text-ink">{g.goal}</p>
                    <Badge>{g.month}</Badge>
                  </div>
                  <p className="text-[12.5px] text-muted">{mentors.find((x) => x.id === g.mentor_id)?.name}</p>
                  <Progress value={pr} tone="leaf" className="mt-2" />
                  <ul className="mt-2 grid gap-0.5 text-[12.5px] text-ink-2">
                    {g.checkins.slice(-3).map((c) => <li key={c.at}>{relative(c.at, lang)} · {c.progress}% — {c.note}</li>)}
                  </ul>
                  <Button size="sm" variant="ghost" className="mt-1" onClick={() => setCheck({ id: g.id, note: '', progress: pr })}><Plus aria-hidden /> {t('Явц тэмдэглэх', 'Log progress')}</Button>
                </Card>
              </li>
            )
          })}
        </ul>
      </section>
      {rate ? (
        <Dialog open onClose={() => setRate(null)} size="sm" title={t('Кофе чатыг үнэлэх', 'Rate the chat')} footer={<><Button variant="secondary" onClick={() => setRate(null)}>{t('Болих', 'Cancel')}</Button><Button onClick={() => void run(() => rateBooking(actor, rate, stars, fb.trim()), t('Баярлалаа', 'Thanks')).then(() => setRate(null))}>{t('Илгээх', 'Send')}</Button></>}>
          <div className="flex gap-1">
            {[1, 2, 3, 4, 5].map((v) => <button key={v} type="button" aria-label={`${v}/5`} aria-pressed={stars === v} onClick={() => setStars(v)}><Star className={cn('size-7', v <= stars ? 'fill-[#f2b33d] text-[#f2b33d]' : 'text-line-2')} aria-hidden /></button>)}
          </div>
          <Textarea className="mt-3" rows={3} value={fb} onChange={(e) => setFb(e.target.value)} placeholder={t('Юу хамгийн хэрэгтэй байсан бэ?', 'What helped most?')} aria-label={t('Сэтгэгдэл', 'Comment')} />
        </Dialog>
      ) : null}
      {check ? (
        <Dialog open onClose={() => setCheck(null)} size="sm" title={t('Явц тэмдэглэх', 'Log progress')} footer={<><Button variant="secondary" onClick={() => setCheck(null)}>{t('Болих', 'Cancel')}</Button><Button onClick={() => void run(() => goalCheckin(actor, check.id, check.note.trim(), check.progress), t('Тэмдэглэгдлээ', 'Logged')).then(() => setCheck(null))}>{t('Хадгалах', 'Save')}</Button></>}>
          <label className="text-[13px] font-semibold text-ink-2" htmlFor="gp">{t('Явц', 'Progress')}: {check.progress}%</label>
          <input id="gp" type="range" min={0} max={100} step={5} value={check.progress} onChange={(e) => setCheck({ ...check, progress: Number(e.target.value) })} className="mt-1 w-full accent-[#2e7d5b]" />
          <Textarea className="mt-3" rows={2} value={check.note} onChange={(e) => setCheck({ ...check, note: e.target.value })} placeholder={t('Юу хийсэн бэ?', 'What did you do?')} aria-label={t('Тэмдэглэл', 'Note')} />
        </Dialog>
      ) : null}
    </div>
  )
}

function HostDesk({ mentor }: { mentor: Mentor }) {
  const { t, lang } = useLang()
  const actor = useActor()!
  const { run } = useToast()
  const bookings = useTable('mentor_bookings')
  const pmap = useProfileMap()
  const [slot, setSlot] = useState(toLocalInput(new Date(Date.now() + 2 * 86400000).toISOString()))
  const now = Date.now()
  const upcoming = mentor.slots.filter((s) => new Date(s).getTime() > now)
  const booked = bookings.filter((b) => b.mentor_id === mentor.id && b.status !== 'cancelled').sort((a, b) => a.slot.localeCompare(b.slot))
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Card className="p-5">
        <h2 className="text-[15px] font-semibold text-ink">{t('Сул цагууд', 'Free slots')}</h2>
        <div className="mt-3 flex gap-2">
          <Input type="datetime-local" value={slot} onChange={(e) => setSlot(e.target.value)} aria-label={t('Шинэ цаг', 'New slot')} />
          <Button onClick={() => void run(() => saveMentorSlots(actor, mentor.id, Array.from(new Set([...mentor.slots, fromLocalInput(slot) || ''].filter(Boolean)))), t('Нэмэгдлээ', 'Added'))}><Plus aria-hidden /> {t('Нэмэх', 'Add')}</Button>
        </div>
        <ul className="mt-3 grid gap-1.5">
          {upcoming.map((s) => {
            const taken = booked.some((b) => b.slot === s && b.status === 'booked')
            return (
              <li key={s} className="flex items-center justify-between rounded-item border border-line px-3 py-2 text-[13.5px]">
                <span>{fmtDateTime(s, lang)}</span>
                {taken ? <Badge tone="brand">{t('Захиалагдсан', 'Booked')}</Badge> : <Button size="sm" variant="ghost" aria-label={t('Устгах', 'Remove')} onClick={() => void run(() => saveMentorSlots(actor, mentor.id, mentor.slots.filter((x) => x !== s)))}><Trash aria-hidden /></Button>}
              </li>
            )
          })}
          {!upcoming.length ? <li className="text-[13px] text-muted">{t('Сул цаг нэмээрэй.', 'Add some free slots.')}</li> : null}
        </ul>
      </Card>
      <Card className="p-5">
        <h2 className="text-[15px] font-semibold text-ink">{t('Захиалгууд', 'Bookings')}</h2>
        <ul className="mt-3 grid gap-2">
          {booked.map((b) => (
            <li key={b.id} className="rounded-item border border-line p-3">
              <p className="text-[14px] font-semibold text-ink">@{pmap.get(b.student_id)?.nickname} · {fmtDateTime(b.slot, lang)}</p>
              <p className="text-[13.5px] text-ink-2">{b.topic}</p>
              {b.rating ? <p className="text-[12.5px] text-muted">{'★'.repeat(b.rating)} {b.feedback}</p> : null}
            </li>
          ))}
          {!booked.length ? <li className="text-[13px] text-muted">{t('Захиалга алга.', 'No bookings.')}</li> : null}
        </ul>
      </Card>
    </div>
  )
}
