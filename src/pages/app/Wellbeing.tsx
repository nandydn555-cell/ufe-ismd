import { useMemo, useState } from 'react'
import { CalendarDays, HeartHandshake, KeyRound, Lock, Phone, Send } from 'lucide-react'
import { useLang } from '@/lib/i18n'
import { fmtDateTime, relative, ubNowParts, weekKey } from '@/lib/time'
import { cn } from '@/lib/utils'
import { useAuth } from '@/data/auth'
import { useTable } from '@/data/store'
import { answerQuestion, askAnonymously, bookCounseling, setAppointmentStatus } from '@/data/actions/support'
import { useActor, useReceiptLookup } from '@/hooks/data'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Checkbox, Field, Input, Select, Textarea } from '@/components/ui/form'
import { Badge, Empty, PageHeader, Tabs } from '@/components/ui/misc'
import { useToast } from '@/components/ui/toast'

/* Wellbeing (FR-81…FR-85). Privacy first: anonymous questions carry no
   user id — only a receipt the student keeps; bookings are seen by the
   counsellor only; mood data is shown back to staff only in aggregate. */

const TOPICS: [string, string][] = [
  ['Стресс, түгшүүр', 'Stress & anxiety'],
  ['Хичээл, шалгалт', 'Studies & exams'],
  ['Харилцаа', 'Relationships'],
  ['Гэр бүл', 'Family'],
  ['Карьер, ирээдүй', 'Career & future'],
  ['Бусад', 'Other'],
]
const RECEIPTS_KEY = 'ismd.wellbeing.receipts'

/** Next free counselling slots: weekdays 10, 11, 14, 15, 16 h Ulaanbaatar time. */
function slots(days = 10) {
  const { y, m, d } = ubNowParts()
  const out: string[] = []
  for (let i = 1; i <= days; i++) {
    const day = new Date(Date.UTC(y, m - 1, d + i))
    const wd = day.getUTCDay()
    if (wd === 0 || wd === 6) continue
    for (const h of [10, 11, 14, 15, 16]) out.push(new Date(Date.UTC(day.getUTCFullYear(), day.getUTCMonth(), day.getUTCDate(), h - 8)).toISOString())
  }
  return out
}

export default function Wellbeing() {
  const { t } = useLang()
  const { has } = useAuth()
  const isCounselor = has('counselor')
  const [tab, setTab] = useState<'support' | 'desk'>(isCounselor ? 'desk' : 'support')
  return (
    <div>
      <PageHeader
        title={t('Сэтгэл зүйн дэмжлэг', 'Wellbeing')}
        description={t('Нэрээ нууцалж асуулт асуух, сэтгэл зүйчтэй уулзах цаг захиалах. Таны мэдээлэл нууцлагдана.', 'Ask anonymously or book time with the counsellor. Your information stays private.')}
      />
      <div className="mb-5 flex items-start gap-3 rounded-panel border border-[#f7c6cf] bg-must-bg p-4 text-[13.5px] text-ink-2">
        <Phone className="mt-0.5 size-4 shrink-0 text-must" aria-hidden />
        <p>{t('Хэрэв та эсвэл хэн нэгэн яаралтай аюулд байвал 103 (түргэн тусламж) руу нэн даруй залгана уу. Энэ платформ яаралтай тусламжийг орлохгүй.', 'If you or someone else is in immediate danger, call 103 (ambulance) now. This platform does not replace emergency help.')}</p>
      </div>
      {isCounselor ? <Tabs className="mb-5" value={tab} onChange={setTab} tabs={[{ value: 'desk', label: t('Зөвлөхийн самбар', 'Counsellor desk') }, { value: 'support', label: t('Оюутны харагдац', 'Student view') }]} /> : null}
      {tab === 'desk' && isCounselor ? <Desk /> : <Support />}
    </div>
  )
}

function Support() {
  const { t, lang } = useLang()
  const actor = useActor()!
  const { run } = useToast()
  const qs = useTable('wellbeing_questions')
  const appts = useTable('counseling_appointments')
  const moods = useTable('mood_checkins')
  const [topic, setTopic] = useState(TOPICS[0][0])
  const [text, setText] = useState('')
  const [receipts, setReceipts] = useState<string[]>(() => JSON.parse(localStorage.getItem(RECEIPTS_KEY) || '[]'))
  const [lookup, setLookup] = useState('')
  const [slot, setSlot] = useState('')
  const [mode, setMode] = useState<'online' | 'offline'>('offline')
  const [note, setNote] = useState('')
  const taken = new Set(appts.filter((a) => a.status === 'booked').map((a) => a.slot))
  const free = slots().filter((s) => !taken.has(s))
  const mine = appts.filter((a) => a.user_id === actor.id).sort((a, b) => b.slot.localeCompare(a.slot))
  const published = qs.filter((q) => q.publish && q.status === 'answered').sort((a, b) => (b.updated_at || b.created_at).localeCompare(a.updated_at || a.created_at))
  useReceiptLookup('wellbeing_questions', [...receipts, lookup])
  const myQs = qs.filter((q) => receipts.includes(q.receipt) || q.receipt === lookup.trim().toUpperCase())
  const myMoods = moods.filter((m) => m.user_id === actor.id).sort((a, b) => a.week.localeCompare(b.week)).slice(-8)

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Card className="p-5">
        <h2 className="flex items-center gap-2 text-[15px] font-semibold text-ink"><Lock className="size-4 text-brand" aria-hidden /> {t('Нэрээ нууцалж асуух', 'Ask anonymously')}</h2>
        <p className="mt-1 text-[12.5px] text-muted">{t('Таны бүртгэлтэй холбогдохгүй. Хариуг харахын тулд хүлээн авах кодыг хадгална уу.', 'Not linked to your account. Keep the receipt code to read the answer.')}</p>
        <div className="mt-3 grid gap-3">
          <Select value={topic} onChange={(e) => setTopic(e.target.value)} aria-label={t('Сэдэв', 'Topic')}>
            {TOPICS.map(([mn, en]) => <option key={mn} value={mn}>{lang === 'en' ? en : mn}</option>)}
          </Select>
          <Textarea rows={4} value={text} onChange={(e) => setText(e.target.value)} placeholder={t('Юу таныг зовоож байна вэ?', 'What is on your mind?')} aria-label={t('Асуулт', 'Question')} />
          <Button
            className="justify-self-start"
            disabled={text.trim().length < 10}
            onClick={async () => {
              const r = await run(() => askAnonymously(topic, text), t('Илгээгдлээ', 'Sent'))
              if (r) {
                const next = [r, ...receipts].slice(0, 20)
                localStorage.setItem(RECEIPTS_KEY, JSON.stringify(next))
                setReceipts(next)
                setText('')
              }
            }}
          >
            <Send aria-hidden /> {t('Илгээх', 'Send')}
          </Button>
        </div>
        <div className="mt-5 border-t border-line pt-4">
          <p className="flex items-center gap-2 text-[13px] font-semibold text-ink-2"><KeyRound className="size-4" aria-hidden /> {t('Хариу шалгах', 'Check an answer')}</p>
          <Input className="mt-2 font-mono uppercase" value={lookup} onChange={(e) => setLookup(e.target.value)} placeholder={t('Хүлээн авах код', 'Receipt code')} aria-label={t('Хүлээн авах код', 'Receipt code')} />
          <ul className="mt-3 grid gap-2">
            {myQs.map((q) => (
              <li key={q.id} className="rounded-item bg-canvas p-3 text-[13.5px]">
                <p className="text-[12px] text-muted"><span className="font-mono">{q.receipt}</span> · {q.topic} · {relative(q.created_at, lang)}</p>
                <p className="mt-1 text-ink-2">{q.text}</p>
                {q.answer ? <p className="mt-2 border-l-2 border-leaf pl-2 text-ink">{q.answer}</p> : <Badge tone="warn" className="mt-2">{t('Хариу хүлээгдэж байна', 'Awaiting answer')}</Badge>}
              </li>
            ))}
          </ul>
          <p className="mt-2 text-[11.5px] text-muted">{t('Кодууд зөвхөн энэ төхөөрөмжид хадгалагдана.', 'Codes are kept on this device only.')}</p>
        </div>
      </Card>

      <div className="grid content-start gap-6">
        <Card className="p-5">
          <h2 className="flex items-center gap-2 text-[15px] font-semibold text-ink"><CalendarDays className="size-4 text-brand" aria-hidden /> {t('Сэтгэл зүйчтэй уулзах', 'Book the counsellor')}</h2>
          <div className="mt-3 grid gap-3">
            <Select value={slot} onChange={(e) => setSlot(e.target.value)} aria-label={t('Цаг', 'Time')}>
              <option value="">{t('Цаг сонгох (Улаанбаатар)…', 'Pick a time (Ulaanbaatar)…')}</option>
              {free.map((s) => <option key={s} value={s}>{fmtDateTime(s, lang)}</option>)}
            </Select>
            <Select value={mode} onChange={(e) => setMode(e.target.value as typeof mode)} aria-label={t('Хэлбэр', 'Format')}>
              <option value="offline">{t('Танхимд', 'In person')}</option>
              <option value="online">{t('Онлайн', 'Online')}</option>
            </Select>
            <Field label={t('Тэмдэглэл (заавал биш, зөвхөн сэтгэл зүйч харна)', 'Note (optional, counsellor only)')}>{(id) => <Textarea id={id} rows={2} value={note} onChange={(e) => setNote(e.target.value)} />}</Field>
            <Button className="justify-self-start" disabled={!slot} onClick={() => void run(async () => { await bookCounseling(actor, slot, mode, note.trim()); setSlot(''); setNote('') }, t('Цаг захиалагдлаа', 'Booked'))}>{t('Захиалах', 'Book')}</Button>
          </div>
          {mine.length ? (
            <ul className="mt-4 grid gap-1.5 border-t border-line pt-3">
              {mine.map((a) => (
                <li key={a.id} className="flex items-center justify-between gap-2 text-[13.5px]">
                  <span>{fmtDateTime(a.slot, lang)} · {a.mode === 'online' ? t('онлайн', 'online') : t('танхим', 'in person')}</span>
                  {a.status === 'booked' && new Date(a.slot).getTime() > Date.now() ? (
                    <Button size="sm" variant="ghost" onClick={() => void run(() => setAppointmentStatus(actor, a.id, 'cancelled'), t('Цуцлагдлаа', 'Cancelled'))}>{t('Цуцлах', 'Cancel')}</Button>
                  ) : (
                    <Badge tone={a.status === 'done' ? 'leaf' : 'neutral'}>{a.status === 'done' ? t('Болсон', 'Done') : a.status === 'cancelled' ? t('Цуцалсан', 'Cancelled') : t('Өнгөрсөн', 'Past')}</Badge>
                  )}
                </li>
              ))}
            </ul>
          ) : null}
        </Card>

        {myMoods.length ? (
          <Card className="p-5">
            <h2 className="text-[15px] font-semibold text-ink">{t('Миний сэтгэл санааны явц', 'My mood over time')}</h2>
            <div className="mt-3 flex h-24 items-end gap-2" role="img" aria-label={t('Сүүлийн долоо хоногуудын сэтгэл санаа', 'Mood in recent weeks')}>
              {myMoods.map((m) => (
                <div key={m.id} className="flex flex-1 flex-col items-center gap-1">
                  <div className={cn('w-full rounded-t-[6px]', m.mood >= 4 ? 'bg-leaf' : m.mood === 3 ? 'bg-brand' : 'bg-warn')} style={{ height: `${m.mood * 18}px` }} />
                  <span className="text-[10px] text-muted">{m.week.slice(-3)}</span>
                </div>
              ))}
            </div>
            <p className="mt-2 text-[12px] text-muted">{t('Зөвхөн танд харагдана. Нүүр самбараас долоо хоног бүр тэмдэглэнэ.', 'Only you see this. Log it weekly from the dashboard.')}</p>
          </Card>
        ) : null}
      </div>

      {published.length ? (
        <section className="lg:col-span-2">
          <h2 className="mb-3 text-[15px] font-semibold text-ink">{t('Нийтлэгдсэн асуулт, хариулт', 'Published questions & answers')}</h2>
          <ul className="grid gap-3 md:grid-cols-2">
            {published.map((q) => (
              <li key={q.id}>
                <Card className="p-4">
                  <Badge>{q.topic}</Badge>
                  <p className="mt-2 text-[14px] font-medium text-ink">{q.text}</p>
                  <p className="mt-2 text-[13.5px] leading-6 text-ink-2">{q.answer}</p>
                </Card>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  )
}

function Desk() {
  const { t, lang } = useLang()
  const actor = useActor()!
  const { run } = useToast()
  const qs = useTable('wellbeing_questions')
  const appts = useTable('counseling_appointments')
  const moods = useTable('mood_checkins')
  const profiles = useTable('profiles')
  const [draft, setDraft] = useState<Record<string, { a: string; pub: boolean }>>({})
  const open = qs.filter((q) => q.status === 'open').sort((a, b) => a.created_at.localeCompare(b.created_at))
  const upcoming = appts.filter((a) => a.status === 'booked').sort((a, b) => a.slot.localeCompare(b.slot))
  const wk = weekKey()
  const thisWeek = useMemo(() => moods.filter((m) => m.week === wk), [moods, wk])
  const MIN_N = 5
  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
      <section>
        <h2 className="mb-3 text-[15px] font-semibold text-ink">{t('Хариулаагүй асуултууд', 'Open questions')} · {open.length}</h2>
        {!open.length ? <Empty icon={<HeartHandshake />} title={t('Бүх асуултад хариулсан', 'All questions answered')} /> : null}
        <ul className="grid gap-3">
          {open.map((q) => {
            const d = draft[q.id] || { a: '', pub: false }
            return (
              <li key={q.id}>
                <Card className="p-4">
                  <p className="text-[12px] text-muted">{q.topic} · {relative(q.created_at, lang)} · <span className="font-mono">{q.receipt}</span></p>
                  <p className="mt-1 text-[14px] text-ink">{q.text}</p>
                  <Textarea className="mt-3" rows={3} value={d.a} onChange={(e) => setDraft({ ...draft, [q.id]: { ...d, a: e.target.value } })} placeholder={t('Хариу…', 'Answer…')} aria-label={t('Хариу', 'Answer')} />
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                    <Checkbox checked={d.pub} onChange={(v) => setDraft({ ...draft, [q.id]: { ...d, pub: v } })} label={t('Бусдад хэрэгтэй тул нийтлэх', 'Publish (useful to others)')} />
                    <Button size="sm" disabled={d.a.trim().length < 10} onClick={() => void run(() => answerQuestion(actor, q.id, d.a.trim(), d.pub), t('Хариулагдлаа', 'Answered'))}>{t('Хариулах', 'Answer')}</Button>
                  </div>
                </Card>
              </li>
            )
          })}
        </ul>
      </section>
      <aside className="grid content-start gap-6">
        <Card className="p-5">
          <h2 className="text-[15px] font-semibold text-ink">{t('Захиалгууд', 'Appointments')}</h2>
          <ul className="mt-3 grid gap-2">
            {upcoming.map((a) => {
              const who = profiles.find((p) => p.id === a.user_id)
              return (
                <li key={a.id} className="rounded-item border border-line p-3 text-[13.5px]">
                  <p className="font-semibold text-ink">{fmtDateTime(a.slot, lang)} · {a.mode === 'online' ? t('онлайн', 'online') : t('танхим', 'in person')}</p>
                  <p className="text-muted">{who?.full_name} ({who?.email})</p>
                  {a.note ? <p className="mt-1 text-ink-2">{a.note}</p> : null}
                  <div className="mt-2 flex gap-1.5">
                    <Button size="sm" variant="leaf" onClick={() => void run(() => setAppointmentStatus(actor, a.id, 'done'))}>{t('Болсон', 'Done')}</Button>
                    <Button size="sm" variant="ghost" onClick={() => void run(() => setAppointmentStatus(actor, a.id, 'cancelled'))}>{t('Цуцлах', 'Cancel')}</Button>
                  </div>
                </li>
              )
            })}
            {!upcoming.length ? <li className="text-[13px] text-muted">{t('Захиалга алга.', 'No bookings.')}</li> : null}
          </ul>
        </Card>
        <Card className="p-5">
          <h2 className="text-[15px] font-semibold text-ink">{t('Энэ долоо хоногийн сэтгэл санаа', 'This week’s mood')}</h2>
          {thisWeek.length >= MIN_N ? (
            <ul className="mt-3 grid gap-1.5">
              {[5, 4, 3, 2, 1].map((v) => {
                const n = thisWeek.filter((m) => m.mood === v).length
                return (
                  <li key={v} className="flex items-center gap-2 text-[12.5px]">
                    <span className="w-5 text-right">{['', '😣', '🙁', '😐', '🙂', '😄'][v]}</span>
                    <span className="h-2 flex-1 rounded-full bg-canvas"><span className="block h-full rounded-full bg-brand" style={{ width: `${(n / thisWeek.length) * 100}%` }} /></span>
                    <span className="w-6 tabular-nums text-muted">{n}</span>
                  </li>
                )
              })}
            </ul>
          ) : (
            <p className="mt-2 text-[13px] text-muted">{t(`Нууцлалын үүднээс ${MIN_N}-аас доош хариулттай үед харуулахгүй (одоо ${thisWeek.length}).`, `Hidden below ${MIN_N} responses for privacy (now ${thisWeek.length}).`)}</p>
          )}
        </Card>
      </aside>
    </div>
  )
}
