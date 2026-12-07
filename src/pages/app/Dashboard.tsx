import { useMemo, type ReactNode } from 'react'
import { Link } from 'react-router'
import { ArrowRight, Briefcase, ClipboardCheck, Coffee, Droplets, FolderKanban, HeartHandshake, Inbox, Megaphone, MessagesSquare, Presentation, Radar, ShieldCheck, Sparkles, Sprout } from 'lucide-react'
import { APP_STATUS_L, pickL, ROLE_L, useLang } from '@/lib/i18n'
import { fmtDateTime, fmtLongDay, relative, weekKey } from '@/lib/time'
import { cn } from '@/lib/utils'
import { useAuth } from '@/data/auth'
import { useTable } from '@/data/store'
import { plantHealth } from '@/data/actions/green'
import { moodCheckin } from '@/data/actions/support'
import { matchOpportunity } from '@/lib/match'
import { useMe, useMyAnnouncements, useProfileMap } from '@/hooks/data'
import { useRadarItems } from '@/hooks/radar'
import { Card } from '@/components/ui/card'
import { Badge, useNow } from '@/components/ui/misc'
import { ButtonLink } from '@/components/ui/button'
import { useToast } from '@/components/ui/toast'
import { CharacterRenderer } from '@/components/character/CharacterRenderer'
import { PlantArt } from '@/components/green/PlantArt'
import { Countdown, PriorityBadge } from '../shared'
import { RadarRow } from './Radar'

/* Role-aware home. Every number is counted from live data; every block
   links to the page where the work is done. */

function Panel({ title, icon, to, linkLabel, children, className }: { title: ReactNode; icon: ReactNode; to?: string; linkLabel?: string; children: ReactNode; className?: string }) {
  const { t } = useLang()
  return (
    <Card className={cn('flex flex-col', className)}>
      <div className="flex items-center justify-between gap-3 px-5 pb-2 pt-4">
        <h2 className="flex items-center gap-2 text-[14.5px] font-semibold text-ink [&_svg]:size-4 [&_svg]:text-brand">
          {icon}
          {title}
        </h2>
        {to ? (
          <Link to={to} className="inline-flex items-center gap-1 text-[12.5px] font-semibold text-brand">
            {linkLabel || t('Бүгдийг', 'See all')} <ArrowRight className="size-3.5" aria-hidden />
          </Link>
        ) : null}
      </div>
      <div className="flex-1">{children}</div>
    </Card>
  )
}

function Muted({ children }: { children: ReactNode }) {
  return <p className="px-5 pb-5 pt-1 text-[13.5px] text-muted">{children}</p>
}

function Count({ n, label, to, tone = 'brand' }: { n: number; label: ReactNode; to: string; tone?: 'brand' | 'must' | 'warn' | 'leaf' }) {
  return (
    <Link to={to} className="group rounded-panel border border-line bg-white p-4 shadow-soft hover:shadow-lift">
      <p className={cn('font-display text-[34px] leading-none tabular-nums', tone === 'must' ? 'text-must' : tone === 'warn' ? 'text-warn' : tone === 'leaf' ? 'text-leaf' : 'text-ink')}>{n}</p>
      <p className="mt-2 text-[13px] font-medium text-ink-2 group-hover:text-brand">{label}</p>
    </Link>
  )
}

export default function Dashboard() {
  const { t, lang } = useLang()
  const me = useMe()
  const { has } = useAuth()
  const now = useNow(60_000)
  const p = me.profile
  const hour = Number(new Intl.DateTimeFormat('en-GB', { hour: 'numeric', hour12: false, timeZone: 'Asia/Ulaanbaatar' }).format(now))
  const greet = hour < 11 ? t('Өглөөний мэнд', 'Good morning') : hour < 18 ? t('Өдрийн мэнд', 'Good afternoon') : t('Оройн мэнд', 'Good evening')
  const isStudent = has('student')

  return (
    <div>
      <section className="relative mb-6 overflow-hidden rounded-panel bg-navy px-6 py-6 text-white md:px-8">
        <div className="relative z-10 max-w-xl">
          <p className="text-[13px] text-white/60">{fmtLongDay(new Date(now).toISOString(), lang)}</p>
          <h1 className="mt-1 font-display text-[30px] leading-tight md:text-[38px]">
            {greet}, @{p.nickname || p.full_name}
          </h1>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {me.roles.map((r) => (
              <Badge key={r} tone="navy" className="bg-white/10 ring-white/20">{pickL(ROLE_L, r, lang)}</Badge>
            ))}
          </div>
        </div>
        {p.character ? <CharacterRenderer config={p.character} motion="wave" crop="full" className="absolute -bottom-10 right-4 hidden h-48 w-auto md:block" title={'@' + p.nickname} /> : null}
      </section>

      {isStudent ? <StudentHome /> : null}
      {has('teacher', 'head') ? <TeacherHome /> : null}
      {has('admin', 'head') ? <AdminHome /> : null}
      {has('org') ? <OrgHome /> : null}
      {has('counselor') ? <CounselorHome /> : null}
      {has('alumni') && !isStudent ? <AlumniHome /> : null}
    </div>
  )
}

/* ------------------------------- student ------------------------------- */
function StudentHome() {
  const { t, lang } = useLang()
  const me = useMe()
  const { run } = useToast()
  const anns = useMyAnnouncements()
  const reads = useTable('announcement_reads')
  const radar = useRadarItems()
  const opps = useTable('opportunities')
  const apps = useTable('applications')
  const positions = useTable('positions')
  const projects = useTable('projects')
  const plants = useTable('plants')
  const logs = useTable('watering_logs')
  const posts = useTable('posts')
  const moods = useTable('mood_checkins')
  const pmap = useProfileMap()
  const now = Date.now()

  const mustRead = anns.filter((a) => a.priority === 'mandatory' && !reads.some((r) => r.announcement_id === a.id && r.user_id === me.id && r.acknowledged_at))
  const upcoming = radar.filter((i) => !i.done && new Date(i.at).getTime() > now).slice(0, 5)
  const recs = useMemo(
    () =>
      opps
        .filter((o) => o.status === 'approved' && (!o.deadline || new Date(o.deadline).getTime() > now))
        .map((o) => ({ o, m: matchOpportunity(o, me.profile) }))
        .filter((x) => x.m.eligible)
        .sort((a, b) => b.m.percent - a.m.percent)
        .slice(0, 3),
    [opps, me.profile, now],
  )
  const myApps = apps.filter((a) => (a.applicant_id === me.id || a.teammates.includes(me.id)) && a.status !== 'withdrawn').sort((a, b) => (b.updated_at || b.created_at).localeCompare(a.updated_at || a.created_at))
  const plant = plants.find((x) => x.owner_id === me.id && x.status === 'owned')
  const health = plant ? plantHealth(plant.id, logs) : null
  const wk = weekKey()
  const mood = moods.find((m) => m.user_id === me.id && m.week === wk)
  const latest = posts.filter((x) => !x.hidden).sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 4)

  return (
    <div className="grid gap-5 lg:grid-cols-3">
      {mustRead.length ? (
        <Card className="border-[#f7c6cf] lg:col-span-3">
          <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
            <p className="flex items-center gap-2 text-[14.5px] font-semibold text-must">
              <Megaphone className="size-4" aria-hidden /> {t(`Заавал унших ${mustRead.length} мэдээ`, `${mustRead.length} mandatory notice${mustRead.length > 1 ? 's' : ''} to confirm`)}
            </p>
            <ButtonLink to="/app/news?filter=must" size="sm" variant="danger-soft">{t('Унших', 'Read now')}</ButtonLink>
          </div>
          <ul className="divide-y divide-line border-t border-line">
            {mustRead.slice(0, 3).map((a) => (
              <li key={a.id}>
                <Link to={`/app/news/${a.id}`} className="flex items-center justify-between gap-3 px-5 py-3 hover:bg-canvas">
                  <span className="truncate text-[14px] font-medium text-ink">{a.title}</span>
                  {a.deadline ? <Countdown iso={a.deadline} /> : <PriorityBadge p={a.priority} />}
                </Link>
              </li>
            ))}
          </ul>
        </Card>
      ) : null}

      <Panel title="Deadline Radar" icon={<Radar />} to="/app/radar" className="lg:col-span-2">
        {upcoming.length ? (
          <ul className="divide-y divide-line border-t border-line">
            {upcoming.map((i) => (
              <RadarRow key={i.id} i={i} />
            ))}
          </ul>
        ) : (
          <Muted>{t('Ойрын хугацаа алга. Боломж хадгалах эсвэл семинарт бүртгүүлэхэд энд гарна.', 'Nothing due soon. Saved opportunities and registrations show up here.')}</Muted>
        )}
      </Panel>

      <Panel title={t('Ногоон найз', 'Green Friend')} icon={<Sprout />} to="/app/green" linkLabel={t('Нээх', 'Open')}>
        {plant && health ? (
          <div className="flex items-center gap-4 px-5 pb-5">
            <PlantArt variant={plant.variant} state={health.state} className="h-24 w-auto" title={plant.name} />
            <div>
              <p className="text-[15px] font-semibold text-ink">{plant.name}</p>
              <p className="text-[12.5px] text-muted">{plant.location}</p>
              <Badge tone={health.state === 'healthy' ? 'leaf' : health.state === 'thirsty' ? 'warn' : 'must'} className="mt-2">
                <Droplets aria-hidden /> {health.state === 'healthy' ? t('Эрүүл', 'Healthy') : health.state === 'thirsty' ? t('Ус хүсэж байна', 'Thirsty') : t('Анхаарал хэрэгтэй', 'Needs care')}
              </Badge>
            </div>
          </div>
        ) : (
          <Muted>{t('Танд ургамал алга. Нэгийг сонгож асраарай.', 'You have no plant yet. Pick one to care for.')}</Muted>
        )}
      </Panel>

      <Panel title={t('Танд тохирох боломж', 'Opportunities for you')} icon={<Sparkles />} to="/app/opportunities" className="lg:col-span-2">
        {recs.length ? (
          <ul className="divide-y divide-line border-t border-line">
            {recs.map(({ o, m }) => (
              <li key={o.id}>
                <Link to={`/app/opportunities?focus=${o.id}`} className="flex items-center gap-4 px-5 py-3 hover:bg-canvas">
                  <span className="grid size-11 shrink-0 place-items-center rounded-full bg-sky font-display text-[15px] text-royal tabular-nums">{m.percent}%</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[14px] font-semibold text-ink">{o.title}</span>
                    <span className="block truncate text-[12.5px] text-muted">
                      {m.rules.filter((r) => r.score >= 0.5).map((r) => (lang === 'en' ? r.en : r.mn)).slice(0, 2).join(' · ') || o.provider}
                    </span>
                  </span>
                  {o.deadline ? <Countdown iso={o.deadline} /> : null}
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <Muted>{t('Профайлдаа ур чадвар, сонирхлоо нэмбэл илүү тохирсон санал гарна.', 'Add skills and interests to your profile for better matches.')}</Muted>
        )}
      </Panel>

      <Panel title={t('Энэ долоо хоног ямар байна?', 'How is this week going?')} icon={<HeartHandshake />} to="/app/wellbeing" linkLabel={t('Дэмжлэг', 'Support')}>
        <div className="px-5 pb-5">
          <div className="flex justify-between gap-1" role="group" aria-label={t('Сэтгэл санаа', 'Mood')}>
            {(['😣', '🙁', '😐', '🙂', '😄'] as const).map((e, i) => {
              const v = (i + 1) as 1 | 2 | 3 | 4 | 5
              return (
                <button
                  key={e}
                  type="button"
                  aria-pressed={mood?.mood === v}
                  aria-label={t(`${v} / 5`, `${v} of 5`)}
                  onClick={() => void run(() => moodCheckin(me, v), t('Баярлалаа', 'Thanks'))}
                  className={cn('grid size-11 place-items-center rounded-full text-[22px] transition-transform hover:scale-110', mood?.mood === v ? 'bg-sky ring-2 ring-brand' : 'bg-canvas')}
                >
                  {e}
                </button>
              )
            })}
          </div>
          <p className="mt-3 text-[12px] text-muted">{t('Зөвхөн танд харагдана. Хэцүү байвал сэтгэл зүйчтэй нууцаар ярилцаж болно.', 'Only you see this. If things are hard, you can talk to the counsellor confidentially.')}</p>
        </div>
      </Panel>

      <Panel title={t('Миний өргөдлүүд', 'My applications')} icon={<Briefcase />} to="/app/absd?tab=mine" className="lg:col-span-2">
        {myApps.length ? (
          <ul className="divide-y divide-line border-t border-line">
            {myApps.slice(0, 4).map((a) => {
              const title = a.kind === 'position' ? positions.find((x) => x.id === a.ref_id)?.title : projects.find((x) => x.id === a.ref_id)?.title
              return (
                <li key={a.id}>
                  <Link to={a.kind === 'project' ? `/app/projects/${a.ref_id}` : '/app/absd?tab=mine'} className="flex items-center justify-between gap-3 px-5 py-3 hover:bg-canvas">
                    <span className="min-w-0">
                      <span className="block truncate text-[14px] font-medium text-ink">{title || '—'}</span>
                      <span className="text-[12px] text-muted">{relative(a.updated_at || a.created_at, lang)}</span>
                    </span>
                    <Badge tone={a.status === 'accepted' || a.status === 'completed' ? 'leaf' : a.status === 'rejected' ? 'must' : a.status === 'interview' ? 'warn' : 'brand'}>{pickL(APP_STATUS_L, a.status, lang)}</Badge>
                  </Link>
                </li>
              )
            })}
          </ul>
        ) : (
          <Muted>{t('Өргөдөл алга. АБСД, дадлага, бичил төслүүдийг үзээрэй.', 'No applications yet. Browse work-based learning and micro-projects.')}</Muted>
        )}
      </Panel>

      <Panel title="Community" icon={<MessagesSquare />} to="/app/community">
        {latest.length ? (
          <ul className="grid gap-3 px-5 pb-5">
            {latest.map((x) => (
              <li key={x.id}>
                <Link to={`/app/community/${x.id}`} className="block text-[13.5px] font-medium leading-5 text-ink hover:text-brand">{x.title}</Link>
                <p className="text-[12px] text-muted">@{pmap.get(x.author_id)?.nickname} · {relative(x.created_at, lang)}</p>
              </li>
            ))}
          </ul>
        ) : (
          <Muted>{t('Одоогоор нийтлэл алга.', 'No posts yet.')}</Muted>
        )}
      </Panel>
    </div>
  )
}

/* ------------------------------- teacher ------------------------------- */
function TeacherHome() {
  const { t, lang } = useLang()
  const me = useMe()
  const items = useTable('portfolio_items')
  const thesis = useTable('thesis_requests')
  const seminars = useTable('seminars')
  const anns = useTable('announcements')
  const reports = useTable('internship_reports')
  const verify = items.filter((i) => i.verify_requested && !i.verified_at).length
  const pendingThesis = thesis.filter((r) => r.status === 'pending').length
  const toReview = reports.filter((r) => r.status === 'submitted').length
  const mine = anns.filter((a) => a.author_id === me.id).sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, 4)
  const nextSem = seminars.filter((s) => new Date(s.starts_at).getTime() > Date.now()).sort((a, b) => a.starts_at.localeCompare(b.starts_at)).slice(0, 3)
  return (
    <div className="mt-2 grid gap-5">
      <h2 className="text-[13px] font-bold text-muted">{t('Багшийн самбар', 'Teaching')}</h2>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Count n={verify} label={t('Баталгаажуулах портфолио', 'Portfolios to verify')} to="/app/verify" tone={verify ? 'warn' : 'brand'} />
        <Count n={pendingThesis} label={t('Дипломын хүсэлт', 'Thesis requests')} to="/app/thesis" tone={pendingThesis ? 'warn' : 'brand'} />
        <Count n={toReview} label={t('Дадлагын тайлан', 'Internship reports')} to="/app/thesis?tab=internship" />
        <Count n={nextSem.length} label={t('Удахгүй болох семинар', 'Upcoming seminars')} to="/app/seminars" />
      </div>
      <div className="grid gap-5 lg:grid-cols-2">
        <Panel title={t('Миний мэдээ', 'My notices')} icon={<Megaphone />} to="/app/news">
          {mine.length ? (
            <ul className="divide-y divide-line border-t border-line">
              {mine.map((a) => (
                <li key={a.id}>
                  <Link to={`/app/news/${a.id}`} className="flex items-center justify-between gap-3 px-5 py-3 hover:bg-canvas">
                    <span className="truncate text-[14px] font-medium text-ink">{a.title}</span>
                    <Badge tone={a.status === 'draft' ? 'neutral' : 'leaf'}>{a.status === 'draft' ? t('Ноорог', 'Draft') : t('Нийтэлсэн', 'Published')}</Badge>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <Muted>{t('Та мэдээ нийтлээгүй байна.', 'You have not posted any notices.')}</Muted>
          )}
        </Panel>
        <Panel title={t('Семинар', 'Seminars')} icon={<Presentation />} to="/app/seminars">
          {nextSem.length ? (
            <ul className="divide-y divide-line border-t border-line">
              {nextSem.map((s) => (
                <li key={s.id} className="px-5 py-3">
                  <p className="text-[14px] font-medium text-ink">{s.title}</p>
                  <p className="text-[12.5px] text-muted">{fmtDateTime(s.starts_at, lang)}</p>
                </li>
              ))}
            </ul>
          ) : (
            <Muted>{t('Төлөвлөсөн семинар алга.', 'No seminars scheduled.')}</Muted>
          )}
        </Panel>
      </div>
    </div>
  )
}

/* -------------------------------- admin -------------------------------- */
function AdminHome() {
  const { t } = useLang()
  const opps = useTable('opportunities')
  const reports = useTable('reports')
  const tickets = useTable('tickets')
  const feedback = useTable('course_feedback')
  const overdue = tickets.filter((x) => !['resolved', 'closed'].includes(x.status) && new Date(x.sla_due).getTime() < Date.now()).length
  return (
    <div className="mt-6 grid gap-3">
      <h2 className="text-[13px] font-bold text-muted">{t('Удирдлага', 'Administration')}</h2>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Count n={opps.filter((o) => o.status === 'pending').length} label={t('Батлах боломж', 'Opportunities to approve')} to="/app/admin?tab=approvals" tone="warn" />
        <Count n={reports.filter((r) => r.status === 'open').length + feedback.filter((f) => f.status === 'pending').length} label={t('Модерацийн дараалал', 'Moderation queue')} to="/app/admin?tab=moderation" tone="warn" />
        <Count n={tickets.filter((x) => x.status === 'new').length} label={t('Шинэ хүсэлт', 'New requests')} to="/app/tickets" />
        <Count n={overdue} label={t('Хугацаа хэтэрсэн хүсэлт', 'Requests past SLA')} to="/app/tickets" tone={overdue ? 'must' : 'leaf'} />
      </div>
      <div className="flex flex-wrap gap-2">
        <ButtonLink to="/app/admin" size="sm" variant="secondary">
          <ShieldCheck aria-hidden /> {t('Админ самбар', 'Admin dashboard')}
        </ButtonLink>
        <ButtonLink to="/app/news?compose=1" size="sm" variant="secondary">
          <Megaphone aria-hidden /> {t('Мэдээ нийтлэх', 'Post a notice')}
        </ButtonLink>
      </div>
    </div>
  )
}

/* --------------------------------- org --------------------------------- */
function OrgHome() {
  const { t } = useLang()
  const me = useMe()
  const positions = useTable('positions')
  const projects = useTable('projects')
  const apps = useTable('applications')
  const talent = useTable('talent_requests')
  const orgId = me.profile.org_id
  const mineRefs = new Set([...positions.filter((p) => p.org_id === orgId).map((p) => p.id), ...projects.filter((p) => p.org_id === orgId).map((p) => p.id)])
  const incoming = apps.filter((a) => mineRefs.has(a.ref_id) && ['applied', 'under_review', 'interview'].includes(a.status)).length
  const active = projects.filter((p) => p.org_id === orgId && p.status === 'in_progress').length
  return (
    <div className="mt-2 grid gap-3">
      <h2 className="text-[13px] font-bold text-muted">{t('Байгууллага', 'Organisation')}</h2>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Count n={incoming} label={t('Хянах өргөдөл', 'Applications to review')} to="/app/review" tone={incoming ? 'warn' : 'brand'} />
        <Count n={active} label={t('Хэрэгжиж буй төсөл', 'Active projects')} to="/app/projects?mine=1" />
        <Count n={positions.filter((p) => p.org_id === orgId && p.status === 'open').length} label={t('Нээлттэй байр', 'Open positions')} to="/app/review?tab=positions" />
        <Count n={talent.filter((x) => x.org_id === orgId).length} label={t('Talent хүсэлт', 'Talent requests')} to="/app/career?tab=talent" />
      </div>
      <div className="flex flex-wrap gap-2">
        <ButtonLink to="/app/projects?new=1" size="sm">
          <FolderKanban aria-hidden /> {t('Бичил төсөл нийтлэх', 'Post a micro-project')}
        </ButtonLink>
        <ButtonLink to="/app/review" size="sm" variant="secondary">
          <ClipboardCheck aria-hidden /> {t('Өргөдөл хянах', 'Review applications')}
        </ButtonLink>
      </div>
    </div>
  )
}

/* ------------------------------ counselor ------------------------------ */
function CounselorHome() {
  const { t, lang } = useLang()
  const qs = useTable('wellbeing_questions')
  const appts = useTable('counseling_appointments')
  const open = qs.filter((q) => q.status === 'open').length
  const next = appts.filter((a) => a.status === 'booked' && new Date(a.slot).getTime() > Date.now()).sort((a, b) => a.slot.localeCompare(b.slot))
  return (
    <div className="mt-2 grid gap-5 md:grid-cols-2">
      <Count n={open} label={t('Хариулаагүй нууц асуулт', 'Unanswered anonymous questions')} to="/app/wellbeing" tone={open ? 'warn' : 'leaf'} />
      <Panel title={t('Удахгүй болох уулзалт', 'Upcoming appointments')} icon={<HeartHandshake />} to="/app/wellbeing">
        {next.length ? (
          <ul className="divide-y divide-line border-t border-line">
            {next.slice(0, 4).map((a) => (
              <li key={a.id} className="flex justify-between px-5 py-3 text-[14px]">
                <span className="font-medium text-ink">{fmtDateTime(a.slot, lang)}</span>
                <Badge>{a.mode === 'online' ? t('Онлайн', 'Online') : t('Танхим', 'In person')}</Badge>
              </li>
            ))}
          </ul>
        ) : (
          <Muted>{t('Захиалга алга.', 'No bookings.')}</Muted>
        )}
      </Panel>
    </div>
  )
}

/* ------------------------------- alumni -------------------------------- */
function AlumniHome() {
  const { t, lang } = useLang()
  const me = useMe()
  const mentors = useTable('mentors')
  const bookings = useTable('mentor_bookings')
  const mine = mentors.find((m) => m.user_id === me.id)
  const next = mine ? bookings.filter((b) => b.mentor_id === mine.id && b.status === 'booked' && new Date(b.slot).getTime() > Date.now()).sort((a, b) => a.slot.localeCompare(b.slot)) : []
  return (
    <div className="grid gap-5 md:grid-cols-2">
      <Panel title={t('Кофе чат', 'Coffee chats')} icon={<Coffee />} to="/app/mentoring">
        {!mine ? (
          <Muted>{t('Та ментор профайлгүй байна. Админд хандаж ментор болох боломжтой.', 'You do not have a mentor profile yet. Ask the admin to become a mentor.')}</Muted>
        ) : next.length ? (
          <ul className="divide-y divide-line border-t border-line">
            {next.slice(0, 4).map((b) => (
              <li key={b.id} className="px-5 py-3">
                <p className="text-[14px] font-medium text-ink">{b.topic}</p>
                <p className="text-[12.5px] text-muted">{fmtDateTime(b.slot, lang)}</p>
              </li>
            ))}
          </ul>
        ) : (
          <Muted>{t('Захиалга алга. Сул цагаа нэмээрэй.', 'No bookings. Add some free slots.')}</Muted>
        )}
      </Panel>
      <Panel title="Community" icon={<Inbox />} to="/app/community">
        <Muted>{t('Оюутнуудын асуултад хариулж, туршлагаа хуваалцаарай.', 'Answer student questions and share your experience.')}</Muted>
      </Panel>
    </div>
  )
}
