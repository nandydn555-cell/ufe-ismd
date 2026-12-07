import { useState } from 'react'
import { useSearchParams } from 'react-router'
import { BookOpen, CalendarDays, Check, ClipboardList, Plus, X } from 'lucide-react'
import type { FileRef, ThesisRequest } from '@/types/db'
import { useLang } from '@/lib/i18n'
import { fmtDate, fmtDateTime, fromLocalInput, relative } from '@/lib/time'
import { cn } from '@/lib/utils'
import { useAuth } from '@/data/auth'
import { useTable } from '@/data/store'
import { addThesisTopic, completeThesisStage, decideThesis, requestThesisTopic, reviewInternshipReport, scheduleDefense, submitInternshipReport } from '@/data/actions/support'
import { useActor, useProfileMap } from '@/hooks/data'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Field, Input, Select, Textarea } from '@/components/ui/form'
import { Badge, Dialog, Empty, PageHeader, Tabs } from '@/components/ui/misc'
import { useToast } from '@/components/ui/toast'
import { Author, FileList, FilePicker } from '../shared'

/* Thesis supervision and internship reporting (FR-91…FR-94). */

const STAGE_L: Record<string, [string, string]> = {
  topic: ['Сэдэв, удирдагч батлагдсан', 'Topic & supervisor approved'],
  plan: ['Төлөвлөгөө', 'Research plan'],
  review1: ['1-р хяналт', 'First review'],
  review2: ['2-р хяналт', 'Second review'],
  defense: ['Хамгаалалт', 'Defence'],
}
const stageL = (k: string, lang: string) => (STAGE_L[k] ? (lang === 'en' ? STAGE_L[k][1] : STAGE_L[k][0]) : k)

export default function Thesis() {
  const { t } = useLang()
  const { has } = useAuth()
  const [params, setParams] = useSearchParams()
  const tab = (params.get('tab') as 'thesis' | 'internship') || 'thesis'
  const isStudent = has('student')
  const isStaff = has('teacher', 'head', 'admin')
  return (
    <div>
      <PageHeader title={t('Диплом ба дадлага', 'Thesis & internship')} description={t('Дипломын сэдэв сонгох, удирдагчтай ажиллах шатууд, хамгаалалтын хуваарь, дадлагын долоо хоногийн тайлан.', 'Pick a thesis topic, work through supervision stages, see your defence date, and file weekly internship reports.')} />
      <Tabs className="mb-5" value={tab} onChange={(v) => setParams(v === 'thesis' ? {} : { tab: v }, { replace: true })} tabs={[{ value: 'thesis', label: t('Диплом', 'Thesis') }, { value: 'internship', label: t('Дадлагын тайлан', 'Internship reports') }]} />
      {tab === 'thesis' ? (
        <>
          {isStudent ? <StudentThesis /> : null}
          {isStaff ? <StaffThesis /> : null}
        </>
      ) : (
        <>
          {isStudent ? <StudentReports /> : null}
          {has('teacher', 'admin', 'org') ? <ReviewReports /> : null}
        </>
      )}
    </div>
  )
}

function Stages({ r, canComplete }: { r: ThesisRequest; canComplete: boolean }) {
  const { t, lang } = useLang()
  const actor = useActor()!
  const { run } = useToast()
  const [up, setUp] = useState<string | null>(null)
  const [files, setFiles] = useState<FileRef[]>([])
  const next = r.stages.find((s) => !s.done_at)
  return (
    <ol className="grid gap-2">
      {r.stages.map((s, i) => (
        <li key={s.key} className={cn('rounded-item border p-3', s.done_at ? 'border-[#c4e5d2] bg-leaf-bg/50' : next?.key === s.key ? 'border-brand' : 'border-line')}>
          <div className="flex flex-wrap items-center gap-3">
            <span className={cn('grid size-6 place-items-center rounded-full text-[11px] font-bold', s.done_at ? 'bg-leaf text-white' : 'bg-canvas text-ink-2 ring-1 ring-line')}>{s.done_at ? <Check className="size-3.5" aria-hidden /> : i + 1}</span>
            <span className="flex-1 text-[14px] font-medium text-ink">{stageL(s.key, lang)}</span>
            {s.done_at ? <span className="text-[12px] text-muted">{fmtDate(s.done_at, lang)}</span> : null}
            {canComplete && next?.key === s.key && s.key !== 'defense' && r.status === 'approved' ? (
              <Button size="sm" variant="secondary" onClick={() => { setUp(s.key); setFiles([]) }}>{t('Дуусгах', 'Complete')}</Button>
            ) : null}
          </div>
          {s.files.length ? <FileList files={s.files} className="mt-2 pl-9" /> : null}
          {up === s.key ? (
            <div className="mt-3 grid gap-2 pl-9">
              <FilePicker value={files} onChange={setFiles} label={t('Файл хавсаргах (заавал биш)', 'Attach files (optional)')} />
              <div className="flex gap-2">
                <Button size="sm" onClick={() => void run(async () => { await completeThesisStage(actor, r.id, s.key, files); setUp(null) }, t('Шат дууслаа', 'Stage completed'))}>{t('Баталгаажуулах', 'Confirm')}</Button>
                <Button size="sm" variant="ghost" onClick={() => setUp(null)}>{t('Болих', 'Cancel')}</Button>
              </div>
            </div>
          ) : null}
        </li>
      ))}
    </ol>
  )
}

function StudentThesis() {
  const { t, lang } = useLang()
  const actor = useActor()!
  const { run } = useToast()
  const topics = useTable('thesis_topics')
  const reqs = useTable('thesis_requests')
  const faculty = useTable('faculty')
  const [pick, setPick] = useState<string | null>(null)
  const [note, setNote] = useState('')
  const mine = reqs.filter((r) => r.student_id === actor.id).sort((a, b) => b.created_at.localeCompare(a.created_at))
  const active = mine.find((r) => r.status !== 'rejected')
  const sup = (fid: string) => faculty.find((f) => f.id === fid)
  if (active) {
    const tp = topics.find((x) => x.id === active.topic_id)
    return (
      <Card className="p-5 md:p-6">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={active.status === 'approved' ? 'leaf' : 'warn'}>{active.status === 'approved' ? t('Батлагдсан', 'Approved') : t('Удирдагчийн шийдвэр хүлээж буй', 'Awaiting supervisor')}</Badge>
          {active.defense_at ? <Badge tone="navy"><CalendarDays aria-hidden /> {t('Хамгаалалт', 'Defence')}: {fmtDateTime(active.defense_at, lang)}</Badge> : null}
        </div>
        <h2 className="mt-3 text-[18px] font-semibold text-ink">{tp?.title}</h2>
        <p className="text-[13.5px] text-muted">{t('Удирдагч', 'Supervisor')}: {sup(tp?.supervisor_id || '')?.name || '—'}</p>
        <div className="mt-5"><Stages r={active} canComplete /></div>
      </Card>
    )
  }
  const available = topics.filter((x) => x.status === 'available')
  return (
    <div>
      {mine.some((r) => r.status === 'rejected') ? <p className="mb-4 rounded-item bg-warn-bg px-3 py-2 text-[13.5px] text-warn">{t('Өмнөх хүсэлт татгалзагдсан. Өөр сэдэв сонгоно уу.', 'Your previous request was declined. Pick another topic.')}</p> : null}
      {!available.length ? (
        <Empty icon={<BookOpen />} title={t('Сонгох сэдэв алга', 'No topics available')} />
      ) : (
        <ul className="grid gap-3 md:grid-cols-2">
          {available.map((x) => (
            <li key={x.id}>
              <Card className="flex h-full flex-col p-5">
                <h2 className="text-[15.5px] font-semibold text-ink">{x.title}</h2>
                <p className="mt-1 text-[13.5px] leading-6 text-ink-2">{x.description}</p>
                <div className="mt-auto flex items-center justify-between gap-3 pt-4">
                  <span className="text-[12.5px] text-muted">{sup(x.supervisor_id)?.name}</span>
                  <Button size="sm" onClick={() => setPick(x.id)}>{t('Хүсэлт гаргах', 'Request')}</Button>
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}
      {pick ? (
        <Dialog open onClose={() => setPick(null)} title={t('Удирдагчид хүсэлт илгээх', 'Request supervision')} description={topics.find((x) => x.id === pick)?.title} footer={<><Button variant="secondary" onClick={() => setPick(null)}>{t('Болих', 'Cancel')}</Button><Button onClick={async () => { const ok = await run(async () => { await requestThesisTopic(actor, pick, note.trim()); return true }, t('Хүсэлт илгээгдлээ', 'Request sent')); if (ok) setPick(null) }}>{t('Илгээх', 'Send')}</Button></>}>
          <Field label={t('Яагаад энэ сэдэв?', 'Why this topic?')}>{(id) => <Textarea id={id} rows={4} value={note} onChange={(e) => setNote(e.target.value)} />}</Field>
        </Dialog>
      ) : null}
    </div>
  )
}

function StaffThesis() {
  const { t, lang } = useLang()
  const actor = useActor()!
  const { has } = useAuth()
  const { run } = useToast()
  const topics = useTable('thesis_topics')
  const reqs = useTable('thesis_requests')
  const faculty = useTable('faculty')
  const pmap = useProfileMap()
  const [add, setAdd] = useState(false)
  const [f, setF] = useState({ title: '', description: '', supervisor_id: '' })
  const [def, setDef] = useState<Record<string, string>>({})
  const pending = reqs.filter((r) => r.status === 'pending')
  const approved = reqs.filter((r) => r.status === 'approved')
  const canSchedule = has('head', 'admin')
  const mineFac = faculty.find((x) => x.email === actor.profile?.email)
  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap items-center gap-2">
        <Button variant="secondary" onClick={() => { setF({ title: '', description: '', supervisor_id: mineFac?.id || faculty[0]?.id || '' }); setAdd(true) }}><Plus aria-hidden /> {t('Сэдэв нэмэх', 'Add topic')}</Button>
        <span className="text-[13px] text-muted">{t(`${topics.filter((x) => x.status === 'available').length} чөлөөтэй сэдэв`, `${topics.filter((x) => x.status === 'available').length} open topics`)}</span>
      </div>
      <section>
        <h2 className="mb-3 text-[15px] font-semibold text-ink">{t('Шинэ хүсэлтүүд', 'New requests')} · {pending.length}</h2>
        {!pending.length ? <p className="text-[13.5px] text-muted">{t('Хүсэлт алга.', 'None.')}</p> : null}
        <ul className="grid gap-3">
          {pending.map((r) => (
            <li key={r.id}>
              <Card className="flex flex-wrap items-start gap-4 p-5">
                <div className="min-w-0 flex-1">
                  <Author p={pmap.get(r.student_id)} sub={`${pmap.get(r.student_id)?.full_name} · ${relative(r.created_at, lang)}`} />
                  <p className="mt-2 text-[14.5px] font-semibold text-ink">{topics.find((x) => x.id === r.topic_id)?.title}</p>
                  {r.note ? <p className="mt-1 text-[13.5px] text-ink-2">{r.note}</p> : null}
                </div>
                <div className="flex gap-2">
                  <Button size="sm" variant="leaf" onClick={() => void run(() => decideThesis(actor, r.id, true), t('Батлагдлаа', 'Approved'))}><Check aria-hidden /> {t('Батлах', 'Approve')}</Button>
                  <Button size="sm" variant="secondary" onClick={() => void run(() => decideThesis(actor, r.id, false))}><X aria-hidden /> {t('Татгалзах', 'Decline')}</Button>
                </div>
              </Card>
            </li>
          ))}
        </ul>
      </section>
      <section>
        <h2 className="mb-3 text-[15px] font-semibold text-ink">{t('Удирдаж буй оюутнууд', 'Students in progress')} · {approved.length}</h2>
        <ul className="grid gap-3 lg:grid-cols-2">
          {approved.map((r) => (
            <li key={r.id}>
              <Card className="p-5">
                <Author p={pmap.get(r.student_id)} sub={pmap.get(r.student_id)?.full_name} />
                <p className="mt-2 text-[14.5px] font-semibold text-ink">{topics.find((x) => x.id === r.topic_id)?.title}</p>
                <div className="mt-3"><Stages r={r} canComplete /></div>
                {canSchedule ? (
                  <div className="mt-3 flex flex-wrap items-end gap-2">
                    <Field label={t('Хамгаалалтын цаг', 'Defence time')}>{(id) => <Input id={id} type="datetime-local" value={def[r.id] || ''} onChange={(e) => setDef({ ...def, [r.id]: e.target.value })} />}</Field>
                    <Button size="sm" disabled={!def[r.id]} onClick={() => void run(() => scheduleDefense(actor, r.id, fromLocalInput(def[r.id]) || ''), t('Хуваарь гарлаа', 'Scheduled'))}>{t('Товлох', 'Schedule')}</Button>
                  </div>
                ) : r.defense_at ? (
                  <p className="mt-3 text-[13px] text-ink-2">{t('Хамгаалалт', 'Defence')}: {fmtDateTime(r.defense_at, lang)}</p>
                ) : null}
              </Card>
            </li>
          ))}
        </ul>
      </section>
      {add ? (
        <Dialog open onClose={() => setAdd(false)} title={t('Дипломын сэдэв нэмэх', 'Add thesis topic')} footer={<><Button variant="secondary" onClick={() => setAdd(false)}>{t('Болих', 'Cancel')}</Button><Button disabled={!f.supervisor_id} onClick={async () => { const ok = await run(async () => { await addThesisTopic(actor, f); return true }, t('Нэмэгдлээ', 'Added')); if (ok) setAdd(false) }}>{t('Нэмэх', 'Add')}</Button></>}>
          <div className="grid gap-3">
            <Field label={t('Сэдэв', 'Title')} required>{(id) => <Input id={id} value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} />}</Field>
            <Field label={t('Тайлбар', 'Description')}>{(id) => <Textarea id={id} rows={3} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} />}</Field>
            <Field label={t('Удирдагч', 'Supervisor')}>
              {(id) => (
                <Select id={id} value={f.supervisor_id} onChange={(e) => setF({ ...f, supervisor_id: e.target.value })}>
                  {faculty.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
                </Select>
              )}
            </Field>
          </div>
        </Dialog>
      ) : null}
    </div>
  )
}

function StudentReports() {
  const { t, lang } = useLang()
  const actor = useActor()!
  const { run } = useToast()
  const reports = useTable('internship_reports').filter((r) => r.user_id === actor.id).sort((a, b) => b.week - a.week)
  const [f, setF] = useState({ week: (reports[0]?.week || 0) + 1, org: reports[0]?.org || '', summary: '', hours: 20 })
  return (
    <div className="grid gap-6 lg:grid-cols-[360px_1fr]">
      <Card className="h-fit p-5">
        <h2 className="text-[15px] font-semibold text-ink">{t('Долоо хоногийн тайлан', 'Weekly report')}</h2>
        <form className="mt-3 grid gap-3" onSubmit={(e) => { e.preventDefault(); void run(async () => { await submitInternshipReport(actor, { ...f, summary: f.summary.trim(), org: f.org.trim() }); setF({ ...f, week: f.week + 1, summary: '' }) }, t('Тайлан илгээгдлээ', 'Report sent')) }}>
          <div className="grid grid-cols-2 gap-3">
            <Field label={t('Долоо хоног', 'Week')}>{(id) => <Input id={id} type="number" min={1} max={20} value={f.week} onChange={(e) => setF({ ...f, week: Number(e.target.value) || 1 })} />}</Field>
            <Field label={t('Цаг', 'Hours')}>{(id) => <Input id={id} type="number" min={0} max={60} value={f.hours} onChange={(e) => setF({ ...f, hours: Number(e.target.value) || 0 })} />}</Field>
          </div>
          <Field label={t('Байгууллага', 'Organisation')}>{(id) => <Input id={id} value={f.org} onChange={(e) => setF({ ...f, org: e.target.value })} />}</Field>
          <Field label={t('Юу хийсэн, юу сурсан', 'What you did and learned')}>{(id) => <Textarea id={id} rows={4} value={f.summary} onChange={(e) => setF({ ...f, summary: e.target.value })} />}</Field>
          <Button type="submit" disabled={!f.org.trim() || f.summary.trim().length < 20}>{t('Илгээх', 'Submit')}</Button>
        </form>
      </Card>
      <ul className="grid content-start gap-3">
        {!reports.length ? <Empty icon={<ClipboardList />} title={t('Тайлан алга', 'No reports yet')} /> : null}
        {reports.map((r) => (
          <li key={r.id}>
            <Card className="p-4">
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-[14.5px] font-semibold text-ink">{t(`${r.week}-р долоо хоног`, `Week ${r.week}`)} · {r.org}</p>
                <Badge tone={r.status === 'reviewed' ? 'leaf' : 'brand'}>{r.status === 'reviewed' ? t('Хянагдсан', 'Reviewed') : t('Илгээсэн', 'Submitted')}</Badge>
                <span className="ml-auto text-[12px] text-muted">{r.hours} {t('цаг', 'h')} · {fmtDate(r.created_at, lang)}</span>
              </div>
              <p className="mt-1 text-[13.5px] text-ink-2">{r.summary}</p>
              {r.feedback ? <p className="mt-2 border-l-2 border-leaf pl-2 text-[13px] text-ink">{r.feedback}</p> : null}
            </Card>
          </li>
        ))}
      </ul>
    </div>
  )
}

function ReviewReports() {
  const { t, lang } = useLang()
  const actor = useActor()!
  const { run } = useToast()
  const reports = useTable('internship_reports')
  const pmap = useProfileMap()
  const [fb, setFb] = useState<Record<string, string>>({})
  const queue = reports.filter((r) => r.status === 'submitted').sort((a, b) => a.created_at.localeCompare(b.created_at))
  return (
    <section className="mt-6">
      <h2 className="mb-3 text-[15px] font-semibold text-ink">{t('Хянах тайлангууд', 'Reports to review')} · {queue.length}</h2>
      {!queue.length ? <p className="text-[13.5px] text-muted">{t('Хянах тайлан алга.', 'Nothing to review.')}</p> : null}
      <ul className="grid gap-3">
        {queue.map((r) => (
          <li key={r.id}>
            <Card className="p-4">
              <Author p={pmap.get(r.user_id)} sub={`${t(`${r.week}-р долоо хоног`, `Week ${r.week}`)} · ${r.org} · ${r.hours}${t(' цаг', 'h')} · ${relative(r.created_at, lang)}`} />
              <p className="mt-2 text-[14px] text-ink-2">{r.summary}</p>
              <div className="mt-3 flex gap-2">
                <Input value={fb[r.id] || ''} onChange={(e) => setFb({ ...fb, [r.id]: e.target.value })} placeholder={t('Санал…', 'Feedback…')} aria-label={t('Санал', 'Feedback')} />
                <Button size="sm" onClick={() => void run(() => reviewInternshipReport(actor, r.id, (fb[r.id] || '').trim()), t('Хянагдлаа', 'Reviewed'))}>{t('Хянасан', 'Mark reviewed')}</Button>
              </div>
            </Card>
          </li>
        ))}
      </ul>
    </section>
  )
}
