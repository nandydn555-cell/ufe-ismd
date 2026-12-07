import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router'
import { motion, useReducedMotion } from 'motion/react'
import { ArrowLeft, ArrowRight, Check, Dices, Sprout } from 'lucide-react'
import { useAuth } from '@/data/auth'
import { useTable } from '@/data/store'
import { useActor } from '@/hooks/data'
import { CAREER_GOALS, INTERESTS, OPP_L, pickL, programLabel, PROGRAMS, SKILLS, useLang } from '@/lib/i18n'
import { validateNickname } from '@/lib/moderation'
import { cn } from '@/lib/utils'
import { nicknameTaken, saveCharacter, setNickname, updateMyProfile } from '@/data/actions/profile'
import { adoptPlant, assignRandomPlant } from '@/data/actions/green'
import { Button } from '@/components/ui/button'
import { Checkbox, ChipSelect, Field, Input, Select, Switch } from '@/components/ui/form'
import { Badge, Loading } from '@/components/ui/misc'
import { useToast } from '@/components/ui/toast'
import { CharacterCreator } from '@/components/character/CharacterCreator'
import { CharacterPreview, CharacterRenderer } from '@/components/character/CharacterRenderer'
import { PlantArt } from '@/components/green/PlantArt'
import type { OppType } from '@/types/db'
import type { CharacterConfig } from '@/components/character/types'

/* Onboarding in six steps (FR-01…FR-05):
   1 account · 2 nickname · 3 character · 4 personalisation · 5 Green Friend · 6 join (public consent)
   then a welcome animation and the dashboard. Progress lives in ?step= so a refresh resumes. */

const STEPS: [string, string][] = [
  ['Бүртгэл', 'Account'],
  ['Nickname', 'Nickname'],
  ['Дүр', 'Character'],
  ['Сонирхол', 'Interests'],
  ['Ногоон найз', 'Green Friend'],
  ['Нэгдэх', 'Join'],
]
const OPP_TYPES: OppType[] = ['scholarship', 'exchange', 'international', 'competition', 'hackathon', 'internship', 'training', 'career']

export default function Join() {
  const { t, lang } = useLang()
  const { ready, userId, profile, roles } = useAuth()
  const [params, setParams] = useSearchParams()
  const [welcome, setWelcome] = useState(false)
  const [finishing, setFinishing] = useState(false)

  const minStep = !userId ? 1 : !profile?.nickname ? 2 : 3
  const raw = Number(params.get('step') || minStep)
  const step = Math.max(minStep, Math.min(6, raw || minStep))
  const go = (n: number) => setParams({ step: String(n) }, { replace: false })

  if (!ready || (userId && !profile && !welcome)) return <Loading />
  if (userId && profile?.onboarded && !welcome && !finishing) return <Navigate to="/app" replace />
  if (userId && !roles.includes('student') && !welcome) return <Navigate to="/app" replace />

  if (welcome && profile) return <Welcome nickname={profile.nickname} config={profile.character} />

  return (
    <div className="mx-auto max-w-5xl">
      <ol className="mb-8 flex items-center gap-1.5 overflow-x-auto pb-1" aria-label={t('Бүртгэлийн алхамууд', 'Registration steps')}>
        {STEPS.map(([mn, en], i) => {
          const n = i + 1
          const done = n < step
          return (
            <li key={n} className="flex shrink-0 items-center gap-1.5" aria-current={n === step ? 'step' : undefined}>
              <span className={cn('grid size-7 place-items-center rounded-full text-[12px] font-bold', done ? 'bg-leaf text-white' : n === step ? 'bg-brand text-white' : 'bg-white text-muted ring-1 ring-line')}>
                {done ? <Check className="size-3.5" strokeWidth={3} aria-hidden /> : n}
              </span>
              <span className={cn('text-[13px] font-semibold', n === step ? 'text-ink' : 'text-muted')}>{lang === 'en' ? en : mn}</span>
              {n < STEPS.length ? <span className="mx-1 h-px w-5 bg-line-2" aria-hidden /> : null}
            </li>
          )
        })}
      </ol>
      {step === 1 ? <StepAccount onDone={() => go(2)} /> : null}
      {step === 2 ? <StepNickname onDone={() => go(3)} /> : null}
      {step === 3 && profile ? <StepCharacter onBack={() => go(2)} onDone={() => go(4)} /> : null}
      {step === 4 && profile ? <StepInterests onBack={() => go(3)} onDone={() => go(5)} /> : null}
      {step === 5 && profile ? <StepGreen onBack={() => go(4)} onDone={() => go(6)} /> : null}
      {step === 6 && profile ? <StepJoin onBack={() => go(5)} onStart={() => setFinishing(true)} onFail={() => setFinishing(false)} onDone={() => setWelcome(true)} /> : null}
    </div>
  )
}

function StepShell({ title, lead, children }: { title: string; lead?: string; children: ReactNode }) {
  return (
    <section className="animate-rise">
      <h1 className="font-display text-[32px] leading-tight tracking-[-0.015em] text-ink md:text-[38px]">{title}</h1>
      {lead ? <p className="mt-2 max-w-2xl text-[15px] leading-6 text-muted">{lead}</p> : null}
      <div className="mt-8">{children}</div>
    </section>
  )
}

/* ---------------- 1. account ---------------- */
function StepAccount({ onDone }: { onDone: () => void }) {
  const { t, lang } = useLang()
  const { signUp, mode } = useAuth()
  const [f, setF] = useState({ full_name: '', email: '', password: '', year: 1, program: PROGRAMS[0] as string, agree: false })
  const [err, setErr] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)
  const submit = async () => {
    const e: Record<string, string> = {}
    if (f.full_name.trim().length < 3) e.full_name = t('Овог нэрээ бүтэн бичнэ үү.', 'Enter your full name.')
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email)) e.email = t('Имэйл хаяг буруу байна.', 'Invalid email address.')
    if (f.password.length < 8 || !/[A-Za-zА-Яа-я]/.test(f.password) || !/\d/.test(f.password)) e.password = t('Хамгийн багадаа 8 тэмдэгт, үсэг ба тоо орсон байна.', 'At least 8 characters with letters and numbers.')
    if (!f.agree) e.agree = t('Нууцлалын бодлогыг зөвшөөрнө үү.', 'Please accept the privacy policy.')
    setErr(e)
    if (Object.keys(e).length) return
    setBusy(true)
    try {
      await signUp({ email: f.email, password: f.password, full_name: f.full_name, year: f.year, program: f.program })
      onDone()
    } catch (x) {
      setErr({ email: x instanceof Error ? x.message : String(x) })
    } finally {
      setBusy(false)
    }
  }
  return (
    <StepShell title={t('ISMD-д нэгдэх', 'Join ISMD Hub')} lead={t('Эхлээд бүртгэлээ үүсгэе. Эрхийг (багш, админ г.м.) зөвхөн тэнхимийн админ олгоно — бүх шинэ хэрэглэгч оюутнаар бүртгэгдэнэ.', 'First, your account. Roles (teacher, admin…) are only granted by the department admin — everyone joins as a student.')}>
      <form
        className="grid max-w-2xl gap-4 md:grid-cols-2"
        onSubmit={(e) => {
          e.preventDefault()
          void submit()
        }}
        noValidate
      >
        <Field label={t('Овог нэр', 'Full name')} error={err.full_name} required className="md:col-span-2">
          {(id, d) => <Input id={id} aria-describedby={d} aria-invalid={!!err.full_name} autoComplete="name" value={f.full_name} onChange={(e) => setF({ ...f, full_name: e.target.value })} />}
        </Field>
        <Field label={t('Имэйл', 'Email')} hint={t('Сургуулийн имэйл (@ufe.edu.mn) зөвлөж байна.', 'Your university email (@ufe.edu.mn) is recommended.')} error={err.email} required>
          {(id, d) => <Input id={id} aria-describedby={d} aria-invalid={!!err.email} type="email" autoComplete="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} />}
        </Field>
        <Field label={t('Нууц үг', 'Password')} error={err.password} required>
          {(id, d) => <Input id={id} aria-describedby={d} aria-invalid={!!err.password} type="password" autoComplete="new-password" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} />}
        </Field>
        <Field label={t('Курс', 'Year')}>
          {(id) => (
            <Select id={id} value={f.year} onChange={(e) => setF({ ...f, year: Number(e.target.value) })}>
              {[1, 2, 3, 4].map((y) => (
                <option key={y} value={y}>{t(`${y}-р курс`, `Year ${y}`)}</option>
              ))}
            </Select>
          )}
        </Field>
        <Field label={t('Хөтөлбөр', 'Programme')}>
          {(id) => (
            <Select id={id} value={f.program} onChange={(e) => setF({ ...f, program: e.target.value })}>
              {PROGRAMS.map((p) => (
                <option key={p} value={p}>{programLabel(p, lang)}</option>
              ))}
            </Select>
          )}
        </Field>
        <div className="md:col-span-2">
          <Checkbox
            checked={f.agree}
            onChange={(v) => setF({ ...f, agree: v })}
            label={
              <>
                {t('Би ', 'I accept the ')}
                <Link to="/privacy" target="_blank" className="font-semibold text-brand underline">
                  {t('нууцлалын бодлого', 'privacy policy')}
                </Link>
                {t('-ыг уншиж зөвшөөрч байна.', '.')}
              </>
            }
          />
          {err.agree ? <p className="mt-1 text-[12.5px] font-medium text-must">{err.agree}</p> : null}
        </div>
        {mode === 'local' ? (
          <p className="text-[12.5px] text-muted md:col-span-2">
            <Badge tone="demo" className="mr-1.5">{t('Демо', 'Demo')}</Badge>
            {t('Демо горимд бүртгэл зөвхөн энэ хөтөчид хадгалагдана.', 'In demo mode your account is stored in this browser only.')}
          </p>
        ) : null}
        <div className="flex items-center gap-3 md:col-span-2">
          <Button type="submit" size="lg" loading={busy}>
            {t('Үргэлжлүүлэх', 'Continue')} <ArrowRight aria-hidden />
          </Button>
          <Link to="/login" className="text-sm font-semibold text-brand hover:underline">{t('Бүртгэлтэй юу? Нэвтрэх', 'Have an account? Sign in')}</Link>
        </div>
      </form>
    </StepShell>
  )
}

/* ---------------- 2. nickname ---------------- */
function StepNickname({ onDone }: { onDone: () => void }) {
  const { t, lang } = useLang()
  const actor = useActor()!
  const profiles = useTable('profiles')
  const [nick, setNick] = useState(actor.profile?.nickname || '')
  const [busy, setBusy] = useState(false)
  const [serverErr, setServerErr] = useState('')
  const check = useMemo(() => (nick ? validateNickname(nick, (n) => nicknameTaken(profiles, n, actor.id)) : null), [nick, profiles, actor.id])
  const msg = check && !check.ok ? (lang === 'en' ? check.en : check.mn) : ''
  return (
    <StepShell title={t('Nickname сонгох', 'Pick a nickname')} lead={t('Community болон оюутны цуглаан дээр таны дүрийн дээр харагдана. Кирилл, латин үсэг, тоо, “_” “.” ашиглаж болно.', 'Shown above your character in the crowd and community. Cyrillic or Latin letters, numbers, “_” and “.”.')}>
      <div className="grid items-center gap-10 md:grid-cols-[1fr_280px]">
        <form
          className="grid max-w-md gap-4"
          onSubmit={async (e) => {
            e.preventDefault()
            if (!check?.ok) return
            setBusy(true)
            setServerErr('')
            try {
              await setNickname(actor, nick)
              onDone()
            } catch (x) {
              setServerErr(x instanceof Error ? x.message : String(x))
            } finally {
              setBusy(false)
            }
          }}
        >
          <Field label="Nickname" error={msg || serverErr || undefined} hint={check?.ok ? t('Энэ nickname чөлөөтэй байна ✓', 'This nickname is available ✓') : t('3–20 тэмдэгт', '3–20 characters')}>
            {(id, d) => (
              <div className="relative">
                <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted">@</span>
                <Input id={id} aria-describedby={d} aria-invalid={!!msg} className="pl-7 text-[16px]" value={nick} onChange={(e) => setNick(e.target.value.replace(/\s/g, ''))} maxLength={20} autoFocus autoComplete="off" spellCheck={false} />
              </div>
            )}
          </Field>
          <Button type="submit" size="lg" disabled={!check?.ok} loading={busy} className="justify-self-start">
            {t('Үргэлжлүүлэх', 'Continue')} <ArrowRight aria-hidden />
          </Button>
        </form>
        <div className="mx-auto h-[300px] w-[200px]">
          <CharacterPreview config={actor.profile!.character} nickname={nick || '…'} />
        </div>
      </div>
    </StepShell>
  )
}

/* ---------------- 3. character ---------------- */
function StepCharacter({ onDone, onBack }: { onDone: () => void; onBack: () => void }) {
  const { t } = useLang()
  const actor = useActor()!
  return (
    <StepShell title={t('Өөрийн дүрээ бүтээх', 'Create your character')} lead={t('Таны дүр оюутны цуглаан, Community, самбар, профайл дээр ижилхэн харагдана. Дараа нь хүссэн үедээ өөрчилж болно.', 'Your character appears the same in the crowd, community, dashboard and profile. You can change it any time.')}>
      <CharacterCreator initial={actor.profile!.character} nickname={actor.profile!.nickname} onSave={(c) => saveCharacter(actor, c)} onContinue={onDone} />
      <Button variant="ghost" className="mt-4" onClick={onBack}>
        <ArrowLeft aria-hidden /> {t('Буцах', 'Back')}
      </Button>
    </StepShell>
  )
}

/* ---------------- 4. personalisation ---------------- */
function StepInterests({ onDone, onBack }: { onDone: () => void; onBack: () => void }) {
  const { t, lang } = useLang()
  const actor = useActor()!
  const p = actor.profile!
  const { run } = useToast()
  const [f, setF] = useState({ interests: p.interests, skills: p.skills, career_goals: p.career_goals, preferred_opps: p.preferred_opps, group_name: p.group_name })
  return (
    <StepShell title={t('Юу сонирхдог вэ?', 'What are you into?')} lead={t('Эдгээр нь Боломжийн төвийн тохирох хувь, санал болгох семинар, баг хайхад ашиглагдана.', 'Used for Opportunity Hub match scores, seminar suggestions and Team Finder.')}>
      <div className="grid max-w-3xl gap-7">
        <div>
          <h2 className="mb-2.5 text-sm font-semibold text-ink-2">{t('Сонирхол', 'Interests')}</h2>
          <ChipSelect options={INTERESTS} value={f.interests} onChange={(v) => setF({ ...f, interests: v })} label={t('Сонирхол', 'Interests')} />
        </div>
        <div>
          <h2 className="mb-2.5 text-sm font-semibold text-ink-2">{t('Ур чадвар', 'Skills')}</h2>
          <ChipSelect options={SKILLS} value={f.skills} onChange={(v) => setF({ ...f, skills: v })} label={t('Ур чадвар', 'Skills')} />
        </div>
        <div>
          <h2 className="mb-2.5 text-sm font-semibold text-ink-2">{t('Карьерын зорилго', 'Career goals')}</h2>
          <ChipSelect options={CAREER_GOALS} value={f.career_goals} onChange={(v) => setF({ ...f, career_goals: v })} label={t('Карьерын зорилго', 'Career goals')} max={3} />
        </div>
        <div>
          <h2 className="mb-2.5 text-sm font-semibold text-ink-2">{t('Ямар боломж сонирхож байна?', 'Which opportunities interest you?')}</h2>
          <ChipSelect options={OPP_TYPES} value={f.preferred_opps} onChange={(v) => setF({ ...f, preferred_opps: v })} render={(o) => pickL(OPP_L, o, lang)} label={t('Боломжийн төрөл', 'Opportunity types')} />
        </div>
        <Field label={t('Анги, бүлэг (заавал биш)', 'Class group (optional)')} className="max-w-xs">
          {(id) => <Input id={id} value={f.group_name} onChange={(e) => setF({ ...f, group_name: e.target.value })} placeholder="MIS-2A" />}
        </Field>
        <div className="flex gap-2">
          <Button variant="ghost" onClick={onBack}>
            <ArrowLeft aria-hidden /> {t('Буцах', 'Back')}
          </Button>
          <Button size="lg" onClick={() => void run(async () => { await updateMyProfile(actor, f); onDone() })}>
            {t('Үргэлжлүүлэх', 'Continue')} <ArrowRight aria-hidden />
          </Button>
        </div>
      </div>
    </StepShell>
  )
}

/* ---------------- 5. Green Friend ---------------- */
function StepGreen({ onDone, onBack }: { onDone: () => void; onBack: () => void }) {
  const { t } = useLang()
  const actor = useActor()!
  const plants = useTable('plants')
  const { run } = useToast()
  const mine = plants.find((p) => p.owner_id === actor.id && p.status === 'owned')
  const available = plants.filter((p) => p.status === 'available')
  const [pick, setPick] = useState<string | null>(null)
  return (
    <StepShell title={t('Ногоон найзтай болох', 'Meet your Green Friend')} lead={t('Тэнхимийн ургамлуудаас нэгийг нь үрчилж арчил. Ургамлын QR-ыг уншуулж check-in хийхэд оноо авна.', 'Adopt one of the department plants and look after it. Scan its QR to check in and earn points.')}>
      {mine ? (
        <div className="flex max-w-xl items-center gap-5 rounded-panel border border-[#c4e5d2] bg-leaf-bg p-5">
          <PlantArt variant={mine.variant} className="size-24" title={mine.name} />
          <div>
            <p className="text-sm font-semibold text-leaf">{t('Таны Ногоон найз', 'Your Green Friend')}</p>
            <p className="mt-0.5 text-xl font-semibold text-ink">{mine.name}</p>
            <p className="text-sm text-ink-2">{mine.species} · {mine.location}</p>
          </div>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4" role="radiogroup" aria-label={t('Ургамал сонгох', 'Choose a plant')}>
            {available.map((p) => (
              <button
                key={p.id}
                type="button"
                role="radio"
                aria-checked={pick === p.id}
                onClick={() => setPick(p.id)}
                className={cn('rounded-panel border bg-white p-3 text-left transition-[border,box-shadow]', pick === p.id ? 'border-leaf shadow-[0_0_0_3px_rgba(46,125,91,.18)]' : 'border-line hover:border-line-2')}
              >
                <PlantArt variant={p.variant} className="mx-auto size-24" title={p.name} />
                <p className="mt-2 font-semibold text-ink">{p.name}</p>
                <p className="text-[12.5px] text-muted">{p.species}</p>
                <p className="text-[12.5px] text-muted">{p.location}</p>
              </button>
            ))}
          </div>
          {!available.length ? <p className="text-sm text-muted">{t('Одоогоор чөлөөтэй ургамал алга — админ шинээр нэмэхэд мэдэгдэнэ.', 'No plants are free right now — you will be notified when the admin adds more.')}</p> : null}
        </>
      )}
      <div className="mt-8 flex flex-wrap gap-2">
        <Button variant="ghost" onClick={onBack}>
          <ArrowLeft aria-hidden /> {t('Буцах', 'Back')}
        </Button>
        {mine ? (
          <Button size="lg" onClick={onDone}>
            {t('Үргэлжлүүлэх', 'Continue')} <ArrowRight aria-hidden />
          </Button>
        ) : (
          <>
            <Button variant="leaf" size="lg" disabled={!pick} onClick={() => void run(async () => { await adoptPlant(actor, pick!); onDone() }, t('Ногоон найзтай боллоо 🌱', 'You adopted a plant 🌱'))}>
              <Sprout aria-hidden /> {t('Энэ ургамлыг үрчлэх', 'Adopt this plant')}
            </Button>
            <Button variant="secondary" size="lg" disabled={!available.length} onClick={() => void run(async () => { await assignRandomPlant(actor); onDone() }, t('Танд ургамал оноогдлоо 🌱', 'A plant was assigned to you 🌱'))}>
              <Dices aria-hidden /> {t('Санамсаргүй оноох', 'Assign me one')}
            </Button>
            <Button variant="ghost" size="lg" onClick={onDone}>
              {t('Дараа сонгоно', 'Later')}
            </Button>
          </>
        )}
      </div>
    </StepShell>
  )
}

/* ---------------- 6. join + consent ---------------- */
function StepJoin({ onDone, onBack, onStart, onFail }: { onDone: () => void; onBack: () => void; onStart: () => void; onFail: () => void }) {
  const { t } = useLang()
  const actor = useActor()!
  const p = actor.profile!
  const { run } = useToast()
  const [f, setF] = useState({ public_crowd: true, share: p.share, notify: p.notify })
  return (
    <StepShell title={t('Нийгэмлэгт нэгдэх', 'Join the community')} lead={t('Юуг олон нийтэд харуулахаа та өөрөө шийднэ. Хүссэн үедээ Тохиргоо хэсгээс өөрчилнө.', 'You decide what is public. Change it any time in Settings.')}>
      <div className="grid gap-8 md:grid-cols-[1fr_300px]">
        <div className="max-w-xl divide-y divide-line rounded-panel border border-line bg-white px-5 py-2">
          <Switch checked={f.public_crowd} onChange={(v) => setF({ ...f, public_crowd: v })} label={t('Нүүр хуудасны оюутны цуглаанд харагдах', 'Appear in the landing-page crowd')} description={t('Зөвхөн таны дүр ба @nickname харагдана. Овог нэр, имэйл хэзээ ч харагдахгүй.', 'Only your character and @nickname. Never your name or email.')} />
          <Switch checked={f.share.year} onChange={(v) => setF({ ...f, share: { ...f.share, year: v } })} label={t('Курсээ харуулах', 'Show my year')} />
          <Switch checked={f.share.program} onChange={(v) => setF({ ...f, share: { ...f.share, program: v } })} label={t('Хөтөлбөрөө харуулах', 'Show my programme')} />
          <Switch checked={f.share.skills} onChange={(v) => setF({ ...f, share: { ...f.share, skills: v } })} label={t('Ур чадвараа харуулах', 'Show my skills')} />
          <Switch checked={f.share.interests} onChange={(v) => setF({ ...f, share: { ...f.share, interests: v } })} label={t('Сонирхлоо харуулах', 'Show my interests')} />
          <Switch checked={f.notify.email} onChange={(v) => setF({ ...f, notify: { ...f.notify, email: v } })} label={t('“Заавал” мэдээг имэйлээр авах', 'Email me mandatory notices')} description={t('Имэйл илгээх нь серверийн тохиргоо шаардана (README).', 'Email delivery needs server setup (see README).')} />
          <Switch checked={f.notify.digest} onChange={(v) => setF({ ...f, notify: { ...f.notify, digest: v } })} label={t('7 хоногийн тойм', 'Weekly digest')} />
        </div>
        <div className="rounded-panel border border-line bg-white p-5">
          <p className="text-[13px] font-semibold text-muted">{t('Бусдад харагдах нь', 'What others will see')}</p>
          <div className="mx-auto mt-3 h-[220px] w-[150px]">
            <CharacterPreview config={p.character} nickname={p.nickname} />
          </div>
          <ul className="mt-3 space-y-1 text-[13px] text-ink-2">
            {f.share.year ? <li>{t(`${p.year}-р курс`, `Year ${p.year}`)}</li> : null}
            {f.share.program ? <li>{p.program}</li> : null}
            {f.share.skills && p.skills.length ? <li>{p.skills.slice(0, 4).join(', ')}</li> : null}
            {f.share.interests && p.interests.length ? <li>{p.interests.slice(0, 3).join(', ')}</li> : null}
            {!f.public_crowd ? <li className="text-muted">{t('Нүүр хуудсанд харагдахгүй.', 'Hidden from the landing page.')}</li> : null}
          </ul>
        </div>
      </div>
      <div className="mt-8 flex gap-2">
        <Button variant="ghost" onClick={onBack}>
          <ArrowLeft aria-hidden /> {t('Буцах', 'Back')}
        </Button>
        <Button
          size="lg"
          onClick={async () => {
            onStart()
            const ok = await run(async () => {
              await updateMyProfile(actor, { ...f, onboarded: true })
              return true
            })
            if (ok) onDone()
            else onFail()
          }}
        >
          {t('ISMD-д нэгдэх', 'Join ISMD')} <Check aria-hidden />
        </Button>
      </div>
    </StepShell>
  )
}

/* ---------------- welcome ---------------- */
function Welcome({ nickname, config }: { nickname: string; config: CharacterConfig }) {
  const { t } = useLang()
  const navigate = useNavigate()
  const reduce = useReducedMotion()
  const [phase, setPhase] = useState<'walk' | 'wave'>(reduce ? 'wave' : 'walk')
  useEffect(() => {
    if (reduce) return
    const id = window.setTimeout(() => setPhase('wave'), 1700)
    return () => clearTimeout(id)
  }, [reduce])
  return (
    <div className="relative mx-auto flex min-h-[70vh] max-w-3xl flex-col items-center justify-center overflow-hidden text-center">
      <div className="relative h-[300px] w-full">
        <motion.div
          className="absolute bottom-0 left-1/2 h-[280px] w-[172px] -ml-[86px]"
          initial={reduce ? false : { x: -420 }}
          animate={{ x: 0 }}
          transition={{ duration: 1.7, ease: [0.3, 0.1, 0.3, 1] }}
        >
          <CharacterRenderer config={config} motion={phase} pose={phase === 'walk' ? 'walking' : 'waving'} className="h-full w-full" title={'@' + nickname} />
        </motion.div>
        <div className="absolute inset-x-[25%] bottom-0 h-3 rounded-[50%] bg-navy/10" aria-hidden />
      </div>
      <motion.div initial={reduce ? false : { opacity: 0, y: 16 }} animate={{ opacity: phase === 'wave' ? 1 : 0, y: phase === 'wave' ? 0 : 16 }} transition={{ duration: 0.5 }}>
        <h1 className="mt-8 font-display text-[34px] leading-tight text-ink md:text-[44px]">{t(`ISMD-д тавтай морил, @${nickname}!`, `Welcome to ISMD, @${nickname}!`)}</h1>
        <p className="mt-3 text-[15px] text-muted">{t('Таны дүр одоо нүүр хуудасны оюутны цуглаанд алхаж байна.', 'Your character is now walking in the landing-page crowd.')}</p>
        <div className="mt-8 flex flex-wrap justify-center gap-2">
          <Button size="lg" onClick={() => navigate('/app', { replace: true })}>
            {t('Миний самбар руу', 'Go to my dashboard')} <ArrowRight aria-hidden />
          </Button>
          <Button size="lg" variant="secondary" onClick={() => navigate('/', { replace: true })}>
            {t('Цуглааныг харах', 'See the crowd')}
          </Button>
        </div>
      </motion.div>
    </div>
  )
}
