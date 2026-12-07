import { useMemo } from 'react'
import { Link } from 'react-router'
import { ArrowRight, CalendarDays, MessagesSquare, Sprout } from 'lucide-react'
import { IsmdStudentCrowdHero, type HubSignal } from '@/components/ui/ismd-student-crowd-hero'
import { SiteFooter } from '@/components/layout/Footer'
import { ButtonLink } from '@/components/ui/button'
import { Badge } from '@/components/ui/misc'
import { useAuth } from '@/data/auth'
import { useTable } from '@/data/store'
import { useCrowd, useProfileMap } from '@/hooks/data'
import { ANN_CAT_L, COMM_L, OPP_L, pickL, PRIORITY_L, useLang } from '@/lib/i18n'
import { fmtDate, fmtDayLabel, fmtTime, relative } from '@/lib/time'
import { cn } from '@/lib/utils'
import { CharacterBust } from '@/components/character/CharacterRenderer'
import { isTargeted } from '@/data/actions/news'

export default function Landing() {
  const { t, lang } = useLang()
  const { userId } = useAuth()
  const crowd = useCrowd()
  const anns = useTable('announcements')
  const opps = useTable('opportunities')
  const seminars = useTable('seminars')
  const posts = useTable('posts')
  const plants = useTable('plants')
  const clubs = useTable('clubs')
  const comments = useTable('comments')
  const reactions = useTable('reactions')
  const profiles = useProfileMap()

  const now = Date.now()
  const publicAnns = useMemo(() => anns.filter((a) => a.status === 'published' && isTargeted(a, null)), [anns])
  const approvedOpps = useMemo(() => opps.filter((o) => o.status === 'approved'), [opps])

  /* what the hub "sends" across the crowd — real titles from the hub's own content */
  const signals = useMemo<HubSignal[]>(() => {
    const out: HubSignal[] = []
    for (const o of approvedOpps.filter((o) => !o.deadline || new Date(o.deadline).getTime() > now).slice(0, 6))
      out.push({ kind: 'opportunity', label: pickL(OPP_L, o.type, lang), line: o.title, tags: [...o.skills, ...o.interests] })
    for (const a of publicAnns.slice(0, 4)) out.push({ kind: 'news', label: pickL(ANN_CAT_L, a.category, lang), line: a.title, tags: [] })
    for (const s of seminars.filter((s) => new Date(s.starts_at).getTime() > now).slice(0, 3)) out.push({ kind: 'seminar', label: t('Семинар', 'Seminar'), line: s.title, tags: [] })
    for (const p of posts.filter((p) => !p.hidden && p.category === 'team' && p.team_open).slice(0, 3)) out.push({ kind: 'community', label: t('Баг хайж байна', 'Team finder'), line: p.title, tags: p.team_skills })
    // interleave kinds so the sequence feels varied
    return out.sort((a, b) => (a.line.length % 3) - (b.line.length % 3))
  }, [approvedOpps, publicAnns, seminars, posts, now, lang, t])

  const memberCount = crowd.length
  const weekAgo = now - 7 * 86400000
  const newThisWeek = crowd.filter((m) => !m.is_demo && new Date(m.joined_at).getTime() > weekAgo).length

  /* "This week": the next dated things across the hub */
  const upcoming = useMemo(() => {
    const items: { id: string; when: string; title: string; tag: string; to: string; tone: 'must' | 'warn' | 'brand' | 'leaf' }[] = []
    for (const a of publicAnns) if (a.deadline && new Date(a.deadline).getTime() > now) items.push({ id: a.id, when: a.deadline, title: a.title, tag: pickL(PRIORITY_L, a.priority, lang), to: `/news/${a.id}`, tone: a.priority === 'mandatory' ? 'must' : a.priority === 'important' ? 'warn' : 'brand' })
    for (const o of approvedOpps) if (o.deadline && new Date(o.deadline).getTime() > now) items.push({ id: o.id, when: o.deadline, title: o.title, tag: pickL(OPP_L, o.type, lang), to: '/opportunities', tone: 'brand' })
    for (const s of seminars) if (new Date(s.starts_at).getTime() > now) items.push({ id: s.id, when: s.starts_at, title: s.title, tag: t('Семинар', 'Seminar'), to: '/app/seminars', tone: 'leaf' })
    return items.sort((a, b) => a.when.localeCompare(b.when)).slice(0, 6)
  }, [publicAnns, approvedOpps, seminars, now, lang, t])

  const hot = useMemo(() => {
    const score = (id: string) => reactions.filter((r) => r.target_id === id).length * 2 + comments.filter((c) => c.post_id === id).length
    return posts.filter((p) => !p.hidden).sort((a, b) => score(b.id) - score(a.id) || b.created_at.localeCompare(a.created_at)).slice(0, 5)
  }, [posts, reactions, comments])

  const owned = plants.filter((p) => p.status === 'owned').length
  const available = plants.filter((p) => p.status === 'available').length

  return (
    <div className="bg-canvas">
      <IsmdStudentCrowdHero people={crowd} signals={signals} memberCount={memberCount} newThisWeek={newThisWeek} signedIn={!!userId} />

      {/* This week + community, side by side */}
      <section className="mx-auto grid max-w-[1240px] gap-10 px-5 py-16 md:py-24 lg:grid-cols-[1.1fr_1fr]">
        <div>
          <h2 className="font-display text-[32px] leading-tight tracking-[-0.015em] text-ink md:text-[40px]">{t('Энэ долоо хоногт', 'This week')}</h2>
          <p className="mt-2 max-w-md text-[15px] leading-6 text-muted">{t('Хугацаа нь ойртож буй мэдээ, боломж, семинарууд — Deadline Radar-аас.', 'Upcoming deadlines, opportunities and seminars — straight from Deadline Radar.')}</p>
          <ol className="mt-8 border-l-2 border-sky-2">
            {upcoming.length === 0 ? <li className="pl-6 text-sm text-muted">{t('Ойрын хугацаанд товлосон зүйл алга.', 'Nothing scheduled soon.')}</li> : null}
            {upcoming.map((u) => (
              <li key={u.id} className="relative pb-6 pl-6 last:pb-0">
                <span className={cn('absolute -left-[7px] top-1.5 size-3 rounded-full ring-4 ring-canvas', u.tone === 'must' ? 'bg-must' : u.tone === 'warn' ? 'bg-[#e0a030]' : u.tone === 'leaf' ? 'bg-leaf' : 'bg-brand')} aria-hidden />
                <p className="text-[12.5px] font-semibold text-muted">
                  {fmtDayLabel(u.when, lang)} · {fmtTime(u.when)} · <span className="text-ink-2">{relative(u.when, lang)}</span>
                </p>
                <Link to={u.to} className="mt-0.5 block text-[16px] font-semibold leading-6 text-ink hover:text-brand">
                  {u.title}
                </Link>
                <Badge tone={u.tone} className="mt-1.5">{u.tag}</Badge>
              </li>
            ))}
          </ol>
          <ButtonLink to={userId ? '/app/radar' : '/join'} variant="secondary" className="mt-8">
            <CalendarDays aria-hidden /> {t('Миний Deadline Radar', 'My Deadline Radar')}
          </ButtonLink>
        </div>

        <div>
          <h2 className="font-display text-[32px] leading-tight tracking-[-0.015em] text-ink md:text-[40px]">{t('Community-д яг одоо', 'In the community now')}</h2>
          <p className="mt-2 max-w-md text-[15px] leading-6 text-muted">{t('Асуулт, кодын тусламж, баг хайх, төслийн үзэсгэлэн — оюутнууд өөрсдөө.', 'Questions, code help, team finder and showcases — by students.')}</p>
          <ul className="mt-8 divide-y divide-line overflow-hidden rounded-panel border border-line bg-white">
            {hot.map((p) => {
              const a = profiles.get(p.author_id)
              return (
                <li key={p.id}>
                  <Link to={`/community/${p.id}`} className="flex items-start gap-3 px-4 py-4 hover:bg-canvas">
                    <CharacterBust config={a?.character} className="size-9" />
                    <span className="min-w-0">
                      <span className="block text-[12.5px] text-muted">
                        @{a?.nickname || '—'} · {pickL(COMM_L, p.category, lang)}
                      </span>
                      <span className="mt-0.5 block font-semibold leading-6 text-ink">{p.title}</span>
                    </span>
                  </Link>
                </li>
              )
            })}
          </ul>
          <ButtonLink to="/community" variant="secondary" className="mt-6">
            <MessagesSquare aria-hidden /> {t('Бүх хэлэлцүүлэг', 'All discussions')}
          </ButtonLink>
        </div>
      </section>

      {/* What's inside — plain list, not a card wall */}
      <section className="border-y border-line bg-white">
        <div className="mx-auto grid max-w-[1240px] gap-10 px-5 py-16 md:grid-cols-[320px_1fr] md:py-20">
          <div>
            <h2 className="font-display text-[30px] leading-tight tracking-[-0.015em] text-ink md:text-[36px]">{t('Нэг дор бүгд', 'Everything in one place')}</h2>
            <p className="mt-3 text-[15px] leading-6 text-muted">{t('Тэнхимийн мэдээллээс эхлээд дадлага, ментор, сэтгэл зүйн дэмжлэг хүртэл.', 'From department news to internships, mentors and wellbeing support.')}</p>
          </div>
          <dl className="grid gap-x-10 gap-y-7 sm:grid-cols-2">
            {[
              [t('Мэдээ ба Deadline Radar', 'News & Deadline Radar'), t('Танд хамаатай зарлал, “Ойлголоо” баталгаа, сануулга, календарь.', 'Targeted notices, acknowledgements, reminders and a calendar.'), '/news'],
              [t('Боломжийн төв', 'Opportunity Hub'), t('Тэтгэлэг, солилцоо, хакатон — таны профайлд хэр тохирохыг тайлбартай нь.', 'Scholarships, exchanges, hackathons — with an explained match score.'), '/opportunities'],
              [t('АБСД ба бичил төсөл', 'Work-based learning & micro-projects'), t('Өргөдлөөс гэрчилгээ, портфолио хүртэлх бүх шат.', 'Every step from application to certificate and portfolio.'), userId ? '/app/absd' : '/join'],
              ['Community', t('Асуулт, код, баг хайх, White Hats клуб.', 'Questions, code, team finder and the White Hats club.'), '/community'],
              [t('Ментор ба карьер', 'Mentors & career'), t('Төгсөгчидтэй 15 минутын кофе чат, карьерын замнал.', '15-minute coffee chats with alumni, career paths.'), userId ? '/app/mentoring' : '/join'],
              [t('Санал хүсэлт ба дэмжлэг', 'Support & feedback'), t('Нэргүй асуулт, зөвлөгөө, “Та хэлсэн — Бид хийсэн”.', 'Anonymous questions, counselling, “You said — we did”.'), userId ? '/app/tickets' : '/join'],
            ].map(([title, body, to]) => (
              <div key={title}>
                <dt>
                  <Link to={to} className="group inline-flex items-center gap-1.5 text-[16px] font-semibold text-ink hover:text-brand">
                    {title} <ArrowRight className="size-4 opacity-0 transition-opacity group-hover:opacity-100" aria-hidden />
                  </Link>
                </dt>
                <dd className="mt-1 text-[14.5px] leading-6 text-muted">{body}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {/* Green Friend + clubs */}
      <section className="mx-auto grid max-w-[1240px] gap-6 px-5 py-16 md:grid-cols-2 md:py-20">
        <div className="relative overflow-hidden rounded-panel bg-[#e6f4ec] p-8 md:p-10">
          <Sprout className="absolute -right-6 -top-6 size-40 text-leaf/10" aria-hidden />
          <p className="text-[13px] font-semibold text-leaf">{t('Ногоон найз', 'Green Friend')}</p>
          <h2 className="mt-2 font-display text-[30px] leading-tight text-ink">{t('Тэнхимийн ургамал бүр эзэнтэй.', 'Every plant in the department has a friend.')}</h2>
          <p className="mt-3 max-w-md text-[15px] leading-6 text-ink-2">
            {t(
              `Одоогоор ${owned} ургамал эзэнтэй, ${available} нь шинэ найзаа хүлээж байна. QR уншуулж check-in хийж, оноо цуглуул.`,
              `${owned} plants have owners and ${available} are waiting for a friend. Scan the QR to check in and earn points.`,
            )}
          </p>
          <ButtonLink to={userId ? '/app/green' : '/join'} variant="leaf" className="mt-6">
            {t('Ургамал үрчлэх', 'Adopt a plant')}
          </ButtonLink>
        </div>
        <div className="rounded-panel border border-line bg-white p-8 md:p-10">
          <p className="text-[13px] font-semibold text-brand">{t('Клубууд', 'Clubs')}</p>
          <ul className="mt-4 divide-y divide-line">
            {clubs.map((c) => (
              <li key={c.id}>
                <Link to={`/clubs/${c.slug}`} className="flex items-baseline justify-between gap-4 py-4 hover:text-brand">
                  <span>
                    <span className="block text-[17px] font-semibold text-ink">{c.name}</span>
                    <span className="mt-0.5 block text-[14px] text-muted">{c.tagline}</span>
                  </span>
                  <ArrowRight className="size-4 shrink-0 text-muted" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-[12.5px] text-muted">{t('Сүүлд шинэчилсэн', 'Updated')}: {fmtDate(new Date().toISOString(), lang)}</p>
        </div>
      </section>

      <SiteFooter />
    </div>
  )
}
