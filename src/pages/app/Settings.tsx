import { useState } from 'react'
import { useNavigate } from 'react-router'
import { Download, LogOut, Palette, Trash } from 'lucide-react'
import type { OppType, Profile } from '@/types/db'
import { CAREER_GOALS, INTERESTS, OPP_L, pickL, PROGRAMS, programLabel, SKILLS, useLang } from '@/lib/i18n'
import { useAuth } from '@/data/auth'
import { deleteMyAccount, exportMyData, setNickname, updateMyProfile } from '@/data/actions/profile'
import { useMe } from '@/hooks/data'
import { Button, ButtonLink } from '@/components/ui/button'
import { Card, CardHeader } from '@/components/ui/card'
import { ChipSelect, Field, Input, Select, Switch } from '@/components/ui/form'
import { Dialog, PageHeader } from '@/components/ui/misc'
import { useToast } from '@/components/ui/toast'
import { CharacterRenderer } from '@/components/character/CharacterRenderer'

/* Profile, privacy, notifications and account controls (FR-01…FR-05, NFR-09, NFR-10). */

const OPP_TYPES = Object.keys(OPP_L) as OppType[]

export default function Settings() {
  const { t, lang } = useLang()
  const me = useMe()
  const { has, signOut } = useAuth()
  const { run } = useToast()
  const navigate = useNavigate()
  const p = me.profile
  const isStudent = has('student')
  const [f, setF] = useState(() => ({
    full_name: p.full_name,
    year: p.year,
    program: p.program,
    group_name: p.group_name,
    skills: p.skills,
    interests: p.interests,
    career_goals: p.career_goals,
    preferred_opps: p.preferred_opps,
    completed: p.completed_courses.join(', '),
  }))
  const [nick, setNick] = useState(p.nickname)
  const [del, setDel] = useState(false)
  const [confirmText, setConfirmText] = useState('')
  const save = (patch: Partial<Profile>, msg = t('Хадгалагдлаа', 'Saved')) => run(() => updateMyProfile(me, patch), msg)

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title={t('Тохиргоо', 'Settings')} />
      <div className="grid gap-6">
        <Card>
          <CardHeader title={t('Дүр ба nickname', 'Character & nickname')} description={t('Нүүр хуудасны оюутны дүрс дээр зөвхөн эдгээр харагдана.', 'This is all the landing-page crowd ever shows.')} />
          <div className="flex flex-col gap-5 border-t border-line p-5 sm:flex-row sm:items-center">
            <CharacterRenderer config={p.character} motion="idle" className="mx-auto h-36 w-auto shrink-0 sm:mx-0" title={'@' + p.nickname} />
            <div className="grid flex-1 gap-3">
              <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); void run(() => setNickname(me, nick), t('Nickname шинэчлэгдлээ', 'Nickname updated')) }}>
                <Input value={nick} onChange={(e) => setNick(e.target.value)} aria-label="Nickname" maxLength={20} />
                <Button type="submit" variant="secondary" disabled={nick.trim() === p.nickname}>{t('Хадгалах', 'Save')}</Button>
              </form>
              <ButtonLink to="/app/settings/character" variant="soft" className="justify-self-start"><Palette aria-hidden /> {t('Дүрээ засах', 'Edit character')}</ButtonLink>
            </div>
          </div>
        </Card>

        <Card>
          <CardHeader title={t('Профайл', 'Profile')} description={t('Боломжийн тохирох хувь эдгээрээс тооцогдоно.', 'Opportunity matches are computed from these.')} />
          <div className="grid gap-4 border-t border-line p-5 sm:grid-cols-2">
            <Field label={t('Овог нэр', 'Full name')}>{(id) => <Input id={id} value={f.full_name} onChange={(e) => setF({ ...f, full_name: e.target.value })} />}</Field>
            {isStudent ? (
              <>
                <Field label={t('Курс', 'Year')}>
                  {(id) => (
                    <Select id={id} value={f.year} onChange={(e) => setF({ ...f, year: Number(e.target.value) })}>
                      {[1, 2, 3, 4, 5].map((y) => <option key={y} value={y}>{y}</option>)}
                    </Select>
                  )}
                </Field>
                <Field label={t('Хөтөлбөр', 'Programme')}>
                  {(id) => (
                    <Select id={id} value={f.program} onChange={(e) => setF({ ...f, program: e.target.value })}>
                      {PROGRAMS.map((x) => <option key={x} value={x}>{programLabel(x, lang)}</option>)}
                    </Select>
                  )}
                </Field>
                <Field label={t('Бүлэг', 'Group')}>{(id) => <Input id={id} value={f.group_name} onChange={(e) => setF({ ...f, group_name: e.target.value })} />}</Field>
                <div className="sm:col-span-2"><ChipSelect label={t('Ур чадвар', 'Skills')} legend={t('Ур чадвар', 'Skills')} options={SKILLS} value={f.skills} onChange={(v) => setF({ ...f, skills: v })} /></div>
                <div className="sm:col-span-2"><ChipSelect label={t('Сонирхол', 'Interests')} legend={t('Сонирхол', 'Interests')} options={INTERESTS} value={f.interests} onChange={(v) => setF({ ...f, interests: v })} /></div>
                <div className="sm:col-span-2"><ChipSelect label={t('Карьерын зорилго', 'Career goals')} legend={t('Карьерын зорилго', 'Career goals')} options={CAREER_GOALS} value={f.career_goals} onChange={(v) => setF({ ...f, career_goals: v })} max={3} /></div>
                <div className="sm:col-span-2"><ChipSelect label={t('Сонирхох боломж', 'Preferred opportunities')} legend={t('Сонирхох боломж', 'Preferred opportunities')} options={OPP_TYPES} value={f.preferred_opps} onChange={(v) => setF({ ...f, preferred_opps: v })} render={(o) => pickL(OPP_L, o, lang)} /></div>
                <Field label={t('Судалсан хичээлүүд (таслалаар)', 'Completed courses (comma separated)')} hint={t('Багшийн хичээлд санал өгөх эрхийг тодорхойлно.', 'Determines which courses you may give feedback on.')} className="sm:col-span-2">
                  {(id, d) => <Input id={id} aria-describedby={d} value={f.completed} onChange={(e) => setF({ ...f, completed: e.target.value })} />}
                </Field>
              </>
            ) : null}
            <div className="sm:col-span-2">
              <Button onClick={() => void save({ full_name: f.full_name.trim(), year: f.year, program: f.program, group_name: f.group_name.trim(), skills: f.skills, interests: f.interests, career_goals: f.career_goals, preferred_opps: f.preferred_opps, completed_courses: f.completed.split(',').map((x) => x.trim()).filter(Boolean) })}>{t('Профайл хадгалах', 'Save profile')}</Button>
            </div>
          </div>
        </Card>

        <Card>
          <CardHeader title={t('Нууцлал', 'Privacy')} />
          <div className="grid gap-4 border-t border-line p-5">
            <Switch checked={p.public_crowd} onChange={(v) => void save({ public_crowd: v })} label={t('Нүүр хуудасны оюутны дүрст харагдах', 'Appear in the landing-page crowd')} description={t('Зөвхөн nickname ба дүр. Бодит нэр хэзээ ч харагдахгүй.', 'Nickname and character only. Never your real name.')} />
            <Switch checked={p.share.year} onChange={(v) => void save({ share: { ...p.share, year: v } })} label={t('Курсээ харуулах', 'Show my year')} />
            <Switch checked={p.share.program} onChange={(v) => void save({ share: { ...p.share, program: v } })} label={t('Хөтөлбөрөө харуулах', 'Show my programme')} />
            <Switch checked={p.share.skills} onChange={(v) => void save({ share: { ...p.share, skills: v } })} label={t('Ур чадвараа харуулах', 'Show my skills')} />
            <Switch checked={p.share.interests} onChange={(v) => void save({ share: { ...p.share, interests: v } })} label={t('Сонирхлоо харуулах', 'Show my interests')} />
            <Switch checked={p.portfolio_public} onChange={(v) => void save({ portfolio_public: v })} label={t('Портфолио нийтэд нээлттэй', 'Public portfolio')} />
            {isStudent ? <Switch checked={p.talent_visible} onChange={(v) => void save({ talent_visible: v })} label={t('Ажил олгогчид санал болгохыг зөвшөөрөх', 'Allow recommendations to employers')} description={t('Таны "Тийм" хариултгүйгээр профайл хуваалцагдахгүй.', 'Nothing is shared without your “Yes”.')} /> : null}
          </div>
        </Card>

        <Card>
          <CardHeader title={t('Мэдэгдэл', 'Notifications')} description={t('И-мэйл болон Telegram мэдэгдэл Supabase горимд, сервер талын функц идэвхтэй үед ажиллана.', 'Email and Telegram delivery work in Supabase mode once the server function is enabled.')} />
          <div className="grid gap-4 border-t border-line p-5">
            <Switch checked={p.notify.inapp} onChange={(v) => void save({ notify: { ...p.notify, inapp: v } })} label={t('Hub доторх мэдэгдэл', 'In-hub notifications')} />
            <Switch checked={p.notify.email} onChange={(v) => void save({ notify: { ...p.notify, email: v } })} label={t('И-мэйл', 'Email')} />
            <Switch checked={p.notify.telegram} onChange={(v) => void save({ notify: { ...p.notify, telegram: v } })} label="Telegram" />
            <Switch checked={p.notify.digest} onChange={(v) => void save({ notify: { ...p.notify, digest: v } })} label={t('Долоо хоногийн тойм', 'Weekly digest')} />
          </div>
        </Card>

        <Card>
          <CardHeader title={t('Бүртгэл', 'Account')} />
          <div className="flex flex-wrap gap-2 border-t border-line p-5">
            <Button variant="secondary" onClick={() => void run(() => exportMyData(me), t('Таны өгөгдөл татагдлаа', 'Your data was downloaded'))}><Download aria-hidden /> {t('Өгөгдлөө татах (JSON)', 'Download my data (JSON)')}</Button>
            <Button variant="secondary" onClick={async () => { await signOut(); navigate('/') }}><LogOut aria-hidden /> {t('Гарах', 'Sign out')}</Button>
            {!has('admin') ? <Button variant="danger-soft" className="ml-auto" onClick={() => setDel(true)}><Trash aria-hidden /> {t('Бүртгэл устгах', 'Delete account')}</Button> : null}
          </div>
        </Card>
      </div>

      {del ? (
        <Dialog
          open
          onClose={() => setDel(false)}
          size="sm"
          title={t('Бүртгэлээ устгах уу?', 'Delete your account?')}
          description={t('Таны nickname, нэр, имэйл арилж, нийтлэлүүд нуугдана. Энэ үйлдлийг буцаах боломжгүй.', 'Your nickname, name and email are erased and your posts hidden. This cannot be undone.')}
          footer={
            <>
              <Button variant="secondary" onClick={() => setDel(false)}>{t('Болих', 'Cancel')}</Button>
              <Button variant="danger" disabled={confirmText !== p.nickname} onClick={async () => { const ok = await run(async () => { await deleteMyAccount(me); return true }); if (ok) { await signOut(); navigate('/') } }}>{t('Бүрмөсөн устгах', 'Delete permanently')}</Button>
            </>
          }
        >
          <Field label={t(`Баталгаажуулахын тулд "${p.nickname}" гэж бичнэ үү`, `Type "${p.nickname}" to confirm`)}>{(id) => <Input id={id} value={confirmText} onChange={(e) => setConfirmText(e.target.value)} />}</Field>
        </Dialog>
      ) : null}
    </div>
  )
}
