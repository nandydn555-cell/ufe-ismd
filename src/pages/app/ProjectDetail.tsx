import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { Award, Building, Check, CircleDot, Clock, MessageSquare, Pencil, Send, Star, Users } from 'lucide-react'
import type { FileRef, Milestone } from '@/types/db'
import { useLang } from '@/lib/i18n'
import { fmtDate, fmtDateTime, relative } from '@/lib/time'
import { cn } from '@/lib/utils'
import { useAuth } from '@/data/auth'
import { useTable } from '@/data/store'
import { isAdmin } from '@/data/actions/core'
import { commentOnProject, completeProject, reviewMilestone, submitMilestone } from '@/data/actions/work'
import { useActor, useProfileMap } from '@/hooks/data'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Field, Input, Textarea } from '@/components/ui/form'
import { Badge, Dialog, Empty, Progress } from '@/components/ui/misc'
import { useToast } from '@/components/ui/toast'
import { Author, BackLink, Countdown, FileList, FilePicker } from '../shared'
import { ApplyDialog, StatusBadge } from './applications'
import { PROJECT_STATUS, ProjectEditor } from './Projects'

const MS_L: Record<Milestone['status'], [string, string]> = { todo: ['Хийх', 'To do'], submitted: ['Илгээсэн', 'Submitted'], approved: ['Батлагдсан', 'Approved'], changes: ['Засвар хэрэгтэй', 'Changes requested'] }

export default function ProjectDetail() {
  const { id } = useParams()
  const { t, lang } = useLang()
  const { userId, has } = useAuth()
  const actor = useActor()!
  const { run } = useToast()
  const projects = useTable('projects')
  const orgs = useTable('organizations')
  const members = useTable('project_members')
  const milestones = useTable('milestones')
  const comments = useTable('project_comments')
  const apps = useTable('applications')
  const evals = useTable('evaluations')
  const certs = useTable('certificates')
  const pmap = useProfileMap()
  const [applyOpen, setApplyOpen] = useState(false)
  const [edit, setEdit] = useState(false)
  const [complete, setComplete] = useState(false)
  const [body, setBody] = useState('')
  const p = projects.find((x) => x.id === id)
  if (!p) return <Empty title={t('Төсөл олдсонгүй', 'Project not found')} action={<Link to="/app/projects" className="text-sm font-semibold text-brand">{t('Бүх төсөл', 'All projects')}</Link>} />

  const o = orgs.find((x) => x.id === p.org_id)
  const team = members.filter((m) => m.project_id === p.id)
  const isMember = team.some((m) => m.user_id === userId)
  const canManage = isAdmin(actor) || (has('org') && actor.profile?.org_id === p.org_id)
  const ms = milestones.filter((m) => m.project_id === p.id).sort((a, b) => a.due.localeCompare(b.due))
  const done = ms.filter((m) => m.status === 'approved').length
  const myApp = apps.find((a) => a.ref_id === p.id && (a.applicant_id === userId || a.teammates.includes(userId || '')) && a.status !== 'withdrawn')
  const ev = evals.find((e) => e.project_id === p.id)
  const myCert = certs.find((c) => c.ref_id === p.id && c.user_id === userId)
  const thread = comments.filter((c) => c.project_id === p.id).sort((a, b) => a.created_at.localeCompare(b.created_at))
  const canComment = isMember || canManage
  const deliverablesOk = ms.length > 0 && ms.every((m) => m.status === 'approved')

  return (
    <div>
      <BackLink to="/app/projects">{t('Бичил төсөл', 'Micro-projects')}</BackLink>
      <div className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <div className="grid content-start gap-6">
          <Card className="p-5 md:p-7">
            <div className="flex flex-wrap items-center gap-1.5">
              <Badge tone={p.status === 'open' ? 'brand' : p.status === 'in_progress' ? 'warn' : 'leaf'}>{lang === 'en' ? PROJECT_STATUS[p.status][1] : PROJECT_STATUS[p.status][0]}</Badge>
              {p.is_demo ? <Badge tone="demo">{t('Жишээ', 'Sample')}</Badge> : null}
              {p.status === 'open' ? <Countdown iso={p.deadline} /> : null}
            </div>
            <h1 className="mt-3 font-display text-[28px] leading-tight text-ink md:text-[34px]">{p.title}</h1>
            <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-[13.5px] text-muted">
              <span className="inline-flex items-center gap-1.5"><Building className="size-4" aria-hidden /> {o?.name}</span>
              <span className="inline-flex items-center gap-1.5"><Clock className="size-4" aria-hidden /> {p.duration_weeks} {t('долоо хоног', 'weeks')}</span>
              <span className="inline-flex items-center gap-1.5"><Users className="size-4" aria-hidden /> {t(`${p.team_size} хүртэл хүн`, `up to ${p.team_size} people`)}</span>
            </p>
            <h2 className="mt-6 text-[14px] font-semibold text-ink">{t('Товч', 'Brief')}</h2>
            <p className="mt-1 text-[15px] leading-7 text-ink-2">{p.brief}</p>
            {p.problem ? (
              <>
                <h2 className="mt-5 text-[14px] font-semibold text-ink">{t('Шийдэх асуудал', 'The problem')}</h2>
                <p className="mt-1 text-[15px] leading-7 text-ink-2">{p.problem}</p>
              </>
            ) : null}
            <h2 className="mt-5 text-[14px] font-semibold text-ink">{t('Хүлээлгэн өгөх', 'Deliverables')}</h2>
            <ul className="mt-1 grid gap-1 text-[15px] text-ink-2">
              {p.deliverables.map((d) => (
                <li key={d} className="flex items-start gap-2"><CircleDot className="mt-1.5 size-3 shrink-0 text-brand" aria-hidden /> {d}</li>
              ))}
            </ul>
            <div className="mt-5 flex flex-wrap gap-1.5">
              {p.skills.map((s) => <Badge key={s} tone="brand">{s}</Badge>)}
            </div>
            <div className="mt-6 flex flex-wrap gap-2 border-t border-line pt-4">
              {p.status === 'open' && has('student') ? (
                myApp ? (
                  <span className="inline-flex items-center gap-2 text-[13.5px] text-ink-2">{t('Таны өргөдөл', 'Your application')}: <StatusBadge s={myApp.status} /></span>
                ) : (
                  <Button onClick={() => setApplyOpen(true)}>{t('Багаараа өргөдөл гаргах', 'Apply with your team')}</Button>
                )
              ) : null}
              {canManage && p.status !== 'completed' ? (
                <Button variant="secondary" onClick={() => setEdit(true)}>
                  <Pencil aria-hidden /> {t('Засах', 'Edit')}
                </Button>
              ) : null}
              {canManage && p.status === 'open' ? (
                <Link to="/app/review" className="inline-flex h-10 items-center text-sm font-semibold text-brand">{t('Өргөдлүүдийг хянах', 'Review applications')} ({apps.filter((a) => a.ref_id === p.id && a.status !== 'withdrawn').length})</Link>
              ) : null}
              {canManage && p.status === 'in_progress' ? (
                <Button variant="leaf" onClick={() => setComplete(true)}>
                  <Award aria-hidden /> {t('Үнэлж, дуусгах', 'Evaluate & complete')}
                </Button>
              ) : null}
            </div>
          </Card>

          {p.status !== 'open' ? (
            <Card className="p-5 md:p-6">
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-[15px] font-semibold text-ink">Milestones</h2>
                <span className="text-[13px] text-muted">{done}/{ms.length}</span>
              </div>
              <Progress value={ms.length ? (done / ms.length) * 100 : 0} tone="leaf" className="mt-2" />
              <ol className="mt-5 grid gap-3">
                {ms.map((m, i) => (
                  <MilestoneItem key={m.id} m={m} n={i + 1} isMember={isMember && p.status === 'in_progress'} canManage={canManage && p.status === 'in_progress'} />
                ))}
              </ol>
            </Card>
          ) : null}

          {ev ? (
            <Card className="p-5 md:p-6">
              <h2 className="text-[15px] font-semibold text-ink">{t('Байгууллагын үнэлгээ', 'Organisation’s evaluation')}</h2>
              <dl className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
                {(
                  [
                    ['quality', t('Чанар', 'Quality')],
                    ['communication', t('Харилцаа', 'Communication')],
                    ['timeliness', t('Хугацаа', 'Timeliness')],
                    ['impact', t('Үр нөлөө', 'Impact')],
                  ] as const
                ).map(([k, l]) => (
                  <div key={k} className="rounded-item bg-canvas p-3">
                    <dt className="text-[12px] text-muted">{l}</dt>
                    <dd className="mt-1 font-display text-[24px] text-ink">{ev.scores[k]}<span className="text-[14px] text-muted">/5</span></dd>
                  </div>
                ))}
              </dl>
              {ev.comment ? <p className="mt-3 text-[14px] leading-6 text-ink-2">“{ev.comment}”</p> : null}
              {myCert ? (
                <Link to={`/verify/${myCert.code}`} className="mt-4 inline-flex items-center gap-1.5 text-[13.5px] font-semibold text-leaf">
                  <Award className="size-4" aria-hidden /> {t('Таны гэрчилгээ', 'Your certificate')}: {myCert.code}
                </Link>
              ) : null}
            </Card>
          ) : null}

          {canComment && p.status !== 'open' ? (
            <Card className="p-5 md:p-6">
              <h2 className="flex items-center gap-2 text-[15px] font-semibold text-ink"><MessageSquare className="size-4 text-brand" aria-hidden /> {t('Баг ба байгууллагын харилцаа', 'Team ↔ organisation')}</h2>
              <ul className="mt-3 grid gap-3">
                {thread.map((c) => (
                  <li key={c.id} className="rounded-item bg-canvas p-3">
                    <Author p={pmap.get(c.author_id)} sub={relative(c.created_at, lang)} />
                    <p className="mt-1.5 whitespace-pre-line text-[14px] leading-6 text-ink-2">{c.body}</p>
                  </li>
                ))}
                {!thread.length ? <li className="text-[13.5px] text-muted">{t('Одоогоор мессеж алга.', 'No messages yet.')}</li> : null}
              </ul>
              <form className="mt-3 flex gap-2" onSubmit={(e) => { e.preventDefault(); void run(async () => { await commentOnProject(actor, p.id, body); setBody('') }) }}>
                <Input value={body} onChange={(e) => setBody(e.target.value)} placeholder={t('Мессеж бичих…', 'Write a message…')} aria-label={t('Мессеж', 'Message')} />
                <Button type="submit" size="icon" aria-label={t('Илгээх', 'Send')} disabled={!body.trim()}><Send /></Button>
              </form>
            </Card>
          ) : null}
        </div>

        <aside className="grid content-start gap-6">
          <Card className="p-5">
            <h2 className="text-[15px] font-semibold text-ink">{t('Баг', 'Team')}</h2>
            {team.length ? (
              <ul className="mt-3 grid gap-2.5">
                {team.map((m) => (
                  <li key={m.id} className="flex items-center justify-between gap-2">
                    <Author p={pmap.get(m.user_id)} />
                    {m.role === 'lead' ? <Badge tone="navy">{t('Ахлагч', 'Lead')}</Badge> : null}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-[13px] text-muted">{t('Баг сонгогдоогүй байна.', 'No team selected yet.')}</p>
            )}
          </Card>
          <Card className="p-5">
            <h2 className="text-[15px] font-semibold text-ink">{o?.name}</h2>
            <p className="mt-1 text-[13px] text-muted">{o?.industry}</p>
            <p className="mt-2 text-[13.5px] leading-6 text-ink-2">{o?.description}</p>
            {p.status === 'completed' && p.completed_at ? <p className="mt-3 text-[12.5px] text-muted">{t('Дууссан', 'Completed')}: {fmtDate(p.completed_at, lang)}</p> : null}
          </Card>
        </aside>
      </div>

      {applyOpen ? <ApplyDialog kind="project" refId={p.id} title={p.title} teamSize={p.team_size} onClose={() => setApplyOpen(false)} /> : null}
      {edit ? <ProjectEditor initial={p} onClose={() => setEdit(false)} /> : null}
      {complete ? <CompleteDialog projectId={p.id} warn={!deliverablesOk} onClose={() => setComplete(false)} /> : null}
    </div>
  )
}

function MilestoneItem({ m, n, isMember, canManage }: { m: Milestone; n: number; isMember: boolean; canManage: boolean }) {
  const { t, lang } = useLang()
  const actor = useActor()!
  const { run } = useToast()
  const [form, setForm] = useState(false)
  const [note, setNote] = useState(m.note)
  const [link, setLink] = useState(m.link)
  const [file, setFile] = useState<FileRef[]>(m.file ? [m.file] : [])
  const [fb, setFb] = useState('')
  const tone = m.status === 'approved' ? 'leaf' : m.status === 'submitted' ? 'brand' : m.status === 'changes' ? 'must' : 'neutral'
  return (
    <li className="rounded-item border border-line p-4">
      <div className="flex flex-wrap items-center gap-3">
        <span className={cn('grid size-7 place-items-center rounded-full text-[12px] font-bold', m.status === 'approved' ? 'bg-leaf text-white' : 'bg-canvas text-ink-2 ring-1 ring-line')}>
          {m.status === 'approved' ? <Check className="size-4" aria-hidden /> : n}
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[14.5px] font-semibold text-ink">{m.title}</p>
          <p className="text-[12.5px] text-muted">{t('Хугацаа', 'Due')}: {fmtDateTime(m.due, lang)}</p>
        </div>
        <Badge tone={tone}>{lang === 'en' ? MS_L[m.status][1] : MS_L[m.status][0]}</Badge>
      </div>
      {m.note || m.link || m.file ? (
        <div className="mt-3 grid gap-2 pl-10 text-[13.5px] text-ink-2">
          {m.note ? <p className="whitespace-pre-line">{m.note}</p> : null}
          {m.link ? <a href={m.link} target="_blank" rel="noreferrer" className="w-fit font-semibold text-brand">{m.link}</a> : null}
          {m.file ? <FileList files={[m.file]} /> : null}
        </div>
      ) : null}
      {m.feedback ? <p className="mt-2 pl-10 text-[13px] text-ink-2"><b>{t('Санал', 'Feedback')}:</b> {m.feedback}</p> : null}
      {isMember && m.status !== 'approved' ? (
        form ? (
          <form className="mt-3 grid gap-3 pl-10" onSubmit={(e) => { e.preventDefault(); void run(async () => { await submitMilestone(actor, m.id, note.trim(), link.trim(), file[0] ?? null); setForm(false) }, t('Илгээгдлээ', 'Submitted')) }}>
            <Textarea rows={3} value={note} onChange={(e) => setNote(e.target.value)} placeholder={t('Юу хийсэн бэ?', 'What did you do?')} aria-label={t('Тайлбар', 'Note')} />
            <Input value={link} onChange={(e) => setLink(e.target.value)} placeholder="https://" aria-label={t('Холбоос', 'Link')} />
            <FilePicker value={file} onChange={setFile} multiple={false} />
            <div className="flex gap-2">
              <Button type="submit" size="sm">{t('Илгээх', 'Submit')}</Button>
              <Button type="button" size="sm" variant="ghost" onClick={() => setForm(false)}>{t('Болих', 'Cancel')}</Button>
            </div>
          </form>
        ) : (
          <Button size="sm" variant="secondary" className="ml-10 mt-3" onClick={() => setForm(true)}>
            {m.status === 'submitted' ? t('Дахин илгээх', 'Resubmit') : t('Ажлаа илгээх', 'Submit work')}
          </Button>
        )
      ) : null}
      {canManage && m.status === 'submitted' ? (
        <div className="mt-3 grid gap-2 pl-10">
          <Input value={fb} onChange={(e) => setFb(e.target.value)} placeholder={t('Санал (заавал биш)', 'Feedback (optional)')} aria-label={t('Санал', 'Feedback')} />
          <div className="flex gap-2">
            <Button size="sm" variant="leaf" onClick={() => void run(() => reviewMilestone(actor, m.id, true, fb), t('Батлагдлаа', 'Approved'))}>{t('Батлах', 'Approve')}</Button>
            <Button size="sm" variant="secondary" onClick={() => void run(() => reviewMilestone(actor, m.id, false, fb))}>{t('Засвар хүсэх', 'Request changes')}</Button>
          </div>
        </div>
      ) : null}
    </li>
  )
}

function CompleteDialog({ projectId, warn, onClose }: { projectId: string; warn: boolean; onClose: () => void }) {
  const { t } = useLang()
  const actor = useActor()!
  const { run } = useToast()
  const [s, setS] = useState({ quality: 4, communication: 4, timeliness: 4, impact: 4 })
  const [comment, setComment] = useState('')
  const rows = [
    ['quality', t('Ажлын чанар', 'Quality of work')],
    ['communication', t('Харилцаа', 'Communication')],
    ['timeliness', t('Хугацаа баримталсан', 'Timeliness')],
    ['impact', t('Байгууллагад үзүүлсэн үр нөлөө', 'Impact for the organisation')],
  ] as const
  return (
    <Dialog
      open
      onClose={onClose}
      title={t('Төслийг үнэлж дуусгах', 'Evaluate and complete')}
      description={t('Багийн гишүүн бүрт гэрчилгээ олгогдож, портфолиод автоматаар нэмэгдэнэ.', 'Each team member gets a certificate, added to their portfolio automatically.')}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>{t('Болих', 'Cancel')}</Button>
          <Button variant="leaf" onClick={async () => { const ok = await run(async () => { await completeProject(actor, projectId, s, comment.trim()); return true }, t('Төсөл дууслаа. Гэрчилгээ олгогдлоо.', 'Project completed. Certificates issued.')); if (ok) onClose() }}>
            <Award aria-hidden /> {t('Дуусгаж, гэрчилгээ олгох', 'Complete & issue certificates')}
          </Button>
        </>
      }
    >
      {warn ? <p className="mb-4 rounded-item bg-warn-bg px-3 py-2 text-[13px] text-warn">{t('Бүх milestone батлагдаагүй байна.', 'Not every milestone is approved yet.')}</p> : null}
      <div className="grid gap-4">
        {rows.map(([k, l]) => (
          <fieldset key={k}>
            <legend className="text-[13px] font-semibold text-ink-2">{l}</legend>
            <div className="mt-1.5 flex gap-1">
              {[1, 2, 3, 4, 5].map((v) => (
                <button key={v} type="button" aria-pressed={s[k] === v} aria-label={`${v}/5`} onClick={() => setS({ ...s, [k]: v })} className="p-0.5">
                  <Star className={cn('size-6', v <= s[k] ? 'fill-[#f2b33d] text-[#f2b33d]' : 'text-line-2')} aria-hidden />
                </button>
              ))}
            </div>
          </fieldset>
        ))}
        <Field label={t('Сэтгэгдэл', 'Comment')}>{(id) => <Textarea id={id} rows={3} value={comment} onChange={(e) => setComment(e.target.value)} />}</Field>
      </div>
    </Dialog>
  )
}
