import { useMemo, useState, type ReactNode } from 'react'
import { Link, useSearchParams } from 'react-router'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Check, Database, Download, EyeOff, RefreshCw, Search, ShieldCheck, Sparkles, X } from 'lucide-react'
import type { Role, TableName } from '@/types/db'
import { APP_STATUS_L, COMM_L, pickL, ROLE_L, useLang } from '@/lib/i18n'
import { fmtDateTime, relative, weekKey } from '@/lib/time'
import { countBy, download, pct, toCsv } from '@/lib/utils'
import { DEMO_MODE } from '@/data/auth'
import { store, useTable } from '@/data/store'
import { resetDemoData } from '@/data/local-backend'
import { moderate } from '@/data/actions/community'
import { reviewOpportunity } from '@/data/actions/work'
import { grantRole, moderateFeedback, revokeRole } from '@/data/actions/support'
import { isTargeted } from '@/data/actions/news'
import { useActor, useProfileMap } from '@/hooks/data'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input, Select } from '@/components/ui/form'
import { Badge, Empty, PageHeader, Progress, Tabs } from '@/components/ui/misc'
import { useToast } from '@/components/ui/toast'

/* Administrator dashboard (FR-95…FR-100): approvals, moderation, roles,
   live metrics, audit log, CSV export and the demo reset. */

type Tab = 'metrics' | 'approvals' | 'moderation' | 'users' | 'audit' | 'export'
const ROLES: Role[] = ['student', 'teacher', 'head', 'admin', 'org', 'alumni', 'counselor']

export default function Admin() {
  const { t } = useLang()
  const [params, setParams] = useSearchParams()
  const tab = (params.get('tab') as Tab) || 'metrics'
  const opps = useTable('opportunities')
  const reports = useTable('reports')
  const feedback = useTable('course_feedback')
  return (
    <div>
      <PageHeader title={t('Админ самбар', 'Admin dashboard')} description={t('Тэнхимийн Hub-ийн үйл ажиллагаа, батлах зүйлс, эрх, аудит.', 'Hub activity, approvals, roles and the audit trail.')} />
      <Tabs
        className="mb-5"
        value={tab}
        onChange={(v) => setParams(v === 'metrics' ? {} : { tab: v }, { replace: true })}
        tabs={[
          { value: 'metrics', label: t('Үзүүлэлт', 'Metrics') },
          { value: 'approvals', label: t('Батлах', 'Approvals'), count: opps.filter((o) => o.status === 'pending').length },
          { value: 'moderation', label: t('Модераци', 'Moderation'), count: reports.filter((r) => r.status === 'open').length + feedback.filter((f) => f.status === 'pending').length },
          { value: 'users', label: t('Хэрэглэгч, эрх', 'Users & roles') },
          { value: 'audit', label: t('Аудит', 'Audit log') },
          { value: 'export', label: t('Экспорт', 'Export') },
        ]}
      />
      {tab === 'metrics' ? <Metrics /> : tab === 'approvals' ? <Approvals /> : tab === 'moderation' ? <Moderation /> : tab === 'users' ? <Users /> : tab === 'audit' ? <Audit /> : <Export />}
    </div>
  )
}

/* ------------------------------- metrics ------------------------------- */
const AXIS = { fontSize: 12, fill: '#64748b' }

function ChartCard({ title, children, note }: { title: string; children: ReactNode; note?: ReactNode }) {
  return (
    <Card className="min-w-0 p-5">
      <h2 className="text-[14.5px] font-semibold text-ink">{title}</h2>
      {note ? <p className="text-[12px] text-muted">{note}</p> : null}
      <div className="mt-3 h-56">{children}</div>
    </Card>
  )
}

function Tip({ active, payload, label }: { active?: boolean; payload?: { value: number }[]; label?: string }) {
  if (!active || !payload?.length) return null
  return (
    <div className="rounded-item border border-line bg-white px-3 py-2 text-[12.5px] shadow-lift">
      <p className="text-muted">{label}</p>
      <p className="font-semibold tabular-nums text-ink">{payload[0].value}</p>
    </div>
  )
}

function SingleBars({ data, horizontal }: { data: { name: string; value: number }[]; horizontal?: boolean }) {
  return (
    <ResponsiveContainer width="100%" height="100%">
      {horizontal ? (
        <BarChart data={data} layout="vertical" margin={{ left: 8, right: 16, top: 4, bottom: 4 }} barCategoryGap={6}>
          <CartesianGrid horizontal={false} stroke="#eef2f7" />
          <XAxis type="number" allowDecimals={false} tick={AXIS} axisLine={false} tickLine={false} />
          <YAxis type="category" dataKey="name" width={120} tick={AXIS} axisLine={false} tickLine={false} />
          <Tooltip content={<Tip />} cursor={{ fill: '#eaf3ff' }} />
          <Bar dataKey="value" fill="#0052cc" radius={[0, 4, 4, 0]} maxBarSize={18} />
        </BarChart>
      ) : (
        <BarChart data={data} margin={{ left: -16, right: 8, top: 4, bottom: 4 }} barCategoryGap={4}>
          <CartesianGrid vertical={false} stroke="#eef2f7" />
          <XAxis dataKey="name" tick={AXIS} axisLine={false} tickLine={false} />
          <YAxis allowDecimals={false} tick={AXIS} axisLine={false} tickLine={false} />
          <Tooltip content={<Tip />} cursor={{ fill: '#eaf3ff' }} />
          <Bar dataKey="value" fill="#0052cc" radius={[4, 4, 0, 0]} maxBarSize={28} />
        </BarChart>
      )}
    </ResponsiveContainer>
  )
}

function Metrics() {
  const { t, lang } = useLang()
  const profiles = useTable('profiles')
  const roles = useTable('user_roles')
  const anns = useTable('announcements')
  const reads = useTable('announcement_reads')
  const apps = useTable('applications')
  const posts = useTable('posts')
  const regs = useTable('seminar_registrations')
  const logs = useTable('watering_logs')
  const tickets = useTable('tickets')
  const [demo, setDemo] = useState(true)

  const studentIds = useMemo(() => new Set(roles.filter((r) => r.role === 'student').map((r) => r.user_id)), [roles])
  const students = profiles.filter((p) => studentIds.has(p.id) && (demo || !p.is_demo))
  const active7 = students.filter((p) => Date.now() - new Date(p.last_active_at).getTime() < 7 * 86400000).length

  const weeks = useMemo(() => {
    const out: { name: string; value: number }[] = []
    for (let i = 7; i >= 0; i--) {
      const k = weekKey(new Date(Date.now() - i * 7 * 86400000).toISOString())
      out.push({ name: k.slice(-3), value: students.filter((p) => weekKey(p.created_at) === k).length })
    }
    return out
  }, [students])
  const appData = Object.entries(countBy(apps.filter((a) => a.status !== 'withdrawn'), (a) => a.status)).map(([k, v]) => ({ name: pickL(APP_STATUS_L, k as keyof typeof APP_STATUS_L, lang), value: v })).sort((a, b) => b.value - a.value)
  const postData = Object.entries(countBy(posts.filter((p) => !p.hidden), (p) => p.category)).map(([k, v]) => ({ name: pickL(COMM_L, k as keyof typeof COMM_L, lang), value: v })).sort((a, b) => b.value - a.value).slice(0, 8)
  const reach = anns
    .filter((a) => a.status === 'published' && a.priority !== 'info')
    .sort((a, b) => (b.published_at || '').localeCompare(a.published_at || ''))
    .slice(0, 6)
    .map((a) => {
      const target = students.filter((p) => isTargeted(a, p))
      const ids = new Set(target.map((p) => p.id))
      const r = reads.filter((x) => x.announcement_id === a.id && ids.has(x.user_id))
      return { a, n: target.length, read: pct(r.length, target.length), ack: pct(r.filter((x) => x.acknowledged_at).length, target.length) }
    })
  const solved = tickets.filter((x) => x.status === 'resolved' || x.status === 'closed')
  const inSla = solved.filter((x) => new Date(x.updated_at || x.created_at).getTime() <= new Date(x.sla_due).getTime()).length

  const stats: [string, number | string][] = [
    [t('Оюутан', 'Students'), students.length],
    [t('7 хоногт идэвхтэй', 'Active in 7 days'), active7],
    [t('Өргөдөл', 'Applications'), apps.filter((a) => a.status !== 'withdrawn').length],
    [t('Семинарын ирц', 'Seminar attendance'), regs.filter((r) => r.attended_at).length],
    [t('Ургамлын check-in', 'Plant check-ins'), logs.length],
    [t('SLA-д шийдсэн', 'Solved within SLA'), solved.length ? pct(inSla, solved.length) + '%' : '—'],
  ]
  return (
    <div className="grid gap-5">
      <label className="inline-flex items-center gap-2 text-[13px] text-muted">
        <input type="checkbox" checked={demo} onChange={(e) => setDemo(e.target.checked)} className="accent-[#0052cc]" />
        {t('Жишээ (demo) хэрэглэгчдийг тоонд оруулах', 'Include sample (demo) users in counts')}
      </label>
      <dl className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        {stats.map(([l, v]) => (
          <div key={l} className="rounded-panel border border-line bg-white p-4 shadow-soft">
            <dt className="text-[12.5px] text-muted">{l}</dt>
            <dd className="mt-1 font-display text-[30px] leading-none tabular-nums text-ink">{v}</dd>
          </div>
        ))}
      </dl>
      <div className="grid gap-5 lg:grid-cols-2">
        <ChartCard title={t('Шинээр бүртгүүлсэн оюутан, долоо хоногоор', 'New students per week')} note={t('Сүүлийн 8 долоо хоног (ISO долоо хоног)', 'Last 8 ISO weeks')}>
          <SingleBars data={weeks} />
        </ChartCard>
        <ChartCard title={t('Өргөдөл, төлвөөр', 'Applications by status')}>
          {appData.length ? <SingleBars data={appData} horizontal /> : <p className="text-[13px] text-muted">{t('Өгөгдөл алга', 'No data')}</p>}
        </ChartCard>
        <ChartCard title={t('Community нийтлэл, ангиллаар', 'Community posts by category')}>
          {postData.length ? <SingleBars data={postData} horizontal /> : <p className="text-[13px] text-muted">{t('Өгөгдөл алга', 'No data')}</p>}
        </ChartCard>
        <Card className="min-w-0 p-5">
          <h2 className="text-[14.5px] font-semibold text-ink">{t('Чухал мэдээний хүртээмж', 'Reach of important notices')}</h2>
          <p className="text-[12px] text-muted">{t('Уншсан / баталгаажуулсан хувь, зорилтот оюутнуудаас', 'Read / confirmed, share of targeted students')}</p>
          <ul className="mt-3 grid gap-3">
            {reach.map(({ a, n, read, ack }) => (
              <li key={a.id}>
                <p className="flex justify-between gap-2 text-[13px]"><span className="truncate font-medium text-ink">{a.title}</span><span className="shrink-0 tabular-nums text-muted">{read}% / {a.priority === 'mandatory' ? ack + '%' : '—'} · n={n}</span></p>
                <Progress value={read} className="mt-1" tone={read >= 70 ? 'leaf' : read >= 40 ? 'brand' : 'warn'} />
              </li>
            ))}
            {!reach.length ? <li className="text-[13px] text-muted">{t('Чухал мэдээ алга.', 'No important notices.')}</li> : null}
          </ul>
        </Card>
      </div>
    </div>
  )
}

/* ------------------------------ approvals ------------------------------ */
function Approvals() {
  const { t, lang } = useLang()
  const actor = useActor()!
  const { run } = useToast()
  const opps = useTable('opportunities')
  const pmap = useProfileMap()
  const pending = opps.filter((o) => o.status === 'pending').sort((a, b) => a.created_at.localeCompare(b.created_at))
  if (!pending.length) return <Empty icon={<Sparkles />} title={t('Батлах боломж алга', 'Nothing to approve')} />
  return (
    <ul className="grid gap-3">
      {pending.map((o) => (
        <li key={o.id}>
          <Card className="grid gap-3 p-5 md:grid-cols-[1fr_auto]">
            <div>
              <p className="text-[12px] text-muted">{t('Санал болгосон', 'Suggested by')} @{o.suggested_by ? pmap.get(o.suggested_by)?.nickname : '—'} · {relative(o.created_at, lang)}</p>
              <h2 className="mt-1 text-[15.5px] font-semibold text-ink">{o.title}</h2>
              <p className="text-[13px] text-muted">{o.provider} · {o.country} · {o.deadline ? fmtDateTime(o.deadline, lang) : t('Хугацаагүй', 'No deadline')}</p>
              <p className="mt-2 text-[14px] leading-6 text-ink-2">{o.description}</p>
              {o.link ? <a href={o.link} target="_blank" rel="noreferrer" className="mt-1 inline-block text-[13px] font-semibold text-brand">{o.link}</a> : null}
            </div>
            <div className="flex gap-2 md:flex-col">
              <Button size="sm" variant="leaf" onClick={() => void run(() => reviewOpportunity(actor, o.id, true), t('Нийтлэгдлээ', 'Published'))}><Check aria-hidden /> {t('Батлах', 'Approve')}</Button>
              <Button size="sm" variant="secondary" onClick={() => void run(() => reviewOpportunity(actor, o.id, false), t('Татгалзлаа', 'Rejected'))}><X aria-hidden /> {t('Татгалзах', 'Reject')}</Button>
            </div>
          </Card>
        </li>
      ))}
    </ul>
  )
}

/* ------------------------------ moderation ----------------------------- */
function Moderation() {
  const { t, lang } = useLang()
  const actor = useActor()!
  const { run } = useToast()
  const reports = useTable('reports')
  const posts = useTable('posts')
  const comments = useTable('comments')
  const feedback = useTable('course_feedback')
  const faculty = useTable('faculty')
  const pmap = useProfileMap()
  const open = reports.filter((r) => r.status === 'open').sort((a, b) => a.created_at.localeCompare(b.created_at))
  const fbPending = feedback.filter((f) => f.status === 'pending')
  const preview = (kind: string, id: string) => {
    if (kind === 'post') { const p = posts.find((x) => x.id === id); return p ? { text: `${p.title}\n${p.body}`, by: p.author_id, link: `/app/community/${p.id}` } : null }
    if (kind === 'comment') { const c = comments.find((x) => x.id === id); return c ? { text: c.body, by: c.author_id, link: `/app/community/${c.post_id}` } : null }
    const f = feedback.find((x) => x.id === id)
    return f ? { text: f.text, by: '', link: '/app/faculty' } : null
  }
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <section>
        <h2 className="mb-3 text-[15px] font-semibold text-ink">{t('Мэдээлэгдсэн агуулга', 'Reported content')} · {open.length}</h2>
        {!open.length ? <Empty icon={<ShieldCheck />} title={t('Мэдээлэл алга', 'No reports')} /> : null}
        <ul className="grid gap-3">
          {open.map((r) => {
            const pv = preview(r.target_kind, r.target_id)
            return (
              <li key={r.id}>
                <Card className="p-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone="must">{r.reason}</Badge>
                    <Badge>{r.target_kind}</Badge>
                    <span className="ml-auto text-[12px] text-muted">{relative(r.created_at, lang)}</span>
                  </div>
                  {pv ? (
                    <>
                      <p className="mt-2 line-clamp-4 whitespace-pre-line text-[13.5px] text-ink-2">{pv.text}</p>
                      <p className="mt-1 text-[12px] text-muted">{pv.by ? '@' + pmap.get(pv.by)?.nickname + ' · ' : ''}<Link to={pv.link} className="font-semibold text-brand">{t('Нээх', 'Open')}</Link></p>
                    </>
                  ) : (
                    <p className="mt-2 text-[13px] text-muted">{t('Агуулга устгагдсан.', 'Content was deleted.')}</p>
                  )}
                  <div className="mt-3 flex gap-2">
                    <Button size="sm" variant="danger-soft" onClick={() => void run(() => moderate(actor, r.id, 'hide'), t('Нуугдлаа', 'Hidden'))}><EyeOff aria-hidden /> {t('Нуух', 'Hide')}</Button>
                    <Button size="sm" variant="secondary" onClick={() => void run(() => moderate(actor, r.id, 'dismiss'), t('Хэрэгсэхгүй болголоо', 'Dismissed'))}>{t('Хэрэгсэхгүй', 'Dismiss')}</Button>
                  </div>
                </Card>
              </li>
            )
          })}
        </ul>
      </section>
      <section>
        <h2 className="mb-3 text-[15px] font-semibold text-ink">{t('Хичээлийн санал (нэргүй)', 'Course feedback (anonymous)')} · {fbPending.length}</h2>
        {!fbPending.length ? <p className="text-[13.5px] text-muted">{t('Хянах санал алга.', 'Nothing to review.')}</p> : null}
        <ul className="grid gap-3">
          {fbPending.map((f) => (
            <li key={f.id}>
              <Card className="p-4">
                <p className="text-[12px] text-muted">{faculty.find((x) => x.id === f.faculty_id)?.name} · {f.course} · {relative(f.created_at, lang)}</p>
                <p className="mt-1 text-[14px] text-ink-2">{f.text}</p>
                <div className="mt-3 flex gap-2">
                  <Button size="sm" variant="leaf" onClick={() => void run(() => moderateFeedback(actor, f.id, true), t('Нийтлэгдлээ', 'Published'))}><Check aria-hidden /> {t('Нийтлэх', 'Publish')}</Button>
                  <Button size="sm" variant="secondary" onClick={() => void run(() => moderateFeedback(actor, f.id, false), t('Татгалзлаа', 'Rejected'))}><X aria-hidden /> {t('Татгалзах', 'Reject')}</Button>
                </div>
              </Card>
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}

/* ---------------------------- users & roles ---------------------------- */
function Users() {
  const { t, lang } = useLang()
  const actor = useActor()!
  const { run } = useToast()
  const profiles = useTable('profiles')
  const roles = useTable('user_roles')
  const [q, setQ] = useState('')
  const [add, setAdd] = useState<Record<string, Role>>({})
  const isAdminRole = actor.roles.includes('admin')
  const s = q.trim().toLowerCase()
  const list = profiles.filter((p) => !s || [p.full_name, p.nickname, p.email].join(' ').toLowerCase().includes(s)).sort((a, b) => a.full_name.localeCompare(b.full_name)).slice(0, 60)
  return (
    <div>
      <div className="relative mb-4 max-w-md">
        <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
        <Input className="pl-9" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('Нэр, nickname, имэйл…', 'Name, nickname, email…')} aria-label={t('Хэрэглэгч хайх', 'Search users')} />
      </div>
      {!isAdminRole ? <p className="mb-3 text-[13px] text-muted">{t('Эрх олгох, хасахыг зөвхөн админ хийнэ.', 'Only the administrator can grant or revoke roles.')}</p> : null}
      <div className="overflow-x-auto rounded-panel border border-line bg-white shadow-soft">
        <table className="w-full min-w-[760px] text-left text-[13.5px]">
          <thead className="border-b border-line bg-canvas text-[12px] font-semibold text-muted">
            <tr>
              <th className="px-4 py-2.5">{t('Хэрэглэгч', 'User')}</th>
              <th className="px-4 py-2.5">{t('Эрх', 'Roles')}</th>
              <th className="px-4 py-2.5">{t('Сүүлд идэвхтэй', 'Last active')}</th>
              {isAdminRole ? <th className="px-4 py-2.5">{t('Эрх нэмэх', 'Grant')}</th> : null}
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {list.map((p) => {
              const mine = roles.filter((r) => r.user_id === p.id)
              const next = add[p.id] || ROLES.find((r) => !mine.some((m) => m.role === r)) || 'student'
              return (
                <tr key={p.id}>
                  <td className="px-4 py-2.5">
                    <p className="font-medium text-ink">{p.full_name} {p.is_demo ? <Badge tone="demo" className="ml-1">demo</Badge> : null}</p>
                    <p className="text-[12px] text-muted">@{p.nickname} · {p.email}</p>
                  </td>
                  <td className="px-4 py-2.5">
                    <div className="flex flex-wrap gap-1">
                      {mine.map((r) => (
                        <span key={r.id} className="inline-flex items-center gap-1 rounded-chip bg-sky px-2 py-0.5 text-[12px] font-semibold text-royal">
                          {pickL(ROLE_L, r.role, lang)}
                          {isAdminRole ? (
                            <button type="button" aria-label={t('Эрх хасах', 'Revoke') + ' ' + r.role} onClick={() => { if (confirm(t(`${p.full_name}-с "${pickL(ROLE_L, r.role, 'mn')}" эрхийг хасах уу?`, `Revoke ${r.role} from ${p.full_name}?`))) void run(() => revokeRole(actor, p.id, r.role), t('Эрх хасагдлаа', 'Role revoked')) }} className="text-royal/60 hover:text-must">
                              <X className="size-3" />
                            </button>
                          ) : null}
                        </span>
                      ))}
                    </div>
                  </td>
                  <td className="px-4 py-2.5 text-muted">{relative(p.last_active_at, lang)}</td>
                  {isAdminRole ? (
                    <td className="px-4 py-2.5">
                      <div className="flex gap-1.5">
                        <Select className="h-8 w-40 text-[13px]" value={next} onChange={(e) => setAdd({ ...add, [p.id]: e.target.value as Role })} aria-label={t('Эрх', 'Role')}>
                          {ROLES.filter((r) => !mine.some((m) => m.role === r)).map((r) => <option key={r} value={r}>{pickL(ROLE_L, r, lang)}</option>)}
                        </Select>
                        <Button size="sm" variant="secondary" disabled={mine.length >= ROLES.length} onClick={() => void run(() => grantRole(actor, p.id, next), t('Эрх олгогдлоо', 'Role granted'))}>{t('Олгох', 'Grant')}</Button>
                      </div>
                    </td>
                  ) : null}
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}

/* -------------------------------- audit -------------------------------- */
function Audit() {
  const { t, lang } = useLang()
  const logs = useTable('audit_logs')
  const pmap = useProfileMap()
  const [q, setQ] = useState('')
  const list = logs.filter((l) => !q.trim() || (l.action + ' ' + l.entity).toLowerCase().includes(q.trim().toLowerCase())).sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 200)
  return (
    <div>
      <div className="mb-4 flex flex-wrap gap-2">
        <Input className="max-w-xs" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t('Үйлдэл шүүх (role., moderation.)', 'Filter actions (role., moderation.)')} aria-label={t('Аудит шүүх', 'Filter audit')} />
        <Button variant="secondary" onClick={() => download(`ismd-audit-${new Date().toISOString().slice(0, 10)}.csv`, toCsv(logs.map((l) => ({ at: l.created_at, actor: pmap.get(l.actor_id)?.email || l.actor_id, action: l.action, entity: l.entity, entity_id: l.entity_id, meta: l.meta }))), 'text/csv;charset=utf-8')}><Download aria-hidden /> CSV</Button>
      </div>
      {!list.length ? <Empty icon={<Database />} title={t('Бичлэг алга', 'No entries')} /> : null}
      <ul className="divide-y divide-line overflow-hidden rounded-panel border border-line bg-white">
        {list.map((l) => (
          <li key={l.id} className="grid gap-1 px-4 py-2.5 text-[13px] md:grid-cols-[170px_180px_1fr]">
            <span className="text-muted">{fmtDateTime(l.created_at, lang)}</span>
            <span className="font-medium text-ink">{pmap.get(l.actor_id)?.full_name || l.actor_id}</span>
            <span className="text-ink-2"><code className="font-mono text-[12px] text-royal">{l.action}</code> · {l.entity} {Object.keys(l.meta || {}).length ? <span className="text-muted">{JSON.stringify(l.meta)}</span> : null}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

/* ------------------------------- export -------------------------------- */
const EXPORTABLE: TableName[] = ['profiles', 'user_roles', 'announcements', 'announcement_reads', 'opportunities', 'positions', 'applications', 'projects', 'certificates', 'posts', 'seminars', 'seminar_registrations', 'plants', 'watering_logs', 'portfolio_items', 'tickets', 'improvements', 'club_memberships', 'audit_logs']

function Export() {
  const { t } = useLang()
  const { run } = useToast()
  const [table, setTable] = useState<TableName>('applications')
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Card className="p-5">
        <h2 className="text-[15px] font-semibold text-ink">{t('CSV экспорт', 'CSV export')}</h2>
        <p className="mt-1 text-[13px] text-muted">{t('Excel-д кирилл зөв нээгдэнэ. Нууц үг, сэтгэл зүйн мэдээлэл экспортлогдохгүй.', 'Opens correctly in Excel. Passwords and wellbeing data are never exported.')}</p>
        <div className="mt-4 flex gap-2">
          <Select value={table} onChange={(e) => setTable(e.target.value as TableName)} aria-label={t('Хүснэгт', 'Table')}>
            {EXPORTABLE.map((x) => <option key={x} value={x}>{x}</option>)}
          </Select>
          <Button onClick={() => void run(async () => { const rows = (await store.all(table)) as unknown as Record<string, unknown>[]; download(`ismd-${table}-${new Date().toISOString().slice(0, 10)}.csv`, toCsv(rows), 'text/csv;charset=utf-8') }, t('Татагдлаа', 'Downloaded'))}><Download aria-hidden /> {t('Татах', 'Download')}</Button>
        </div>
      </Card>
      {DEMO_MODE && store.backend.kind === 'local' ? (
        <Card className="border-[#f0e2a8] p-5">
          <h2 className="text-[15px] font-semibold text-ink">{t('Demo өгөгдлийг шинэчлэх', 'Reset demo data')}</h2>
          <p className="mt-1 text-[13px] text-muted">{t('Энэ хөтөч дээрх бүх өгөгдлийг анхны жишээ төлөвт буцаана. Зөвхөн demo горимд.', 'Restores every table in this browser to the initial sample state. Demo mode only.')}</p>
          <Button className="mt-4" variant="danger-soft" onClick={() => { if (confirm(t('Бүх өөрчлөлт устаж, жишээ өгөгдөл сэргэнэ. Үргэлжлүүлэх үү?', 'All changes will be lost and sample data restored. Continue?'))) resetDemoData() }}><RefreshCw aria-hidden /> {t('Шинэчлэх', 'Reset')}</Button>
        </Card>
      ) : null}
    </div>
  )
}
