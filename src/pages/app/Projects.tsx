import { useMemo, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { Building, Clock, FolderKanban, Plus, Users } from 'lucide-react'
import type { Project } from '@/types/db'
import { SKILLS, useLang } from '@/lib/i18n'
import { fromLocalInput, toLocalInput } from '@/lib/time'
import { cn } from '@/lib/utils'
import { useAuth } from '@/data/auth'
import { useTable } from '@/data/store'
import { saveProject } from '@/data/actions/work'
import { useActor } from '@/hooks/data'
import { Button } from '@/components/ui/button'
import { ChipSelect, Field, Input, Textarea } from '@/components/ui/form'
import { Badge, Dialog, Empty, PageHeader } from '@/components/ui/misc'
import { useToast } from '@/components/ui/toast'
import { Countdown } from '../shared'

/* Real-world micro-projects posted by partner organisations (FR-40…FR-49). */

type Filter = 'open' | 'in_progress' | 'completed' | 'mine'

export const PROJECT_STATUS: Record<Project['status'], [string, string]> = { open: ['Нээлттэй', 'Open'], in_progress: ['Хэрэгжиж буй', 'In progress'], completed: ['Дууссан', 'Completed'] }

export default function Projects() {
  const { t, lang } = useLang()
  const { has, userId, profile } = useAuth()
  const [params, setParams] = useSearchParams()
  const projects = useTable('projects')
  const orgs = useTable('organizations')
  const members = useTable('project_members')
  const apps = useTable('applications')
  const [editor, setEditor] = useState(() => params.get('new') === '1' && has('org', 'admin'))
  const isOrg = has('org')
  const filter: Filter = (params.get('mine') ? 'mine' : (params.get('f') as Filter)) || 'open'
  const setFilter = (f: Filter) => setParams(f === 'open' ? {} : f === 'mine' ? { mine: '1' } : { f }, { replace: true })
  const myProjectIds = useMemo(() => new Set([...members.filter((m) => m.user_id === userId).map((m) => m.project_id), ...apps.filter((a) => a.kind === 'project' && (a.applicant_id === userId || a.teammates.includes(userId || '')) && a.status !== 'withdrawn').map((a) => a.ref_id)]), [members, apps, userId])

  const list = projects
    .filter((p) => (filter === 'mine' ? (isOrg ? p.org_id === profile?.org_id : myProjectIds.has(p.id)) : p.status === filter))
    .sort((a, b) => (filter === 'open' ? a.deadline.localeCompare(b.deadline) : (b.completed_at || b.created_at).localeCompare(a.completed_at || a.created_at)))

  const filters: { v: Filter; l: string }[] = [
    { v: 'open', l: t('Нээлттэй', 'Open') },
    { v: 'in_progress', l: t('Хэрэгжиж буй', 'In progress') },
    { v: 'completed', l: t('Дууссан', 'Completed') },
    { v: 'mine', l: isOrg ? t('Манай төслүүд', 'Our projects') : t('Миний төслүүд', 'My projects') },
  ]

  return (
    <div>
      <PageHeader
        title={t('Бичил төсөл', 'Micro-projects')}
        description={t('Байгууллагуудын бодит асуудлыг 2–6 долоо хоногт багаараа шийдэж, гэрчилгээ болон портфолиотой болоорой.', 'Solve a real problem for an organisation in 2–6 weeks as a team — and earn a certificate and a portfolio entry.')}
        actions={
          has('org', 'admin') && profile?.org_id ? (
            <Button onClick={() => setEditor(true)}>
              <Plus aria-hidden /> {t('Төсөл нийтлэх', 'Post a project')}
            </Button>
          ) : null
        }
      />
      <div className="mb-5 flex flex-wrap gap-1.5">
        {filters.map((f) => (
          <button key={f.v} type="button" aria-pressed={filter === f.v} onClick={() => setFilter(f.v)} className={cn('h-8 rounded-full border px-3 text-[13px] font-medium', filter === f.v ? 'border-brand bg-brand text-white' : 'border-line bg-white text-ink-2')}>
            {f.l}
          </button>
        ))}
      </div>
      {!list.length ? (
        <Empty icon={<FolderKanban />} title={t('Төсөл алга', 'No projects here')} />
      ) : (
        <ul className="grid gap-4 md:grid-cols-2">
          {list.map((p) => {
            const o = orgs.find((x) => x.id === p.org_id)
            const appCount = apps.filter((a) => a.ref_id === p.id && a.status !== 'withdrawn').length
            return (
              <li key={p.id}>
                <Link to={`/app/projects/${p.id}`} className="group flex h-full flex-col rounded-panel border border-line bg-white p-5 shadow-soft hover:shadow-lift">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge tone={p.status === 'open' ? 'brand' : p.status === 'in_progress' ? 'warn' : 'leaf'}>{lang === 'en' ? PROJECT_STATUS[p.status][1] : PROJECT_STATUS[p.status][0]}</Badge>
                    {p.is_demo ? <Badge tone="demo">{t('Жишээ', 'Sample')}</Badge> : null}
                    {myProjectIds.has(p.id) && !isOrg ? <Badge tone="navy">{t('Миний', 'Mine')}</Badge> : null}
                    {p.status === 'open' ? <span className="ml-auto"><Countdown iso={p.deadline} /></span> : null}
                  </div>
                  <h2 className="mt-3 text-[16.5px] font-semibold text-ink group-hover:text-brand">{p.title}</h2>
                  <p className="mt-0.5 flex items-center gap-1.5 text-[13px] text-muted">
                    <Building className="size-3.5" aria-hidden /> {o?.name}
                  </p>
                  <p className="mt-3 line-clamp-3 text-[14px] leading-6 text-ink-2">{p.brief}</p>
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {p.skills.map((s) => (
                      <span key={s} className="rounded-chip bg-canvas px-2 py-0.5 text-[11.5px] font-medium text-ink-2 ring-1 ring-line">{s}</span>
                    ))}
                  </div>
                  <p className="mt-auto flex flex-wrap gap-4 pt-4 text-[12.5px] text-muted">
                    <span className="inline-flex items-center gap-1"><Clock className="size-3.5" aria-hidden /> {p.duration_weeks} {t('долоо хоног', 'weeks')}</span>
                    <span className="inline-flex items-center gap-1"><Users className="size-3.5" aria-hidden /> {t(`${p.team_size} хүртэл`, `up to ${p.team_size}`)}</span>
                    {p.status === 'open' ? <span>{appCount} {t('өргөдөл', 'applications')}</span> : null}
                  </p>
                </Link>
              </li>
            )
          })}
        </ul>
      )}
      {editor ? <ProjectEditor onClose={() => setEditor(false)} /> : null}
    </div>
  )
}

export function ProjectEditor({ initial, onClose }: { initial?: Project; onClose: () => void }) {
  const { t } = useLang()
  const actor = useActor()!
  const { run } = useToast()
  const [f, setF] = useState(() => ({
    title: initial?.title ?? '',
    brief: initial?.brief ?? '',
    problem: initial?.problem ?? '',
    skills: initial?.skills ?? [],
    deliverables: initial?.deliverables ?? [],
    duration_weeks: initial?.duration_weeks ?? 4,
    deadline: initial?.deadline ?? new Date(Date.now() + 14 * 86400000).toISOString(),
    team_size: initial?.team_size ?? 3,
  }))
  const [deliv, setDeliv] = useState(f.deliverables.join('\n'))
  const save = async () => {
    const ok = await run(async () => {
      if (f.title.trim().length < 4) throw new Error(t('Нэр хэт богино.', 'Title is too short.'))
      await saveProject(actor, { ...f, deliverables: deliv.split('\n').map((x) => x.trim()).filter(Boolean) }, initial?.id)
      return true
    }, initial ? t('Хадгалагдлаа', 'Saved') : t('Нийтлэгдлээ', 'Published'))
    if (ok) onClose()
  }
  return (
    <Dialog open onClose={onClose} size="lg" title={initial ? t('Төсөл засах', 'Edit project') : t('Шинэ бичил төсөл', 'New micro-project')} footer={<><Button variant="secondary" onClick={onClose}>{t('Болих', 'Cancel')}</Button><Button onClick={() => void save()}>{t('Хадгалах', 'Save')}</Button></>}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t('Нэр', 'Title')} required className="sm:col-span-2">{(id) => <Input id={id} value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} />}</Field>
        <Field label={t('Товч', 'Brief')} className="sm:col-span-2">{(id) => <Textarea id={id} rows={3} value={f.brief} onChange={(e) => setF({ ...f, brief: e.target.value })} />}</Field>
        <Field label={t('Шийдэх асуудал', 'Problem to solve')} className="sm:col-span-2">{(id) => <Textarea id={id} rows={3} value={f.problem} onChange={(e) => setF({ ...f, problem: e.target.value })} />}</Field>
        <Field label={t('Хүлээлгэн өгөх зүйлс (мөр бүрт нэг)', 'Deliverables (one per line)')} hint={t('Тус бүр нь milestone болно.', 'Each becomes a milestone.')} className="sm:col-span-2">
          {(id, d) => <Textarea id={id} aria-describedby={d} rows={3} value={deliv} onChange={(e) => setDeliv(e.target.value)} />}
        </Field>
        <Field label={t('Үргэлжлэх хугацаа (долоо хоног)', 'Duration (weeks)')}>{(id) => <Input id={id} type="number" min={1} max={12} value={f.duration_weeks} onChange={(e) => setF({ ...f, duration_weeks: Math.max(1, Number(e.target.value) || 1) })} />}</Field>
        <Field label={t('Багийн дээд хэмжээ', 'Max team size')}>{(id) => <Input id={id} type="number" min={1} max={8} value={f.team_size} onChange={(e) => setF({ ...f, team_size: Math.max(1, Number(e.target.value) || 1) })} />}</Field>
        <Field label={t('Өргөдөл хүлээн авах эцсийн хугацаа', 'Applications close')} className="sm:col-span-2">{(id) => <Input id={id} type="datetime-local" value={toLocalInput(f.deadline)} onChange={(e) => setF({ ...f, deadline: fromLocalInput(e.target.value) || f.deadline })} />}</Field>
        <div className="sm:col-span-2">
          <ChipSelect label={t('Ур чадвар', 'Skills')} legend={t('Шаардлагатай ур чадвар', 'Skills needed')} options={SKILLS} value={f.skills} onChange={(v) => setF({ ...f, skills: v })} />
        </div>
      </div>
    </Dialog>
  )
}
