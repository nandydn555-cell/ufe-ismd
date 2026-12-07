import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router'
import { Building, Check, Quote, Send, TrendingUp, UserCheck, X } from 'lucide-react'
import { programLabel, SKILLS, useLang } from '@/lib/i18n'
import { relative } from '@/lib/time'
import { useAuth } from '@/data/auth'
import { useTable } from '@/data/store'
import { createTalentRequest, recommendStudents, respondTalent } from '@/data/actions/support'
import { updateMyProfile } from '@/data/actions/profile'
import { useActor, useProfileMap } from '@/hooks/data'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Checkbox, ChipSelect, Switch, Textarea } from '@/components/ui/form'
import { Badge, Empty, PageHeader, Tabs } from '@/components/ui/misc'
import { useToast } from '@/components/ui/toast'

/* Career (FR-77…FR-80): alumni paths, industry map, and a consent-based
   talent bridge between employers and students. */

type Tab = 'paths' | 'talent'

export default function Career() {
  const { t } = useLang()
  const [params, setParams] = useSearchParams()
  const tab = (params.get('tab') as Tab) || 'paths'
  return (
    <div>
      <PageHeader title={t('Карьер', 'Career')} description={t('Төгсөгчид хаана, юу хийж байгааг харж, ажил олгогчидтэй зөвхөн өөрийн зөвшөөрлөөр холбогдоорой.', 'See where alumni work and what they do, and connect with employers — only with your consent.')} />
      <Tabs className="mb-5" value={tab} onChange={(v) => setParams(v === 'paths' ? {} : { tab: v }, { replace: true })} tabs={[{ value: 'paths', label: t('Төгсөгчдийн зам', 'Alumni paths') }, { value: 'talent', label: t('Talent холболт', 'Talent bridge') }]} />
      {tab === 'paths' ? <Paths /> : <Talent />}
    </div>
  )
}

function Paths() {
  const { t } = useLang()
  const stories = useTable('alumni_stories').filter((s) => s.consent)
  const [industry, setIndustry] = useState('')
  const byIndustry = useMemo(() => {
    const m = new Map<string, number>()
    for (const s of stories) m.set(s.industry, (m.get(s.industry) || 0) + 1)
    return [...m.entries()].sort((a, b) => b[1] - a[1])
  }, [stories])
  const max = Math.max(1, ...byIndustry.map(([, n]) => n))
  const list = stories.filter((s) => !industry || s.industry === industry).sort((a, b) => b.grad_year - a.grad_year)
  if (!stories.length) return <Empty icon={<TrendingUp />} title={t('Төгсөгчийн түүх алга', 'No alumni stories yet')} />
  return (
    <div className="grid gap-6 lg:grid-cols-[300px_1fr]">
      <Card className="h-fit p-5">
        <h2 className="text-[14px] font-semibold text-ink">{t('Салбараар', 'By industry')}</h2>
        <p className="text-[12px] text-muted">{t(`${stories.length} төгсөгчийн зөвшөөрөлтэй мэдээлэл`, `${stories.length} alumni who agreed to share`)}</p>
        <ul className="mt-3 grid gap-2">
          {byIndustry.map(([ind, n]) => (
            <li key={ind}>
              <button type="button" aria-pressed={industry === ind} onClick={() => setIndustry(industry === ind ? '' : ind)} className="w-full text-left">
                <span className="flex justify-between text-[13px]"><span className={industry === ind ? 'font-semibold text-brand' : 'text-ink-2'}>{ind}</span><span className="tabular-nums text-muted">{n}</span></span>
                <span className="mt-1 block h-1.5 rounded-full bg-canvas"><span className="block h-full rounded-full bg-brand" style={{ width: `${(n / max) * 100}%` }} /></span>
              </button>
            </li>
          ))}
        </ul>
      </Card>
      <ul className="grid content-start gap-4 md:grid-cols-2">
        {list.map((s) => (
          <li key={s.id}>
            <Card className="flex h-full flex-col p-5">
              <Quote className="size-5 text-sky-2" aria-hidden />
              <p className="mt-2 flex-1 text-[14px] leading-6 text-ink-2">{s.story}</p>
              <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-line pt-3">
                <div className="min-w-0 flex-1">
                  <p className="text-[14px] font-semibold text-ink">{s.name} <span className="font-normal text-muted">· {s.grad_year}</span></p>
                  <p className="text-[12.5px] text-muted">{s.role} · {s.company}</p>
                </div>
                {s.is_demo ? <Badge tone="demo">{t('Жишээ', 'Sample')}</Badge> : null}
              </div>
            </Card>
          </li>
        ))}
      </ul>
    </div>
  )
}

function Talent() {
  const { t, lang } = useLang()
  const { has } = useAuth()
  const actor = useActor()!
  const { run } = useToast()
  const reqs = useTable('talent_requests')
  const orgs = useTable('organizations')
  const roles = useTable('user_roles')
  const pmap = useProfileMap()
  const [skills, setSkills] = useState<string[]>([])
  const [msg, setMsg] = useState('')
  const [pick, setPick] = useState<Record<string, string[]>>({})
  const isOrg = has('org')
  const isAdmin = has('admin', 'head')
  const isStudent = has('student')
  const orgName = (id: string) => orgs.find((o) => o.id === id)?.name || '—'
  const studentIds = new Set(roles.filter((r) => r.role === 'student').map((r) => r.user_id))
  const pool = [...pmap.values()].filter((p) => studentIds.has(p.id) && p.talent_visible && p.status === 'active')

  const mineAsStudent = reqs.filter((r) => r.recommended.some((x) => x.user_id === actor.id))
  const mineAsOrg = reqs.filter((r) => r.org_id === actor.profile?.org_id)

  return (
    <div className="grid gap-6">
      {isStudent ? (
        <Card className="p-5">
          <Switch
            checked={!!actor.profile?.talent_visible}
            onChange={(v) => void run(() => updateMyProfile(actor, { talent_visible: v }), v ? t('Тэнхим таныг санал болгох боломжтой боллоо', 'The department may now recommend you') : t('Talent жагсаалтаас гарлаа', 'Removed from the talent pool'))}
            label={t('Тэнхим намайг ажил олгогчид санал болгож болно', 'The department may recommend me to employers')}
            description={t('Санал болгосон ч таны профайл зөвхөн та "Тийм" гэж хариулсны дараа ажил олгогчид харагдана.', 'Even when recommended, employers see your profile only after you answer “Yes”.')}
          />
        </Card>
      ) : null}

      {isStudent && mineAsStudent.length ? (
        <section>
          <h2 className="mb-3 text-[15px] font-semibold text-ink">{t('Танд ирсэн хүсэлтүүд', 'Requests for you')}</h2>
          <ul className="grid gap-3">
            {mineAsStudent.map((r) => {
              const me = r.recommended.find((x) => x.user_id === actor.id)!
              return (
                <li key={r.id}>
                  <Card className="p-5">
                    <p className="flex items-center gap-2 text-[15px] font-semibold text-ink"><Building className="size-4 text-brand" aria-hidden /> {orgName(r.org_id)}</p>
                    <p className="mt-1 text-[14px] text-ink-2">{r.message}</p>
                    <div className="mt-2 flex flex-wrap gap-1">{r.skills.map((s) => <Badge key={s} tone="brand">{s}</Badge>)}</div>
                    <div className="mt-4 flex flex-wrap items-center gap-2">
                      {me.consent === 'pending' ? (
                        <>
                          <Button size="sm" variant="leaf" onClick={() => void run(() => respondTalent(actor, r.id, true), t('Профайлаа хуваалцлаа', 'Profile shared'))}><Check aria-hidden /> {t('Тийм, хуваалцъя', 'Yes, share my profile')}</Button>
                          <Button size="sm" variant="secondary" onClick={() => void run(() => respondTalent(actor, r.id, false))}><X aria-hidden /> {t('Үгүй', 'No thanks')}</Button>
                        </>
                      ) : (
                        <Badge tone={me.consent === 'yes' ? 'leaf' : 'neutral'}>{me.consent === 'yes' ? t('Хуваалцсан', 'Shared') : t('Татгалзсан', 'Declined')}</Badge>
                      )}
                    </div>
                  </Card>
                </li>
              )
            })}
          </ul>
        </section>
      ) : null}

      {isOrg ? (
        <Card className="p-5">
          <h2 className="text-[15px] font-semibold text-ink">{t('Тэнхимээс оюутан санал болгуулах', 'Ask the department for candidates')}</h2>
          <p className="mt-1 text-[13px] text-muted">{t('Тэнхим тохирох оюутнуудыг сонгож, тэдний зөвшөөрлөөр профайлыг танд илгээнэ.', 'The department picks matching students and shares profiles with their consent.')}</p>
          <div className="mt-4 grid gap-3">
            <ChipSelect label={t('Ур чадвар', 'Skills')} legend={t('Хэрэгтэй ур чадвар', 'Skills needed')} options={SKILLS} value={skills} onChange={setSkills} max={6} />
            <Textarea rows={3} value={msg} onChange={(e) => setMsg(e.target.value)} placeholder={t('Ажлын байр, хугацаа, нөхцөл…', 'Role, timing, conditions…')} aria-label={t('Мессеж', 'Message')} />
            <Button className="justify-self-start" disabled={!skills.length || msg.trim().length < 10} onClick={() => void run(async () => { await createTalentRequest(actor, skills, msg.trim()); setSkills([]); setMsg('') }, t('Хүсэлт илгээгдлээ', 'Request sent'))}><Send aria-hidden /> {t('Илгээх', 'Send request')}</Button>
          </div>
        </Card>
      ) : null}

      {isOrg && mineAsOrg.length ? (
        <section>
          <h2 className="mb-3 text-[15px] font-semibold text-ink">{t('Манай хүсэлтүүд', 'Our requests')}</h2>
          <ul className="grid gap-3">
            {mineAsOrg.map((r) => {
              const shared = r.recommended.filter((x) => x.consent === 'yes').map((x) => pmap.get(x.user_id)).filter(Boolean)
              return (
                <li key={r.id}>
                  <Card className="p-5">
                    <div className="flex flex-wrap gap-1">{r.skills.map((s) => <Badge key={s} tone="brand">{s}</Badge>)}<span className="ml-auto text-[12px] text-muted">{relative(r.created_at, lang)}</span></div>
                    <p className="mt-2 text-[14px] text-ink-2">{r.message}</p>
                    <p className="mt-3 text-[13px] font-semibold text-ink-2">{t('Зөвшөөрөл өгсөн оюутнууд', 'Students who agreed')} · {shared.length}</p>
                    <ul className="mt-2 grid gap-2">
                      {shared.map((p) => (
                        <li key={p!.id} className="rounded-item bg-canvas p-3 text-[13.5px]">
                          <b>{p!.full_name}</b> <span className="text-muted">@{p!.nickname} · {programLabel(p!.program, lang)}, {p!.year}-р курс · {p!.email}</span>
                          <div className="mt-1 flex flex-wrap gap-1">{p!.skills.map((s) => <Badge key={s}>{s}</Badge>)}</div>
                          {p!.portfolio_public ? <a href={`/u/${p!.public_id}`} target="_blank" rel="noreferrer" className="mt-1 inline-block font-semibold text-brand">{t('Портфолио', 'Portfolio')}</a> : null}
                        </li>
                      ))}
                      {!shared.length ? <li className="text-[13px] text-muted">{r.recommended.length ? t('Оюутнуудын хариу хүлээгдэж байна.', 'Waiting for students to respond.') : t('Тэнхим санал болгоогүй байна.', 'The department has not recommended anyone yet.')}</li> : null}
                    </ul>
                  </Card>
                </li>
              )
            })}
          </ul>
        </section>
      ) : null}

      {isAdmin ? (
        <section>
          <h2 className="mb-3 text-[15px] font-semibold text-ink">{t('Ажил олгогчдын хүсэлт (тэнхим)', 'Employer requests (department)')}</h2>
          {!reqs.length ? <Empty icon={<UserCheck />} title={t('Хүсэлт алга', 'No requests')} /> : null}
          <ul className="grid gap-3">
            {reqs.map((r) => {
              const already = new Set(r.recommended.map((x) => x.user_id))
              const matches = pool
                .filter((p) => !already.has(p.id))
                .map((p) => ({ p, hit: r.skills.filter((s) => p.skills.map((x) => x.toLowerCase()).includes(s.toLowerCase())).length }))
                .filter((x) => x.hit > 0)
                .sort((a, b) => b.hit - a.hit)
                .slice(0, 8)
              const sel = pick[r.id] || []
              return (
                <li key={r.id}>
                  <Card className="p-5">
                    <p className="text-[15px] font-semibold text-ink">{orgName(r.org_id)}</p>
                    <p className="mt-1 text-[13.5px] text-ink-2">{r.message}</p>
                    <div className="mt-2 flex flex-wrap gap-1">{r.skills.map((s) => <Badge key={s} tone="brand">{s}</Badge>)}</div>
                    {r.recommended.length ? (
                      <p className="mt-3 text-[12.5px] text-muted">
                        {t('Санал болгосон', 'Recommended')}: {r.recommended.map((x) => `@${pmap.get(x.user_id)?.nickname} (${x.consent === 'yes' ? '✓' : x.consent === 'no' ? '✗' : '…'})`).join(', ')}
                      </p>
                    ) : null}
                    <div className="mt-3 grid gap-1.5">
                      <p className="text-[12.5px] font-semibold text-ink-2">{t('Тохирох оюутнууд (talent-д нээлттэй)', 'Matching students (opted in)')}</p>
                      {matches.map(({ p, hit }) => (
                        <Checkbox key={p.id} checked={sel.includes(p.id)} onChange={(v) => setPick({ ...pick, [r.id]: v ? [...sel, p.id] : sel.filter((x) => x !== p.id) })} label={`@${p.nickname} · ${p.year}-р курс · ${hit}/${r.skills.length} ${t('ур чадвар', 'skills')}`} />
                      ))}
                      {!matches.length ? <p className="text-[13px] text-muted">{t('Тохирох оюутан алга.', 'No matching students.')}</p> : null}
                      <Button size="sm" className="mt-1 justify-self-start" disabled={!sel.length} onClick={() => void run(async () => { await recommendStudents(actor, r.id, sel); setPick({ ...pick, [r.id]: [] }) }, t('Оюутнуудад зөвшөөрөл хүссэн мэдэгдэл очлоо', 'Students asked for consent'))}>{t('Санал болгох', 'Recommend')}</Button>
                    </div>
                  </Card>
                </li>
              )
            })}
          </ul>
        </section>
      ) : null}

      {!isStudent && !isOrg && !isAdmin ? <p className="text-[13.5px] text-muted">{t('Talent холболтыг оюутан, байгууллага, админ ашиглана.', 'The talent bridge is for students, organisations and admins.')}</p> : null}
    </div>
  )
}
