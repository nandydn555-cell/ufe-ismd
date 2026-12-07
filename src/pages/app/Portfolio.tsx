import { useState } from 'react'
import { Link } from 'react-router'
import { Award, BookUser, Copy, ExternalLink, Eye, EyeOff, FileText, Pencil, Plus, ShieldCheck, Trash } from 'lucide-react'
import type { PortfolioItem } from '@/types/db'
import { SKILLS, useLang } from '@/lib/i18n'
import { fmtDate } from '@/lib/time'
import { cn } from '@/lib/utils'
import { useTable } from '@/data/store'
import { deletePortfolioItem, requestVerification, savePortfolioItem, type PortfolioInput } from '@/data/actions/growth'
import { updateMyProfile } from '@/data/actions/profile'
import { useMe } from '@/hooks/data'
import { Button, ButtonLink } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { ChipSelect, Field, Input, Select, Switch, Textarea } from '@/components/ui/form'
import { Badge, Dialog, Empty, PageHeader } from '@/components/ui/misc'
import { useToast } from '@/components/ui/toast'
import { FileList, FilePicker, PORTFOLIO_TYPE_L } from '../shared'

/* Digital portfolio (FR-50…FR-55): manual work plus entries created
   automatically by projects, seminars and АБСД, each with its certificate. */

const TYPES = Object.keys(PORTFOLIO_TYPE_L) as PortfolioItem['type'][]
const MANUAL_TYPES: PortfolioItem['type'][] = ['assignment', 'course_project', 'github', 'certificate', 'achievement']

export default function Portfolio() {
  const { t, lang } = useLang()
  const me = useMe()
  const { run } = useToast()
  const items = useTable('portfolio_items')
  const certs = useTable('certificates')
  const [type, setType] = useState<PortfolioItem['type'] | ''>('')
  const [edit, setEdit] = useState<PortfolioItem | 'new' | null>(null)
  const mine = items.filter((i) => i.user_id === me.id && (!type || i.type === type)).sort((a, b) => b.created_at.localeCompare(a.created_at))
  const all = items.filter((i) => i.user_id === me.id)
  const publicUrl = `${location.origin}/u/${me.profile.public_id}`
  const verified = all.filter((i) => i.verified_at).length

  return (
    <div>
      <PageHeader
        title={t('Портфолио', 'Portfolio')}
        description={t('Даалгавар, төсөл, гэрчилгээ, амжилтаа нэг дор. Бичил төсөл, семинар, АБСД дуусгахад гэрчилгээтэйгээр автоматаар нэмэгдэнэ.', 'Assignments, projects, certificates and achievements in one place. Finished projects, seminars and АБСД are added automatically with their certificates.')}
        actions={
          <>
            <ButtonLink to="/app/portfolio/cv" variant="secondary"><FileText aria-hidden /> {t('CV үүсгэх', 'Build CV')}</ButtonLink>
            <Button onClick={() => setEdit('new')}><Plus aria-hidden /> {t('Нэмэх', 'Add work')}</Button>
          </>
        }
      />

      <Card className="mb-6 grid gap-4 p-5 md:grid-cols-[1fr_auto] md:items-center">
        <div>
          <Switch
            checked={me.profile.portfolio_public}
            onChange={(v) => void run(() => updateMyProfile(me, { portfolio_public: v }), v ? t('Портфолио нийтэд нээгдлээ', 'Portfolio is now public') : t('Портфолио хувийн боллоо', 'Portfolio is now private'))}
            label={t('Нийтэд нээлттэй портфолио', 'Public portfolio')}
            description={t('Зөвхөн "нийтэд" гэж тэмдэглэсэн бүтээлүүд харагдана. Бодит нэр, имэйл харагдахгүй.', 'Only items marked public are shown. Your real name and email are never shown.')}
          />
          {me.profile.portfolio_public ? (
            <div className="mt-3 flex flex-wrap items-center gap-2 text-[13px]">
              <code className="rounded-chip bg-canvas px-2 py-1 text-ink-2 ring-1 ring-line">{publicUrl}</code>
              <Button size="sm" variant="ghost" onClick={() => void navigator.clipboard.writeText(publicUrl).then(() => run(async () => {}, t('Хуулагдлаа', 'Copied')))}>
                <Copy aria-hidden /> {t('Хуулах', 'Copy')}
              </Button>
              <Link to={`/u/${me.profile.public_id}`} className="inline-flex items-center gap-1 font-semibold text-brand">{t('Харах', 'View')} <ExternalLink className="size-3.5" aria-hidden /></Link>
            </div>
          ) : null}
        </div>
        <dl className="flex gap-6 text-center">
          <div><dt className="text-[12px] text-muted">{t('Бүтээл', 'Items')}</dt><dd className="font-display text-[28px] text-ink">{all.length}</dd></div>
          <div><dt className="text-[12px] text-muted">{t('Баталгаажсан', 'Verified')}</dt><dd className="font-display text-[28px] text-leaf">{verified}</dd></div>
          <div><dt className="text-[12px] text-muted">{t('Гэрчилгээ', 'Certificates')}</dt><dd className="font-display text-[28px] text-ink">{certs.filter((c) => c.user_id === me.id).length}</dd></div>
        </dl>
      </Card>

      <div className="mb-4 flex flex-wrap gap-1.5">
        {[{ v: '' as const, l: t('Бүгд', 'All') }, ...TYPES.map((x) => ({ v: x, l: lang === 'en' ? PORTFOLIO_TYPE_L[x][1] : PORTFOLIO_TYPE_L[x][0] }))].map((x) => (
          <button key={x.v || 'all'} type="button" aria-pressed={type === x.v} onClick={() => setType(x.v)} className={cn('h-8 rounded-full border px-3 text-[13px] font-medium', type === x.v ? 'border-brand bg-brand text-white' : 'border-line bg-white text-ink-2')}>
            {x.l}
          </button>
        ))}
      </div>

      {!mine.length ? (
        <Empty icon={<BookUser />} title={t('Портфолио хоосон байна', 'Your portfolio is empty')} action={<Button onClick={() => setEdit('new')}>{t('Эхний бүтээлээ нэмэх', 'Add your first item')}</Button>}>
          {t('Хичээлийн төсөл, GitHub репо, гэрчилгээгээ нэмээрэй.', 'Add a course project, a GitHub repo or a certificate.')}
        </Empty>
      ) : (
        <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {mine.map((i) => {
            const cert = i.certificate_id ? certs.find((c) => c.id === i.certificate_id) : undefined
            return (
              <li key={i.id}>
                <Card className="flex h-full flex-col p-5">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge>{lang === 'en' ? PORTFOLIO_TYPE_L[i.type][1] : PORTFOLIO_TYPE_L[i.type][0]}</Badge>
                    {i.verified_at ? <Badge tone="leaf"><ShieldCheck aria-hidden /> {t('Баталгаажсан', 'Verified')}</Badge> : i.verify_requested ? <Badge tone="warn">{t('Хянагдаж байна', 'Verification pending')}</Badge> : null}
                    <button
                      type="button"
                      onClick={() => void run(() => savePortfolioItem(me, { ...pick(i), visibility: i.visibility === 'public' ? 'private' : 'public' }, i.id))}
                      className="ml-auto inline-flex items-center gap-1 text-[12px] font-semibold text-muted hover:text-ink"
                      aria-label={i.visibility === 'public' ? t('Хувийн болгох', 'Make private') : t('Нийтэд нээх', 'Make public')}
                    >
                      {i.visibility === 'public' ? <Eye className="size-3.5" aria-hidden /> : <EyeOff className="size-3.5" aria-hidden />}
                      {i.visibility === 'public' ? t('Нийтэд', 'Public') : t('Хувийн', 'Private')}
                    </button>
                  </div>
                  <h2 className="mt-3 text-[15.5px] font-semibold text-ink">{i.title}</h2>
                  {i.description ? <p className="mt-1 line-clamp-3 text-[13.5px] leading-6 text-muted">{i.description}</p> : null}
                  <p className="mt-2 text-[12px] text-muted">{[i.course, i.semester, fmtDate(i.created_at, lang)].filter(Boolean).join(' · ')}</p>
                  {i.skills.length ? (
                    <div className="mt-2 flex flex-wrap gap-1">
                      {i.skills.map((s) => <span key={s} className="rounded-chip bg-canvas px-2 py-0.5 text-[11.5px] font-medium text-ink-2 ring-1 ring-line">{s}</span>)}
                    </div>
                  ) : null}
                  {i.files.length ? <FileList files={i.files} className="mt-3" /> : null}
                  <div className="mt-auto flex flex-wrap items-center gap-x-3 gap-y-1 pt-4 text-[13px]">
                    {i.links.map((l) => (
                      <a key={l} href={l} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-semibold text-brand">
                        <ExternalLink className="size-3.5" aria-hidden /> {safeHost(l)}
                      </a>
                    ))}
                    {cert ? <Link to={`/verify/${cert.code}`} className="inline-flex items-center gap-1 font-semibold text-leaf"><Award className="size-3.5" aria-hidden /> {cert.code}</Link> : null}
                  </div>
                  {i.source === 'manual' ? (
                    <div className="mt-3 flex flex-wrap gap-1 border-t border-line pt-3">
                      <Button size="sm" variant="ghost" onClick={() => setEdit(i)}><Pencil aria-hidden /> {t('Засах', 'Edit')}</Button>
                      {!i.verified_at && !i.verify_requested ? (
                        <Button size="sm" variant="ghost" onClick={() => void run(() => requestVerification(me, i.id), t('Багшид илгээгдлээ', 'Sent to faculty'))}><ShieldCheck aria-hidden /> {t('Баталгаажуулах хүсэлт', 'Request verification')}</Button>
                      ) : null}
                      <Button size="sm" variant="ghost" className="ml-auto text-must" aria-label={t('Устгах', 'Delete')} onClick={() => { if (confirm(t('Устгах уу?', 'Delete this item?'))) void run(() => deletePortfolioItem(me, i.id), t('Устгагдлаа', 'Deleted')) }}><Trash aria-hidden /></Button>
                    </div>
                  ) : null}
                </Card>
              </li>
            )
          })}
        </ul>
      )}
      {edit ? <ItemEditor initial={edit === 'new' ? undefined : edit} onClose={() => setEdit(null)} /> : null}
    </div>
  )
}

const safeHost = (l: string) => {
  try {
    return new URL(l).hostname.replace(/^www\./, '')
  } catch {
    return l
  }
}

const pick = (i: PortfolioItem): PortfolioInput => ({ type: i.type, title: i.title, description: i.description, course: i.course, semester: i.semester, links: i.links, files: i.files, skills: i.skills, visibility: i.visibility })

function ItemEditor({ initial, onClose }: { initial?: PortfolioItem; onClose: () => void }) {
  const { t, lang } = useLang()
  const me = useMe()
  const { run } = useToast()
  const [f, setF] = useState<PortfolioInput>(() => (initial ? pick(initial) : { type: 'course_project', title: '', description: '', course: '', semester: '', links: [], files: [], skills: [], visibility: 'private' }))
  const [links, setLinks] = useState(f.links.join('\n'))
  const save = async () => {
    const ok = await run(async () => {
      await savePortfolioItem(me, { ...f, links: links.split('\n').map((x) => x.trim()).filter(Boolean) }, initial?.id)
      return true
    }, t('Хадгалагдлаа', 'Saved'))
    if (ok) onClose()
  }
  return (
    <Dialog open onClose={onClose} size="lg" title={initial ? t('Бүтээл засах', 'Edit item') : t('Бүтээл нэмэх', 'Add item')} description={initial?.verified_at ? t('Агуулгыг өөрчилбөл баталгаажуулалт арилна.', 'Changing the content removes the verification.') : undefined} footer={<><Button variant="secondary" onClick={onClose}>{t('Болих', 'Cancel')}</Button><Button onClick={() => void save()} disabled={!f.title.trim()}>{t('Хадгалах', 'Save')}</Button></>}>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t('Төрөл', 'Type')}>
          {(id) => (
            <Select id={id} value={f.type} onChange={(e) => setF({ ...f, type: e.target.value as PortfolioItem['type'] })}>
              {MANUAL_TYPES.map((x) => <option key={x} value={x}>{lang === 'en' ? PORTFOLIO_TYPE_L[x][1] : PORTFOLIO_TYPE_L[x][0]}</option>)}
            </Select>
          )}
        </Field>
        <Field label={t('Харагдах байдал', 'Visibility')}>
          {(id) => (
            <Select id={id} value={f.visibility} onChange={(e) => setF({ ...f, visibility: e.target.value as PortfolioItem['visibility'] })}>
              <option value="private">{t('Хувийн', 'Private')}</option>
              <option value="public">{t('Нийтэд', 'Public')}</option>
            </Select>
          )}
        </Field>
        <Field label={t('Гарчиг', 'Title')} required className="sm:col-span-2">{(id) => <Input id={id} value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} />}</Field>
        <Field label={t('Тайлбар', 'Description')} className="sm:col-span-2">{(id) => <Textarea id={id} rows={3} value={f.description} onChange={(e) => setF({ ...f, description: e.target.value })} />}</Field>
        <Field label={t('Хичээл', 'Course')}>{(id) => <Input id={id} value={f.course} onChange={(e) => setF({ ...f, course: e.target.value })} />}</Field>
        <Field label={t('Улирал', 'Semester')}>{(id) => <Input id={id} value={f.semester} onChange={(e) => setF({ ...f, semester: e.target.value })} placeholder="2026 намар" />}</Field>
        <Field label={t('Холбоосууд (мөр бүрт нэг)', 'Links (one per line)')} hint="https://github.com/…" className="sm:col-span-2">
          {(id, d) => <Textarea id={id} aria-describedby={d} rows={2} value={links} onChange={(e) => setLinks(e.target.value)} />}
        </Field>
        <div className="sm:col-span-2">
          <FilePicker value={f.files} onChange={(v) => setF({ ...f, files: v })} />
        </div>
        <div className="sm:col-span-2">
          <ChipSelect label={t('Ур чадвар', 'Skills')} legend={t('Ашигласан ур чадвар', 'Skills used')} options={SKILLS} value={f.skills} onChange={(v) => setF({ ...f, skills: v })} />
        </div>
      </div>
    </Dialog>
  )
}
