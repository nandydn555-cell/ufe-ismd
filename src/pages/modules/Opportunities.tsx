import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router'
import { Bookmark, BookmarkCheck, ChevronDown, ExternalLink, Lightbulb, Plus, Search, Sparkles } from 'lucide-react'
import type { Funding, Opportunity, OppType } from '@/types/db'
import { INTERESTS, OPP_L, pickL, programLabel, PROGRAMS, SKILLS, useLang } from '@/lib/i18n'
import { fmtDate, fromLocalInput, toLocalInput } from '@/lib/time'
import { matchOpportunity, type MatchResult } from '@/lib/match'
import { cn } from '@/lib/utils'
import { useAuth } from '@/data/auth'
import { store, useTable } from '@/data/store'
import { addOpportunityTip, suggestOpportunity, toggleSaveOpportunity } from '@/data/actions/work'
import { useActor } from '@/hooks/data'
import { Button } from '@/components/ui/button'
import { ChipSelect, Field, Input, Select, Textarea } from '@/components/ui/form'
import { Badge, Dialog, Empty, PageHeader, Tabs } from '@/components/ui/misc'
import { useToast } from '@/components/ui/toast'
import { Countdown, LoginPrompt, useBase } from '../shared'

const TYPES: OppType[] = ['scholarship', 'exchange', 'international', 'competition', 'hackathon', 'internship', 'training', 'career']
const FUND_L: Record<Funding, [string, string]> = { full: ['Бүрэн санхүүжилттэй', 'Fully funded'], partial: ['Хэсэгчлэн', 'Partly funded'], none: ['Санхүүжилтгүй', 'Not funded'] }

export default function Opportunities() {
  const { t, lang } = useLang()
  const base = useBase()
  const { userId, profile, roles } = useAuth()
  const opps = useTable('opportunities')
  const saved = useTable('saved_opportunities')
  const [params, setParams] = useSearchParams()
  const [q, setQ] = useState('')
  const [type, setType] = useState<OppType | ''>('')
  const [sort, setSort] = useState<'match' | 'deadline'>('match')
  const [open, setOpen] = useState<string | null>(() => params.get('focus'))
  const [suggest, setSuggest] = useState(false)
  const tab = params.get('saved') ? 'saved' : 'all'
  const signedIn = !!userId && base === '/app'
  const isStudent = roles.includes('student')

  const mySaved = useMemo(() => new Map(saved.filter((s) => s.user_id === userId).map((s) => [s.opportunity_id, s])), [saved, userId])
  const scored = useMemo(() => {
    const now = Date.now()
    return opps
      .filter((o) => o.status === 'approved' || (signedIn && o.suggested_by === userId))
      .map((o) => ({ o, m: signedIn && profile && isStudent ? matchOpportunity(o, profile) : null, closed: !!o.deadline && new Date(o.deadline).getTime() < now }))
  }, [opps, signedIn, profile, isStudent, userId])

  const list = useMemo(() => {
    const s = q.trim().toLowerCase()
    return scored
      .filter(({ o }) => (tab === 'saved' ? mySaved.has(o.id) : true))
      .filter(({ o }) => !type || o.type === type)
      .filter(({ o }) => !s || [o.title, o.provider, o.country, o.description].join(' ').toLowerCase().includes(s))
      .sort((a, b) => Number(a.closed) - Number(b.closed) || (sort === 'match' && a.m && b.m ? b.m.percent - a.m.percent : (a.o.deadline || '9').localeCompare(b.o.deadline || '9')))
  }, [scored, tab, mySaved, type, q, sort])

  return (
    <div>
      <PageHeader
        title={t('Боломжийн төв', 'Opportunity Hub')}
        description={t('Тэтгэлэг, солилцоо, тэмцээн, хакатон, дадлага, ажлын байр. Тохирох хувийг таны курс, хөтөлбөр, ур чадвар, сонирхлоор тооцож, шалтгааныг нь харуулна.', 'Scholarships, exchanges, competitions, hackathons, internships and jobs. Match scores come from your year, programme, skills and interests — always with the reasons.')}
        actions={
          signedIn ? (
            <Button variant="secondary" onClick={() => setSuggest(true)}>
              <Plus aria-hidden /> {t('Боломж санал болгох', 'Suggest an opportunity')}
            </Button>
          ) : null
        }
      />
      {!signedIn ? <LoginPrompt text={t('Танд хэр тохирохыг харах, хадгалж сануулга авахын тулд нэвтэрнэ үү.', 'Sign in to see how well each one fits you and to save it with reminders.')} /> : null}
      {signedIn ? (
        <Tabs
          className="mb-4"
          value={tab}
          onChange={(v) => setParams(v === 'saved' ? { saved: '1' } : {})}
          tabs={[
            { value: 'all', label: t('Бүх боломж', 'All') },
            { value: 'saved', label: t('Хадгалсан', 'Saved'), count: mySaved.size },
          ]}
        />
      ) : null}
      <div className="my-5 grid gap-2 sm:grid-cols-[1fr_200px_180px]">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
          <Input className="pl-9" placeholder={t('Хайх…', 'Search…')} value={q} onChange={(e) => setQ(e.target.value)} aria-label={t('Боломж хайх', 'Search opportunities')} />
        </div>
        <Select value={type} onChange={(e) => setType(e.target.value as OppType | '')} aria-label={t('Төрөл', 'Type')}>
          <option value="">{t('Бүх төрөл', 'All types')}</option>
          {TYPES.map((x) => (
            <option key={x} value={x}>{pickL(OPP_L, x, lang)}</option>
          ))}
        </Select>
        <Select value={sort} onChange={(e) => setSort(e.target.value as 'match' | 'deadline')} aria-label={t('Эрэмбэ', 'Sort')}>
          {signedIn && isStudent ? <option value="match">{t('Надад тохирох', 'Best match')}</option> : null}
          <option value="deadline">{t('Хугацаа ойртсон', 'Deadline soonest')}</option>
        </Select>
      </div>

      {!list.length ? (
        <Empty icon={<Sparkles />} title={tab === 'saved' ? t('Хадгалсан боломж алга', 'Nothing saved yet') : t('Боломж олдсонгүй', 'No opportunities found')}>
          {tab === 'saved' ? t('Сонирхсон боломжоо хадгалбал Deadline Radar сануулна.', 'Save an opportunity and Deadline Radar will remind you.') : null}
        </Empty>
      ) : (
        <ul className="grid gap-3">
          {list.map(({ o, m, closed }) => (
            <OppRow key={o.id} o={o} m={m} closed={closed} open={open === o.id} onToggle={() => setOpen(open === o.id ? null : o.id)} signedIn={signedIn} />
          ))}
        </ul>
      )}
      {suggest ? <SuggestDialog onClose={() => setSuggest(false)} /> : null}
    </div>
  )
}

function MatchRing({ m }: { m: MatchResult }) {
  const r = 18
  const c = 2 * Math.PI * r
  const tone = m.percent >= 70 ? '#2e7d5b' : m.percent >= 45 ? '#0052cc' : '#94a3b8'
  return (
    <span className="relative grid size-12 shrink-0 place-items-center" aria-hidden>
      <svg viewBox="0 0 44 44" className="absolute inset-0 -rotate-90">
        <circle cx="22" cy="22" r={r} fill="none" stroke="#e2e8f0" strokeWidth="4" />
        <circle cx="22" cy="22" r={r} fill="none" stroke={tone} strokeWidth="4" strokeLinecap="round" strokeDasharray={`${(m.percent / 100) * c} ${c}`} />
      </svg>
      <span className="text-[12px] font-bold tabular-nums text-ink">{m.percent}%</span>
    </span>
  )
}

function OppRow({ o, m, closed, open, onToggle, signedIn }: { o: Opportunity; m: MatchResult | null; closed: boolean; open: boolean; onToggle: () => void; signedIn: boolean }) {
  const { t, lang } = useLang()
  const { userId } = useAuth()
  const actor = useActor()
  const saved = useTable('saved_opportunities').find((s) => s.user_id === userId && s.opportunity_id === o.id)
  const { run } = useToast()
  const [tip, setTip] = useState('')
  return (
    <li className={cn('rounded-panel border border-line bg-white shadow-soft', closed && 'opacity-70')}>
      <div className="flex gap-4 p-4 md:p-5">
        {m ? <MatchRing m={m} /> : null}
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <Badge tone="brand">{pickL(OPP_L, o.type, lang)}</Badge>
            <Badge tone={o.funding === 'full' ? 'leaf' : 'neutral'}>{lang === 'en' ? FUND_L[o.funding][1] : FUND_L[o.funding][0]}</Badge>
            {o.deadline ? <Countdown iso={o.deadline} /> : <Badge>{t('Тогтмол', 'Rolling')}</Badge>}
            {o.status === 'pending' ? <Badge tone="warn">{t('Хянагдаж байна', 'Pending review')}</Badge> : null}
            {o.is_demo ? <Badge tone="demo">{t('Жишээ', 'Sample')}</Badge> : null}
            {m && !m.eligible ? <Badge tone="must">{t('Шалгуур хангахгүй', 'Not eligible')}</Badge> : null}
          </div>
          <h3 className="mt-1.5 text-[16px] font-semibold leading-6 text-ink">{o.title}</h3>
          <p className="text-[13px] text-muted">
            {o.provider} · {o.country}
            {o.deadline ? ` · ${t('Хугацаа', 'Deadline')}: ${fmtDate(o.deadline, lang)}` : ''}
          </p>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-2">
          {signedIn ? (
            <Button size="sm" variant={saved ? 'soft' : 'secondary'} aria-pressed={!!saved} onClick={() => void run(() => toggleSaveOpportunity(userId!, o))}>
              {saved ? <BookmarkCheck aria-hidden /> : <Bookmark aria-hidden />} <span className="hidden sm:inline">{saved ? t('Хадгалсан', 'Saved') : t('Хадгалах', 'Save')}</span>
            </Button>
          ) : null}
          <button type="button" onClick={onToggle} aria-expanded={open} className="inline-flex items-center gap-1 text-[12.5px] font-semibold text-brand">
            {open ? t('Хураах', 'Less') : t('Дэлгэрэнгүй', 'Details')} <ChevronDown className={cn('size-4 transition-transform', open && 'rotate-180')} aria-hidden />
          </button>
        </div>
      </div>
      {open ? (
        <div className="grid gap-5 border-t border-line px-4 py-4 md:grid-cols-[1.3fr_1fr] md:px-5">
          <div>
            <p className="whitespace-pre-line text-[14px] leading-6 text-ink-2">{o.description}</p>
            <dl className="mt-4 grid gap-1.5 text-[13px]">
              {o.years.length ? <div><dt className="inline text-muted">{t('Курс', 'Years')}: </dt><dd className="inline">{o.years.join(', ')}</dd></div> : null}
              {o.programs.length ? <div><dt className="inline text-muted">{t('Хөтөлбөр', 'Programmes')}: </dt><dd className="inline">{o.programs.map((p) => programLabel(p, lang)).join(', ')}</dd></div> : null}
              {o.min_gpa ? <div><dt className="inline text-muted">GPA ≥ </dt><dd className="inline">{o.min_gpa}</dd></div> : null}
              {o.language ? <div><dt className="inline text-muted">{t('Хэл', 'Language')}: </dt><dd className="inline">{o.language}</dd></div> : null}
            </dl>
            {o.link ? (
              <a href={o.link} target="_blank" rel="noreferrer" className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-brand hover:underline">
                {t('Албан ёсны хуудас', 'Official page')} <ExternalLink className="size-4" aria-hidden />
              </a>
            ) : null}
            {o.tips.length || signedIn ? (
              <div className="mt-5">
                <p className="flex items-center gap-1.5 text-[13px] font-semibold text-ink-2">
                  <Lightbulb className="size-4 text-[#e0a030]" aria-hidden /> {t('Өмнө нь оролцсон оюутнуудын зөвлөгөө', 'Tips from students who applied before')}
                </p>
                <ul className="mt-2 grid gap-1.5">
                  {o.tips.map((x, i) => (
                    <li key={i} className="rounded-item bg-canvas px-3 py-2 text-[13px] text-ink-2">
                      <b className="text-ink">{x.author}</b> — {x.text}
                    </li>
                  ))}
                </ul>
                {signedIn && actor ? (
                  <form
                    className="mt-2 flex gap-2"
                    onSubmit={(e) => {
                      e.preventDefault()
                      void run(async () => {
                        await addOpportunityTip(actor, o.id, tip)
                        setTip('')
                      })
                    }}
                  >
                    <Input value={tip} onChange={(e) => setTip(e.target.value)} placeholder={t('Зөвлөгөө нэмэх…', 'Add a tip…')} aria-label={t('Зөвлөгөө', 'Tip')} className="h-9" />
                    <Button type="submit" size="sm" variant="secondary" disabled={!tip.trim()}>{t('Нэмэх', 'Add')}</Button>
                  </form>
                ) : null}
              </div>
            ) : null}
          </div>
          <div className="grid content-start gap-4">
            {m ? (
              <div className="rounded-item bg-canvas p-4">
                <p className="text-[13px] font-semibold text-ink">{t(`Яагаад ${m.percent}% вэ?`, `Why ${m.percent}%?`)}</p>
                <ul className="mt-2 grid gap-1.5">
                  {m.rules.map((r) => (
                    <li key={r.key} className="flex items-start gap-2 text-[12.5px] leading-5">
                      <span className={cn('mt-1 size-2 shrink-0 rounded-full', r.score >= 0.99 ? 'bg-leaf' : r.score > 0 ? 'bg-[#e0a030]' : 'bg-must')} aria-hidden />
                      <span className="text-ink-2">
                        {lang === 'en' ? r.en : r.mn} <span className="text-muted">({r.weight}%)</span>
                      </span>
                    </li>
                  ))}
                </ul>
                <p className="mt-2 text-[11.5px] text-muted">{t('Дүрэм дээр суурилсан тооцоо. Профайлаа шинэчилбэл өөрчлөгдөнө.', 'Rule-based. Updates when you edit your profile.')}</p>
              </div>
            ) : null}
            {saved ? <SavedPanel id={saved.id} /> : null}
          </div>
        </div>
      ) : null}
    </li>
  )
}

function SavedPanel({ id }: { id: string }) {
  const { t } = useLang()
  const s = useTable('saved_opportunities').find((x) => x.id === id)
  const { run } = useToast()
  if (!s) return null
  return (
    <div className="rounded-item border border-sky-2 bg-sky/40 p-4">
      <p className="text-[13px] font-semibold text-ink">{t('Миний бэлтгэл', 'My checklist')}</p>
      <ul className="mt-2 grid gap-1">
        {s.checklist.map((c, i) => (
          <li key={i}>
            <label className="flex cursor-pointer items-center gap-2 text-[13px] text-ink-2">
              <input type="checkbox" className="accent-[#0052cc]" checked={c.done} onChange={() => void run(() => store.update('saved_opportunities', s.id, { checklist: s.checklist.map((x, j) => (j === i ? { ...x, done: !x.done } : x)) }))} />
              <span className={cn(c.done && 'text-muted line-through')}>{c.label}</span>
            </label>
          </li>
        ))}
      </ul>
      <label className="mt-3 flex items-center gap-2 text-[12.5px] text-ink-2">
        {t('Сануулах', 'Remind me')}
        <select className="h-7 rounded-[6px] border border-line bg-white px-1 text-[12.5px]" value={s.remind_days} onChange={(e) => void run(() => store.update('saved_opportunities', s.id, { remind_days: Number(e.target.value) }))}>
          {[0, 1, 3, 7, 14].map((d) => (
            <option key={d} value={d}>{d === 0 ? t('үгүй', 'never') : t(`${d} хоногийн өмнө`, `${d} days before`)}</option>
          ))}
        </select>
      </label>
    </div>
  )
}

function SuggestDialog({ onClose }: { onClose: () => void }) {
  const { t, lang } = useLang()
  const actor = useActor()!
  const { run } = useToast()
  const [f, setF] = useState({ title: '', type: 'scholarship' as OppType, provider: '', country: 'Монгол', funding: 'partial' as Funding, deadline: null as string | null, years: [] as number[], programs: [] as string[], skills: [] as string[], interests: [] as string[], min_gpa: null as number | null, language: '', description: '', link: '' })
  const staff = actor.roles.some((r) => r === 'admin' || r === 'head')
  const ok = f.title.trim().length > 3 && f.provider.trim() && (!f.link || /^https?:\/\//.test(f.link))
  return (
    <Dialog
      open
      onClose={onClose}
      size="lg"
      title={t('Боломж санал болгох', 'Suggest an opportunity')}
      description={staff ? t('Админ нэмсэн боломж шууд нийтлэгдэнэ.', 'Added by an admin — published immediately.') : t('Админ хянасны дараа нийтлэгдэнэ.', 'Published after an admin reviews it.')}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>{t('Болих', 'Cancel')}</Button>
          <Button disabled={!ok} onClick={() => void run(async () => { await suggestOpportunity(actor, f); onClose() }, staff ? t('Нийтлэгдлээ', 'Published') : t('Санал илгээгдлээ', 'Suggestion sent'))}>
            {t('Илгээх', 'Submit')}
          </Button>
        </>
      }
    >
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t('Нэр', 'Title')} required className="sm:col-span-2">{(id) => <Input id={id} value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} />}</Field>
        <Field label={t('Төрөл', 'Type')}>
          {(id) => (
            <Select id={id} value={f.type} onChange={(e) => setF({ ...f, type: e.target.value as OppType })}>
              {TYPES.map((x) => <option key={x} value={x}>{pickL(OPP_L, x, lang)}</option>)}
            </Select>
          )}
        </Field>
        <Field label={t('Санхүүжилт', 'Funding')}>
          {(id) => (
            <Select id={id} value={f.funding} onChange={(e) => setF({ ...f, funding: e.target.value as Funding })}>
              {(['full', 'partial', 'none'] as Funding[]).map((x) => <option key={x} value={x}>{lang === 'en' ? FUND_L[x][1] : FUND_L[x][0]}</option>)}
            </Select>
          )}
        </Field>
        <Field label={t('Зохион байгуулагч', 'Provider')} required>{(id) => <Input id={id} value={f.provider} onChange={(e) => setF({ ...f, provider: e.target.value })} />}</Field>
        <Field label={t('Улс', 'Country')}>{(id) => <Input id={id} value={f.country} onChange={(e) => setF({ ...f, country: e.target.value })} />}</Field>
        <Field label={t('Эцсийн хугацаа', 'Deadline')}>{(id) => <Input id={id} type="datetime-local" value={toLocalInput(f.deadline)} onChange={(e) => setF({ ...f, deadline: fromLocalInput(e.target.value) })} />}</Field>
        <Field label={t('Линк', 'Link')} hint="https://…">{(id) => <Input id={id} type="url" value={f.link} onChange={(e) => setF({ ...f, link: e.target.value })} />}</Field>
        <Field label={t('Тайлбар', 'Description')} className="sm:col-span-2">{(id) => <Textarea id={id} rows={4} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} />}</Field>
        <div className="sm:col-span-2">
          <p className="mb-2 text-[13px] font-semibold text-ink-2">{t('Курс', 'Years')}</p>
          <ChipSelect options={[1, 2, 3, 4]} value={f.years} onChange={(v) => setF({ ...f, years: v })} render={(y) => t(`${y}-р курс`, `Year ${y}`)} />
        </div>
        <div className="sm:col-span-2">
          <p className="mb-2 text-[13px] font-semibold text-ink-2">{t('Хөтөлбөр', 'Programmes')}</p>
          <ChipSelect options={PROGRAMS as readonly string[]} value={f.programs} onChange={(v) => setF({ ...f, programs: v })} render={(p) => programLabel(p, lang)} />
        </div>
        <div className="sm:col-span-2">
          <p className="mb-2 text-[13px] font-semibold text-ink-2">{t('Шаардлагатай ур чадвар', 'Skills')}</p>
          <ChipSelect options={SKILLS} value={f.skills} onChange={(v) => setF({ ...f, skills: v })} />
        </div>
        <div className="sm:col-span-2">
          <p className="mb-2 text-[13px] font-semibold text-ink-2">{t('Сонирхол', 'Interests')}</p>
          <ChipSelect options={INTERESTS} value={f.interests} onChange={(v) => setF({ ...f, interests: v })} />
        </div>
      </div>
    </Dialog>
  )
}
