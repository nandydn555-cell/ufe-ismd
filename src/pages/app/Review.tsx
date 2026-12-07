import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router'
import { Briefcase, ChevronDown, ClipboardCheck, Pencil, Plus, ShieldCheck } from 'lucide-react'
import type { Application, AppStatus, Position } from '@/types/db'
import { APP_STATUS_L, pickL, PROGRAMS, programLabel, SKILLS, useLang } from '@/lib/i18n'
import { fmtDate, fromLocalInput, relative, toLocalInput } from '@/lib/time'
import { cn } from '@/lib/utils'
import { useTable } from '@/data/store'
import { isAdmin } from '@/data/actions/core'
import { nextStatuses, savePosition, setApplicationStatus, setPositionStatus, type PositionInput } from '@/data/actions/work'
import { useActor, useMe, useProfileMap } from '@/hooks/data'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { ChipSelect, Field, Input, Select, Textarea } from '@/components/ui/form'
import { Badge, Dialog, Empty, PageHeader, Tabs } from '@/components/ui/misc'
import { useToast } from '@/components/ui/toast'
import { Countdown, FileList } from '../shared'
import { StatusBadge, StatusTimeline } from './applications'

type Tab = 'applications' | 'positions'

export default function Review() {
  const { t } = useLang()
  const me = useMe()
  const [params, setParams] = useSearchParams()
  const tab = (params.get('tab') as Tab) || 'applications'
  const admin = isAdmin(me)
  const orgId = me.profile.org_id
  const positions = useTable('positions')
  const projects = useTable('projects')
  const apps = useTable('applications')
  const [status, setStatus] = useState<'active' | AppStatus | ''>('active')

  const scope = useMemo(() => {
    const pos = positions.filter((p) => admin || p.org_id === orgId)
    const prj = projects.filter((p) => admin || p.org_id === orgId)
    return { pos, prj, refs: new Map<string, string>([...pos.map((p) => [p.id, p.title] as [string, string]), ...prj.map((p) => [p.id, p.title] as [string, string])]) }
  }, [positions, projects, admin, orgId])

  const list = apps
    .filter((a) => scope.refs.has(a.ref_id) && a.status !== 'withdrawn')
    .filter((a) => (status === 'active' ? ['applied', 'under_review', 'interview', 'accepted', 'in_progress'].includes(a.status) : !status || a.status === status))
    .sort((a, b) => b.created_at.localeCompare(a.created_at))

  return (
    <div>
      <PageHeader
        title={t('Өргөдөл хянах', 'Review applications')}
        description={admin ? t('Админ: бүх байгууллагын өргөдөл, байрыг харж байна.', 'Admin: you see every organisation’s applications and places.') : t('Танай байгууллагын АБСД, дадлага, бичил төслийн өргөдлүүд.', 'Applications to your organisation’s places and micro-projects.')}
      />
      <Tabs
        className="mb-5"
        value={tab}
        onChange={(v) => setParams(v === 'applications' ? {} : { tab: v }, { replace: true })}
        tabs={[
          { value: 'applications', label: t('Өргөдлүүд', 'Applications'), count: apps.filter((a) => scope.refs.has(a.ref_id) && ['applied', 'under_review', 'interview'].includes(a.status)).length },
          { value: 'positions', label: t('Байрууд', 'Places'), count: scope.pos.length },
        ]}
      />
      {tab === 'applications' ? (
        <>
          <div className="mb-4 max-w-[220px]">
            <Select value={status} onChange={(e) => setStatus(e.target.value as typeof status)} aria-label={t('Төлөв', 'Status')}>
              <option value="active">{t('Идэвхтэй', 'Active')}</option>
              <option value="">{t('Бүгд', 'All')}</option>
              {(Object.keys(APP_STATUS_L) as AppStatus[]).filter((s) => s !== 'withdrawn').map((s) => (
                <option key={s} value={s}>{pickL(APP_STATUS_L, s, 'mn')} / {APP_STATUS_L[s][1]}</option>
              ))}
            </Select>
          </div>
          {!list.length ? (
            <Empty icon={<ClipboardCheck />} title={t('Хянах өргөдөл алга', 'Nothing to review')} />
          ) : (
            <ul className="grid gap-3">
              {list.map((a) => (
                <AppCard key={a.id} a={a} refTitle={scope.refs.get(a.ref_id) || '—'} />
              ))}
            </ul>
          )}
        </>
      ) : (
        <Positions list={scope.pos} canCreate={!!orgId} />
      )}
    </div>
  )
}

function AppCard({ a, refTitle }: { a: Application; refTitle: string }) {
  const { t, lang } = useLang()
  const actor = useActor()!
  const { run } = useToast()
  const pmap = useProfileMap()
  const items = useTable('portfolio_items')
  const [open, setOpen] = useState(false)
  const [note, setNote] = useState('')
  const [interviewAt, setInterviewAt] = useState(toLocalInput(a.interview_at))
  const p = pmap.get(a.applicant_id)
  const attached = items.filter((i) => a.portfolio_item_ids.includes(i.id))
  const next = nextStatuses(a.status)
  const act = (s: AppStatus) => {
    if (s === 'interview' && !interviewAt) return void run(async () => { throw new Error(t('Ярилцлагын огноо, цагийг сонгоно уу.', 'Pick the interview date and time.')) })
    void run(() => setApplicationStatus(actor, a.id, s, note.trim(), s === 'interview' ? { interview_at: fromLocalInput(interviewAt) } : s === 'rejected' || s === 'accepted' ? { feedback: note.trim() } : {}), t('Шинэчлэгдлээ', 'Updated')).then(() => setNote(''))
  }
  return (
    <li>
      <Card>
        <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="flex w-full flex-wrap items-center gap-3 px-5 py-4 text-left">
          <span className="min-w-0 flex-1">
            <span className="block text-[15px] font-semibold text-ink">
              {p?.full_name || '—'} <span className="font-normal text-muted">@{p?.nickname}</span>
              {a.teammates.length ? <span className="ml-1 text-[12.5px] font-medium text-brand">+{a.teammates.length} {t('гишүүн', 'teammates')}</span> : null}
            </span>
            <span className="block truncate text-[12.5px] text-muted">
              <Badge className="mr-1.5">{a.kind === 'project' ? t('Төсөл', 'Project') : t('Байр', 'Place')}</Badge>
              {refTitle} · {relative(a.created_at, lang)}
            </span>
          </span>
          <StatusBadge s={a.status} />
          <ChevronDown className={cn('size-4 text-muted transition-transform', open && 'rotate-180')} aria-hidden />
        </button>
        {open ? (
          <div className="grid gap-5 border-t border-line px-5 py-5 lg:grid-cols-[1fr_300px]">
            <div className="grid content-start gap-4">
              <div className="overflow-x-auto pb-1">
                <StatusTimeline app={a} />
              </div>
              <div>
                <p className="text-[12px] font-semibold text-muted">{t('Оюутан', 'Student')}</p>
                <p className="mt-1 text-[13.5px] text-ink-2">
                  {[p?.program ? programLabel(p.program, lang) : null, p?.year ? t(`${p.year}-р курс`, `Year ${p.year}`) : null, p?.group_name].filter(Boolean).join(' · ')}
                </p>
                {p?.skills.length ? (
                  <div className="mt-2 flex flex-wrap gap-1">
                    {p.skills.map((s) => <Badge key={s} tone="brand">{s}</Badge>)}
                  </div>
                ) : null}
              </div>
              {a.team_name || a.teammates.length ? (
                <p className="text-[13.5px] text-ink-2">
                  <b>{t('Баг', 'Team')}{a.team_name ? ` “${a.team_name}”` : ''}:</b> @{p?.nickname}, {a.teammates.map((m) => '@' + (pmap.get(m)?.nickname || '—')).join(', ')}
                </p>
              ) : null}
              <div>
                <p className="text-[12px] font-semibold text-muted">{t('Захидал', 'Message')}</p>
                <p className="mt-1 whitespace-pre-line text-[14px] leading-6 text-ink">{a.message}</p>
              </div>
              {a.cv ? <FileList files={[a.cv]} /> : null}
              {attached.length ? (
                <div>
                  <p className="text-[12px] font-semibold text-muted">{t('Портфолио', 'Portfolio')}</p>
                  <ul className="mt-1 grid gap-1">
                    {attached.map((i) => (
                      <li key={i.id} className="flex items-center gap-2 text-[13.5px] text-ink">
                        {i.title}
                        {i.verified_at ? <ShieldCheck className="size-3.5 text-leaf" aria-label={t('Баталгаажсан', 'Verified')} /> : null}
                        {i.links[0] ? <a href={i.links[0]} target="_blank" rel="noreferrer" className="text-[12.5px] font-semibold text-brand">{t('нээх', 'open')}</a> : null}
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </div>
            <div className="grid content-start gap-3 rounded-item bg-canvas p-4">
              {next.length ? (
                <>
                  <p className="text-[13px] font-semibold text-ink-2">{t('Дараагийн алхам', 'Next step')}</p>
                  {next.includes('interview') ? (
                    <Field label={t('Ярилцлагын цаг (Улаанбаатар)', 'Interview time (Ulaanbaatar)')}>
                      {(id) => <Input id={id} type="datetime-local" value={interviewAt} onChange={(e) => setInterviewAt(e.target.value)} />}
                    </Field>
                  ) : null}
                  <Field label={t('Оюутанд очих тэмдэглэл', 'Note to the student')}>
                    {(id) => <Textarea id={id} rows={3} value={note} onChange={(e) => setNote(e.target.value)} />}
                  </Field>
                  <div className="flex flex-wrap gap-1.5">
                    {next.map((s) => (
                      <Button key={s} size="sm" variant={s === 'rejected' ? 'danger-soft' : s === 'accepted' || s === 'completed' ? 'leaf' : 'secondary'} onClick={() => act(s)}>
                        {pickL(APP_STATUS_L, s, lang)}
                      </Button>
                    ))}
                  </div>
                  {a.kind === 'project' && next.includes('accepted') ? <p className="text-[12px] text-muted">{t('Тэнцүүлэхэд төсөл эхэлж, бусад өргөдөл автоматаар татгалзагдана.', 'Accepting starts the project and declines the other applications.')}</p> : null}
                </>
              ) : (
                <p className="text-[13px] text-muted">{t('Энэ өргөдөл эцсийн төлөвтөө орсон.', 'This application is final.')}</p>
              )}
            </div>
          </div>
        ) : null}
      </Card>
    </li>
  )
}

function Positions({ list, canCreate }: { list: Position[]; canCreate: boolean }) {
  const { t, lang } = useLang()
  const actor = useActor()!
  const { run } = useToast()
  const apps = useTable('applications')
  const [edit, setEdit] = useState<Position | 'new' | null>(null)
  const sorted = [...list].sort((a, b) => Number(a.status === 'closed') - Number(b.status === 'closed') || a.deadline.localeCompare(b.deadline))
  return (
    <div>
      {canCreate ? (
        <Button className="mb-4" onClick={() => setEdit('new')}>
          <Plus aria-hidden /> {t('Шинэ байр нийтлэх', 'Post a place')}
        </Button>
      ) : null}
      {!sorted.length ? (
        <Empty icon={<Briefcase />} title={t('Байр нийтлээгүй байна', 'No places yet')} />
      ) : (
        <ul className="grid gap-3">
          {sorted.map((p) => (
            <li key={p.id}>
              <Card className="flex flex-wrap items-center gap-3 px-5 py-4">
                <div className="min-w-0 flex-1">
                  <p className="text-[15px] font-semibold text-ink">
                    {p.title} <Badge className="ml-1">{p.kind === 'absd' ? 'АБСД' : t('Дадлага', 'Internship')}</Badge> {p.status === 'closed' ? <Badge tone="neutral">{t('Хаагдсан', 'Closed')}</Badge> : null}
                  </p>
                  <p className="text-[12.5px] text-muted">
                    {fmtDate(p.deadline, lang)} · {apps.filter((a) => a.ref_id === p.id && a.status !== 'withdrawn').length} {t('өргөдөл', 'applications')} · {p.seats} {t('суудал', 'seats')}
                  </p>
                </div>
                {p.status === 'open' ? <Countdown iso={p.deadline} /> : null}
                <Button size="sm" variant="ghost" onClick={() => setEdit(p)}>
                  <Pencil aria-hidden /> {t('Засах', 'Edit')}
                </Button>
                <Button size="sm" variant="secondary" onClick={() => void run(() => setPositionStatus(actor, p.id, p.status === 'open' ? 'closed' : 'open'))}>
                  {p.status === 'open' ? t('Хаах', 'Close') : t('Дахин нээх', 'Reopen')}
                </Button>
              </Card>
            </li>
          ))}
        </ul>
      )}
      {edit ? <PositionEditor initial={edit === 'new' ? undefined : edit} onClose={() => setEdit(null)} /> : null}
    </div>
  )
}

function PositionEditor({ initial, onClose }: { initial?: Position; onClose: () => void }) {
  const { t, lang } = useLang()
  const actor = useActor()!
  const { run } = useToast()
  const [f, setF] = useState<PositionInput>(() => ({
    kind: initial?.kind ?? 'absd',
    title: initial?.title ?? '',
    description: initial?.description ?? '',
    skills: initial?.skills ?? [],
    years: initial?.years ?? [3, 4],
    programs: initial?.programs ?? [],
    deadline: initial?.deadline ?? new Date(Date.now() + 14 * 86400000).toISOString(),
    seats: initial?.seats ?? 1,
    interview_info: initial?.interview_info ?? '',
  }))
  const save = async () => {
    const ok = await run(async () => {
      await savePosition(actor, f, initial?.id)
      return true
    }, initial ? t('Хадгалагдлаа', 'Saved') : t('Нийтлэгдлээ', 'Published'))
    if (ok) onClose()
  }
  return (
    <Dialog open onClose={onClose} size="lg" title={initial ? t('Байр засах', 'Edit place') : t('Шинэ байр', 'New place')} footer={<><Button variant="secondary" onClick={onClose}>{t('Болих', 'Cancel')}</Button><Button onClick={() => void save()}>{t('Хадгалах', 'Save')}</Button></>}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t('Төрөл', 'Type')}>
          {(id) => (
            <Select id={id} value={f.kind} onChange={(e) => setF({ ...f, kind: e.target.value as Position['kind'] })}>
              <option value="absd">АБСД</option>
              <option value="internship">{t('Дадлага', 'Internship')}</option>
            </Select>
          )}
        </Field>
        <Field label={t('Суудлын тоо', 'Seats')}>{(id) => <Input id={id} type="number" min={1} max={50} value={f.seats} onChange={(e) => setF({ ...f, seats: Math.max(1, Number(e.target.value) || 1) })} />}</Field>
        <Field label={t('Нэр', 'Title')} required className="sm:col-span-2">{(id) => <Input id={id} value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} />}</Field>
        <Field label={t('Тайлбар', 'Description')} className="sm:col-span-2">{(id) => <Textarea id={id} rows={4} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} />}</Field>
        <Field label={t('Бүртгэл хаагдах (Улаанбаатар)', 'Closes (Ulaanbaatar)')}>{(id) => <Input id={id} type="datetime-local" value={toLocalInput(f.deadline)} onChange={(e) => setF({ ...f, deadline: fromLocalInput(e.target.value) || f.deadline })} />}</Field>
        <Field label={t('Ярилцлагын мэдээлэл', 'Interview info')}>{(id) => <Input id={id} value={f.interview_info} onChange={(e) => setF({ ...f, interview_info: e.target.value })} placeholder={t('Онлайн, 20 минут', 'Online, 20 minutes')} />}</Field>
        <div className="sm:col-span-2">
          <ChipSelect label={t('Курс', 'Year')} legend={t('Курс', 'Year')} options={[1, 2, 3, 4]} value={f.years} onChange={(v) => setF({ ...f, years: v })} />
        </div>
        <div className="sm:col-span-2">
          <ChipSelect label={t('Хөтөлбөр', 'Programmes')} legend={t('Хөтөлбөр (хоосон бол бүгд)', 'Programmes (empty = all)')} options={[...PROGRAMS]} value={f.programs} onChange={(v) => setF({ ...f, programs: v })} render={(p) => programLabel(p, lang)} />
        </div>
        <div className="sm:col-span-2">
          <ChipSelect label={t('Ур чадвар', 'Skills')} legend={t('Ур чадвар', 'Skills')} options={SKILLS} value={f.skills} onChange={(v) => setF({ ...f, skills: v })} />
        </div>
      </div>
    </Dialog>
  )
}
