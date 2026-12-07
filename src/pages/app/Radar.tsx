import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import { CalendarDays, ChevronLeft, ChevronRight, Download, List, Radar as RadarIcon } from 'lucide-react'
import { useRadarItems, type RadarItem, type RadarKind } from '@/hooks/radar'
import { useLang } from '@/lib/i18n'
import { dayKey, fmtDayLabel, fmtTime, monthLabel, toIcs, ubNowParts, urgency, weekdayShort } from '@/lib/time'
import { cn, download, groupBy } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Badge, Empty, PageHeader, useNow } from '@/components/ui/misc'
import { Segmented } from '@/components/ui/form'
import { Countdown, PriorityBadge } from '../shared'

export const KIND_L: Record<RadarKind, [string, string]> = {
  announcement: ['Мэдээ', 'Notice'], opportunity: ['Боломж', 'Opportunity'], interview: ['Ярилцлага', 'Interview'], seminar: ['Семинар', 'Seminar'],
  milestone: ['Төслийн шат', 'Milestone'], mentor: ['Ментор', 'Mentor'], counseling: ['Зөвлөгөө', 'Counselling'], defense: ['Хамгаалалт', 'Defence'], position: ['АБСД / дадлага', 'Placement'],
}
const KIND_TONE: Record<RadarKind, string> = {
  announcement: 'bg-brand', opportunity: 'bg-[#7c5cd6]', interview: 'bg-[#e0a030]', seminar: 'bg-leaf', milestone: 'bg-navy', mentor: 'bg-[#a56a3b]', counseling: 'bg-[#f28cb1]', defense: 'bg-must', position: 'bg-accent',
}

export default function Radar() {
  const { t, lang } = useLang()
  const items = useRadarItems()
  const now = useNow(60_000)
  const [view, setView] = useState<'list' | 'month'>('list')
  const [kinds, setKinds] = useState<RadarKind[]>([])
  const [showPast, setShowPast] = useState(false)
  const filtered = useMemo(() => items.filter((i) => !kinds.length || kinds.includes(i.kind)), [items, kinds])

  const groups = useMemo(() => {
    const upcoming = filtered.filter((i) => showPast || new Date(i.at).getTime() >= now - 86400000)
    return groupBy(upcoming, (i) => urgency(i.at, now))
  }, [filtered, now, showPast])

  const present = Array.from(new Set(items.map((i) => i.kind)))
  const exportIcs = () => download('ismd-deadline-radar.ics', toIcs(filtered.filter((i) => new Date(i.at).getTime() > now).map((i) => ({ uid: i.id, title: i.title, start: i.at, url: location.origin + i.link }))), 'text/calendar;charset=utf-8')

  return (
    <div>
      <PageHeader
        title="Deadline Radar"
        description={t('Танд хамаатай бүх хугацаа нэг дор — мэдээ, хадгалсан боломж, ярилцлага, семинар, төслийн шат.', 'Every deadline that concerns you — notices, saved opportunities, interviews, seminars and milestones.')}
        actions={
          <>
            <Segmented label={t('Харагдац', 'View')} value={view} onChange={setView} options={[{ value: 'list', label: <span className="inline-flex items-center gap-1.5"><List className="size-4" />{t('Жагсаалт', 'List')}</span> }, { value: 'month', label: <span className="inline-flex items-center gap-1.5"><CalendarDays className="size-4" />{t('Сар', 'Month')}</span> }]} />
            <Button variant="secondary" onClick={exportIcs} disabled={!filtered.length}>
              <Download aria-hidden /> .ics
            </Button>
          </>
        }
      />
      <div className="mb-6 flex flex-wrap items-center gap-1.5">
        {present.map((k) => {
          const on = kinds.includes(k)
          return (
            <button key={k} type="button" aria-pressed={on} onClick={() => setKinds(on ? kinds.filter((x) => x !== k) : [...kinds, k])} className={cn('inline-flex h-8 items-center gap-2 rounded-full border px-3 text-[13px] font-medium', on ? 'border-brand bg-brand text-white' : 'border-line bg-white text-ink-2')}>
              <span className={cn('size-2 rounded-full', KIND_TONE[k])} aria-hidden />
              {lang === 'en' ? KIND_L[k][1] : KIND_L[k][0]}
            </button>
          )
        })}
        {view === 'list' ? (
          <label className="ml-auto inline-flex items-center gap-2 text-[13px] text-muted">
            <input type="checkbox" checked={showPast} onChange={(e) => setShowPast(e.target.checked)} className="accent-[#0052cc]" />
            {t('Өнгөрснийг харуулах', 'Show past')}
          </label>
        ) : null}
      </div>

      {!items.length ? (
        <Empty icon={<RadarIcon />} title={t('Radar хоосон байна', 'Your radar is clear')}>
          {t('Боломж хадгалах, семинарт бүртгүүлэх, өргөдөл гаргахад энд автоматаар гарч ирнэ.', 'Save opportunities, register for seminars or apply — they show up here automatically.')}
        </Empty>
      ) : view === 'list' ? (
        <div className="grid gap-8">
          {(
            [
              ['overdue', t('Хугацаа хэтэрсэн', 'Overdue')],
              ['critical', t('24 цагийн дотор', 'Within 24 hours')],
              ['soon', t('3 хоногийн дотор', 'Within 3 days')],
              ['later', t('Дараа нь', 'Later')],
            ] as const
          ).map(([k, label]) =>
            groups[k]?.length ? (
              <section key={k}>
                <h2 className={cn('mb-3 text-[13px] font-bold', k === 'critical' ? 'text-must' : k === 'soon' ? 'text-warn' : 'text-muted')}>
                  {label} · {groups[k].length}
                </h2>
                <ul className="divide-y divide-line overflow-hidden rounded-panel border border-line bg-white">
                  {groups[k].map((i) => (
                    <RadarRow key={i.id} i={i} />
                  ))}
                </ul>
              </section>
            ) : null,
          )}
        </div>
      ) : (
        <MonthView items={filtered} />
      )}
    </div>
  )
}

export function RadarRow({ i }: { i: RadarItem }) {
  const { t, lang } = useLang()
  return (
    <li>
      <Link to={i.link} className={cn('flex items-center gap-4 px-4 py-3.5 hover:bg-canvas', i.done && 'opacity-60')}>
        <span className={cn('h-10 w-1 shrink-0 rounded-full', KIND_TONE[i.kind])} aria-hidden />
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-1.5 text-[12px] text-muted">
            {lang === 'en' ? KIND_L[i.kind][1] : KIND_L[i.kind][0]} · {fmtDayLabel(i.at, lang)} {fmtTime(i.at)}
            {i.priority && i.priority !== 'info' ? <PriorityBadge p={i.priority} /> : null}
            {i.done ? <Badge tone="leaf">✓ {t('Хийсэн', 'Done')}</Badge> : null}
          </span>
          <span className={cn('mt-0.5 block truncate text-[14.5px] font-semibold text-ink', i.done && 'line-through')}>{i.title}</span>
        </span>
        <Countdown iso={i.at} />
      </Link>
    </li>
  )
}

function MonthView({ items }: { items: RadarItem[] }) {
  const { lang, t } = useLang()
  const nowP = ubNowParts()
  const [ym, setYm] = useState({ y: nowP.y, m: nowP.m })
  const byDay = useMemo(() => groupBy(items, (i) => dayKey(i.at)), [items])
  const first = new Date(Date.UTC(ym.y, ym.m - 1, 1))
  const lead = (first.getUTCDay() + 6) % 7
  const daysIn = new Date(Date.UTC(ym.y, ym.m, 0)).getUTCDate()
  const cells = Array.from({ length: Math.ceil((lead + daysIn) / 7) * 7 }, (_, i) => i - lead + 1)
  const todayKey = `${nowP.y}-${String(nowP.m).padStart(2, '0')}-${String(nowP.d).padStart(2, '0')}`
  const shift = (d: number) => setYm(({ y, m }) => (m + d < 1 ? { y: y - 1, m: 12 } : m + d > 12 ? { y: y + 1, m: 1 } : { y, m: m + d }))
  return (
    <div className="overflow-hidden rounded-panel border border-line bg-white shadow-soft">
      <div className="flex items-center justify-between border-b border-line px-4 py-3">
        <Button variant="ghost" size="icon" onClick={() => shift(-1)} aria-label={t('Өмнөх сар', 'Previous month')}>
          <ChevronLeft />
        </Button>
        <p className="font-semibold text-ink">{monthLabel(ym.y, ym.m, lang)}</p>
        <Button variant="ghost" size="icon" onClick={() => shift(1)} aria-label={t('Дараах сар', 'Next month')}>
          <ChevronRight />
        </Button>
      </div>
      <div className="grid grid-cols-7 border-b border-line bg-canvas text-center text-[12px] font-semibold text-muted">
        {weekdayShort(lang).map((d) => (
          <div key={d} className="py-2">{d}</div>
        ))}
      </div>
      <div className="grid grid-cols-7">
        {cells.map((d, i) => {
          const key = `${ym.y}-${String(ym.m).padStart(2, '0')}-${String(d).padStart(2, '0')}`
          const list = d >= 1 && d <= daysIn ? byDay[key] || [] : []
          return (
            <div key={i} className={cn('min-h-[84px] border-b border-r border-line p-1.5 text-[12px] md:min-h-[108px]', (i + 1) % 7 === 0 && 'border-r-0', (d < 1 || d > daysIn) && 'bg-canvas/60')}>
              {d >= 1 && d <= daysIn ? (
                <>
                  <span className={cn('inline-grid size-6 place-items-center rounded-full font-semibold', key === todayKey ? 'bg-brand text-white' : 'text-ink-2')}>{d}</span>
                  <ul className="mt-1 grid gap-1">
                    {list.slice(0, 3).map((it) => (
                      <li key={it.id}>
                        <Link to={it.link} title={it.title} className="flex items-center gap-1 truncate rounded-[5px] bg-sky/60 px-1 py-0.5 text-[11px] font-medium text-ink hover:bg-sky-2">
                          <span className={cn('size-1.5 shrink-0 rounded-full', KIND_TONE[it.kind])} aria-hidden />
                          <span className="truncate">{it.title}</span>
                        </Link>
                      </li>
                    ))}
                    {list.length > 3 ? <li className="px-1 text-[11px] text-muted">+{list.length - 3}</li> : null}
                  </ul>
                </>
              ) : null}
            </div>
          )
        })}
      </div>
    </div>
  )
}
