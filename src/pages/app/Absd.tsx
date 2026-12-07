import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { Briefcase, Building, CalendarDays, Info, Users } from 'lucide-react'
import { programLabel, useLang } from '@/lib/i18n'
import { fmtDate, fmtDateTime } from '@/lib/time'
import { useAuth } from '@/data/auth'
import { useTable } from '@/data/store'
import { withdraw } from '@/data/actions/work'
import { useActor } from '@/hooks/data'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Badge, Empty, PageHeader, Tabs } from '@/components/ui/misc'
import { useToast } from '@/components/ui/toast'
import { Countdown, FileList } from '../shared'
import { ApplyDialog, StatusBadge, StatusTimeline } from './applications'

/* АБСД (ажлын байранд суурилсан дадлага) and internships: browse open
   places, apply (max 2 АБСД at once), follow every status change. */

type Tab = 'open' | 'mine' | 'overview'

export default function Absd() {
  const { t, lang } = useLang()
  const { has, userId, profile } = useAuth()
  const actor = useActor()
  const { run } = useToast()
  const [params, setParams] = useSearchParams()
  const positions = useTable('positions')
  const orgs = useTable('organizations')
  const apps = useTable('applications')
  const [kind, setKind] = useState<'all' | 'absd' | 'internship'>('all')
  const [applyTo, setApplyTo] = useState<string | null>(null)
  const isStudent = has('student')
  const isStaff = has('teacher', 'head', 'admin')
  const tab = (params.get('tab') as Tab) || (isStudent ? 'open' : 'overview')
  const setTab = (v: Tab) => setParams(v === 'open' ? {} : { tab: v }, { replace: true })

  const orgMap = useMemo(() => new Map(orgs.map((o) => [o.id, o])), [orgs])
  const myApps = apps.filter((a) => a.kind === 'position' && a.applicant_id === userId).sort((a, b) => b.created_at.localeCompare(a.created_at))
  const appliedTo = new Set(myApps.filter((a) => a.status !== 'withdrawn').map((a) => a.ref_id))
  const now = Date.now()
  const open = positions
    .filter((p) => p.status === 'open' && new Date(p.deadline).getTime() > now && (kind === 'all' || p.kind === kind))
    .sort((a, b) => a.deadline.localeCompare(b.deadline))
  const activeAbsd = myApps.filter((a) => !['withdrawn', 'rejected'].includes(a.status) && positions.find((p) => p.id === a.ref_id)?.kind === 'absd').length

  const tabs = [
    ...(isStudent ? [{ value: 'open' as Tab, label: t('Нээлттэй байр', 'Open places'), count: open.length }, { value: 'mine' as Tab, label: t('Миний өргөдөл', 'My applications'), count: myApps.length }] : []),
    ...(isStaff ? [{ value: 'overview' as Tab, label: t('Тэнхимийн тойм', 'Department overview') }] : []),
  ]

  return (
    <div>
      <PageHeader
        title={t('АБСД ба дадлага', 'Work-based learning & internships')}
        description={t('Ажлын байранд суурилсан дадлага (АБСД) болон дадлагын байрууд. Байгууллагын өмнөх дадлагажигчдын туршлагыг харж, өргөдлөө нэг дороос хянаарай.', 'Work-based learning (АБСД) and internship places. See what earlier interns said, apply, and follow every step in one place.')}
      />
      {tabs.length > 1 ? <Tabs tabs={tabs} value={tab} onChange={setTab} className="mb-5" /> : null}

      {tab === 'open' && isStudent ? (
        <>
          <div className="mb-4 flex flex-wrap items-center gap-2">
            {(['all', 'absd', 'internship'] as const).map((k) => (
              <button key={k} type="button" aria-pressed={kind === k} onClick={() => setKind(k)} className={'h-8 rounded-full border px-3 text-[13px] font-medium ' + (kind === k ? 'border-brand bg-brand text-white' : 'border-line bg-white text-ink-2')}>
                {k === 'all' ? t('Бүгд', 'All') : k === 'absd' ? 'АБСД' : t('Дадлага', 'Internship')}
              </button>
            ))}
            <p className="ml-auto inline-flex items-center gap-1.5 text-[12.5px] text-muted">
              <Info className="size-3.5" aria-hidden /> {t(`АБСД-д идэвхтэй ${activeAbsd}/2 өргөдөл`, `${activeAbsd}/2 active АБСД applications`)}
            </p>
          </div>
          {!open.length ? (
            <Empty icon={<Briefcase />} title={t('Одоогоор нээлттэй байр алга', 'No open places right now')}>{t('Шинэ байр нээгдэхэд мэдэгдэл очно.', 'You will be notified when new places open.')}</Empty>
          ) : (
            <ul className="grid gap-4 lg:grid-cols-2">
              {open.map((p) => {
                const o = orgMap.get(p.org_id)
                const fits = (!p.years.length || p.years.includes(profile?.year || 0)) && (!p.programs.length || p.programs.includes(profile?.program || ''))
                const taken = apps.filter((a) => a.ref_id === p.id && ['accepted', 'in_progress', 'completed'].includes(a.status)).length
                return (
                  <li key={p.id}>
                    <Card className="flex h-full flex-col p-5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Badge tone={p.kind === 'absd' ? 'navy' : 'brand'}>{p.kind === 'absd' ? 'АБСД' : t('Дадлага', 'Internship')}</Badge>
                        {p.is_demo ? <Badge tone="demo">{t('Жишээ', 'Sample')}</Badge> : null}
                        {!fits ? <Badge tone="warn">{t('Таны курс/хөтөлбөрт заагаагүй', 'Not listed for your year/programme')}</Badge> : null}
                        <span className="ml-auto"><Countdown iso={p.deadline} /></span>
                      </div>
                      <h2 className="mt-3 text-[16.5px] font-semibold text-ink">{p.title}</h2>
                      <p className="mt-0.5 flex items-center gap-1.5 text-[13px] text-muted">
                        <Building className="size-3.5" aria-hidden /> {o?.name} · {o?.industry}
                      </p>
                      <p className="mt-3 text-[14px] leading-6 text-ink-2">{p.description}</p>
                      <div className="mt-3 flex flex-wrap gap-1.5">
                        {p.skills.map((s) => (
                          <span key={s} className="rounded-chip bg-canvas px-2 py-0.5 text-[11.5px] font-medium text-ink-2 ring-1 ring-line">{s}</span>
                        ))}
                      </div>
                      {o?.experience_notes ? (
                        <p className="mt-4 rounded-item bg-sky/50 p-3 text-[13px] leading-5 text-ink-2">
                          <b className="font-semibold">{t('Өмнөх дадлагажигчид: ', 'Earlier interns: ')}</b>
                          {o.experience_notes}
                        </p>
                      ) : null}
                      <div className="mt-auto flex flex-wrap items-center justify-between gap-3 pt-4 text-[12.5px] text-muted">
                        <span className="inline-flex items-center gap-3">
                          <span className="inline-flex items-center gap-1"><Users className="size-3.5" aria-hidden /> {taken}/{p.seats} {t('суудал', 'seats')}</span>
                          {p.years.length ? <span>{p.years.join(', ')} {t('-р курс', 'year')}</span> : null}
                          {p.programs.length ? <span className="hidden sm:inline">{p.programs.map((x) => programLabel(x, lang)).join(', ')}</span> : null}
                        </span>
                        {appliedTo.has(p.id) ? (
                          <Button size="sm" variant="secondary" onClick={() => setTab('mine')}>{t('Өргөдлөө харах', 'View application')}</Button>
                        ) : (
                          <Button size="sm" onClick={() => setApplyTo(p.id)} disabled={p.kind === 'absd' && activeAbsd >= 2}>
                            {t('Өргөдөл гаргах', 'Apply')}
                          </Button>
                        )}
                      </div>
                    </Card>
                  </li>
                )
              })}
            </ul>
          )}
        </>
      ) : null}

      {tab === 'mine' && isStudent ? (
        !myApps.length ? (
          <Empty icon={<Briefcase />} title={t('Та өргөдөл гаргаагүй байна', 'You have not applied yet')} action={<Button onClick={() => setTab('open')}>{t('Нээлттэй байр үзэх', 'Browse open places')}</Button>} />
        ) : (
          <ul className="grid gap-4">
            {myApps.map((a) => {
              const p = positions.find((x) => x.id === a.ref_id)
              const o = p ? orgMap.get(p.org_id) : undefined
              const last = a.history[a.history.length - 1]
              return (
                <li key={a.id}>
                  <Card className="p-5">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <h2 className="text-[16px] font-semibold text-ink">{p?.title || '—'}</h2>
                        <p className="text-[13px] text-muted">{o?.name} · {t('Илгээсэн', 'Applied')} {fmtDate(a.created_at, lang)}</p>
                      </div>
                      <StatusBadge s={a.status} />
                    </div>
                    <div className="mt-4 overflow-x-auto pb-1">
                      <StatusTimeline app={a} />
                    </div>
                    {a.status === 'interview' && a.interview_at ? (
                      <p className="mt-4 flex items-center gap-2 rounded-item bg-warn-bg px-3 py-2 text-[13.5px] text-warn">
                        <CalendarDays className="size-4" aria-hidden /> {t('Ярилцлага', 'Interview')}: <b>{fmtDateTime(a.interview_at, lang)}</b>
                        {p?.interview_info ? <span className="text-ink-2">· {p.interview_info}</span> : null}
                      </p>
                    ) : null}
                    {last?.note ? <p className="mt-3 text-[13.5px] text-ink-2"><b>{t('Байгууллагын тэмдэглэл', 'Note from the organisation')}:</b> {last.note}</p> : null}
                    {a.feedback ? <p className="mt-2 text-[13.5px] text-ink-2"><b>{t('Санал', 'Feedback')}:</b> {a.feedback}</p> : null}
                    {a.cv ? <FileList files={[a.cv]} className="mt-3" /> : null}
                    <div className="mt-4 flex flex-wrap gap-2">
                      {['applied', 'under_review', 'interview'].includes(a.status) && actor ? (
                        <Button size="sm" variant="ghost" className="text-must" onClick={() => { if (confirm(t('Өргөдлөө цуцлах уу?', 'Withdraw this application?'))) void run(() => withdraw(actor, a.id), t('Цуцаллаа', 'Withdrawn')) }}>
                          {t('Өргөдөл цуцлах', 'Withdraw')}
                        </Button>
                      ) : null}
                      {a.status === 'completed' ? (
                        <Link to="/app/portfolio" className="text-[13px] font-semibold text-leaf">{t('Гэрчилгээ портфолиод нэмэгдсэн →', 'Certificate added to your portfolio →')}</Link>
                      ) : null}
                    </div>
                  </Card>
                </li>
              )
            })}
          </ul>
        )
      ) : null}

      {tab === 'overview' && isStaff ? <Overview /> : null}

      {applyTo ? <ApplyDialog kind="position" refId={applyTo} title={positions.find((p) => p.id === applyTo)?.title || ''} onClose={() => setApplyTo(null)} /> : null}
    </div>
  )
}

/** Staff monitoring: every position with its application funnel. */
function Overview() {
  const { t, lang } = useLang()
  const positions = useTable('positions')
  const orgs = useTable('organizations')
  const apps = useTable('applications')
  const rows = positions
    .map((p) => {
      const list = apps.filter((a) => a.ref_id === p.id && a.status !== 'withdrawn')
      const c = (s: string[]) => list.filter((a) => s.includes(a.status)).length
      return { p, total: list.length, review: c(['applied', 'under_review', 'interview']), placed: c(['accepted', 'in_progress', 'completed']), done: c(['completed']) }
    })
    .sort((a, b) => b.p.deadline.localeCompare(a.p.deadline))
  return (
    <div className="overflow-x-auto rounded-panel border border-line bg-white shadow-soft">
      <table className="w-full min-w-[720px] text-left text-[13.5px]">
        <thead className="border-b border-line bg-canvas text-[12px] font-semibold text-muted">
          <tr>
            <th className="px-4 py-2.5">{t('Байр', 'Place')}</th>
            <th className="px-4 py-2.5">{t('Байгууллага', 'Organisation')}</th>
            <th className="px-4 py-2.5">{t('Хугацаа', 'Deadline')}</th>
            <th className="px-4 py-2.5 text-right">{t('Өргөдөл', 'Applied')}</th>
            <th className="px-4 py-2.5 text-right">{t('Хянагдаж буй', 'In review')}</th>
            <th className="px-4 py-2.5 text-right">{t('Тэнцсэн', 'Placed')}</th>
            <th className="px-4 py-2.5 text-right">{t('Дууссан', 'Completed')}</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {rows.map(({ p, total, review, placed, done }) => (
            <tr key={p.id}>
              <td className="px-4 py-2.5">
                <span className="font-medium text-ink">{p.title}</span> <Badge className="ml-1">{p.kind === 'absd' ? 'АБСД' : t('Дадлага', 'Intern')}</Badge> {p.status === 'closed' ? <Badge tone="neutral">{t('Хаагдсан', 'Closed')}</Badge> : null}
              </td>
              <td className="px-4 py-2.5 text-ink-2">{orgs.find((o) => o.id === p.org_id)?.name}</td>
              <td className="px-4 py-2.5 text-ink-2">{fmtDate(p.deadline, lang)}</td>
              <td className="px-4 py-2.5 text-right tabular-nums">{total}</td>
              <td className="px-4 py-2.5 text-right tabular-nums">{review}</td>
              <td className="px-4 py-2.5 text-right tabular-nums">{placed}/{p.seats}</td>
              <td className="px-4 py-2.5 text-right tabular-nums">{done}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
