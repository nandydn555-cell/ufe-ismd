import { useState } from 'react'
import { Printer } from 'lucide-react'
import { programLabel, useLang } from '@/lib/i18n'
import { fmtDate } from '@/lib/time'
import { useTable } from '@/data/store'
import { useMe } from '@/hooks/data'
import { Button } from '@/components/ui/button'
import { Checkbox, Field, Input, Textarea } from '@/components/ui/form'
import { BackLink, PORTFOLIO_TYPE_L } from '../shared'

/* One-page CV generated from the profile and chosen portfolio items.
   "Print" uses the browser's Save-as-PDF; nothing leaves the device. */

export default function CvPrint() {
  const { t, lang } = useLang()
  const me = useMe()
  const p = me.profile
  const items = useTable('portfolio_items').filter((i) => i.user_id === me.id).sort((a, b) => b.created_at.localeCompare(a.created_at))
  const certs = useTable('certificates')
  const [picked, setPicked] = useState<string[]>(() => items.slice(0, 6).map((i) => i.id))
  const [contact, setContact] = useState(p.email)
  const [summary, setSummary] = useState(
    t(
      `${programLabel(p.program, 'mn')} хөтөлбөрийн ${p.year}-р курсын оюутан. ${p.career_goals.length ? p.career_goals.join(', ') + ' чиглэлээр' : ''} мэргэших зорилготой.`,
      `Year ${p.year} ${programLabel(p.program, 'en')} student${p.career_goals.length ? ' aiming for ' + p.career_goals.join(', ') : ''}.`,
    ),
  )
  const chosen = items.filter((i) => picked.includes(i.id))
  return (
    <div>
      <div className="no-print">
        <BackLink to="/app/portfolio">{t('Портфолио', 'Portfolio')}</BackLink>
        <div className="mb-6 grid gap-4 rounded-panel border border-line bg-white p-5 shadow-soft md:grid-cols-2">
          <Field label={t('Холбоо барих', 'Contact')}>{(id) => <Input id={id} value={contact} onChange={(e) => setContact(e.target.value)} />}</Field>
          <div className="flex items-end">
            <Button onClick={() => window.print()}><Printer aria-hidden /> {t('Хэвлэх / PDF', 'Print / PDF')}</Button>
          </div>
          <Field label={t('Товч танилцуулга', 'Summary')} className="md:col-span-2">{(id) => <Textarea id={id} rows={2} value={summary} onChange={(e) => setSummary(e.target.value)} />}</Field>
          <fieldset className="md:col-span-2">
            <legend className="text-[13px] font-semibold text-ink-2">{t('Оруулах бүтээл', 'Items to include')}</legend>
            <div className="mt-2 grid gap-1.5 sm:grid-cols-2">
              {items.map((i) => (
                <Checkbox key={i.id} checked={picked.includes(i.id)} onChange={(v) => setPicked(v ? [...picked, i.id] : picked.filter((x) => x !== i.id))} label={i.title} />
              ))}
            </div>
          </fieldset>
        </div>
      </div>

      <article className="mx-auto max-w-[800px] bg-white p-10 text-[13.5px] leading-6 text-ink shadow-soft print:max-w-none print:p-0 print:shadow-none">
        <header className="border-b-2 border-navy pb-4">
          <h1 className="font-display text-[32px] leading-tight">{p.full_name}</h1>
          <p className="text-muted">{programLabel(p.program, lang)} · {t(`${p.year}-р курс`, `Year ${p.year}`)} · {t('Санхүү, эдийн засгийн их сургууль', 'University of Finance and Economics')}</p>
          <p className="text-muted">{contact}</p>
        </header>
        <section className="mt-5">
          <h2 className="text-[12px] font-bold text-navy">{t('ТАНИЛЦУУЛГА', 'PROFILE')}</h2>
          <p className="mt-1">{summary}</p>
        </section>
        {p.skills.length ? (
          <section className="mt-5">
            <h2 className="text-[12px] font-bold text-navy">{t('УР ЧАДВАР', 'SKILLS')}</h2>
            <p className="mt-1">{p.skills.join(' · ')}</p>
          </section>
        ) : null}
        {chosen.length ? (
          <section className="mt-5">
            <h2 className="text-[12px] font-bold text-navy">{t('ТӨСӨЛ БА ТУРШЛАГА', 'PROJECTS & EXPERIENCE')}</h2>
            <ul className="mt-2 grid gap-3">
              {chosen.map((i) => {
                const c = i.certificate_id ? certs.find((x) => x.id === i.certificate_id) : undefined
                return (
                  <li key={i.id}>
                    <p className="font-semibold">
                      {i.title} <span className="font-normal text-muted">— {lang === 'en' ? PORTFOLIO_TYPE_L[i.type][1] : PORTFOLIO_TYPE_L[i.type][0]}, {fmtDate(i.created_at, lang)}</span>
                    </p>
                    {i.description ? <p>{i.description}</p> : null}
                    {i.links[0] ? <p className="text-muted">{i.links[0]}</p> : null}
                    {c ? <p className="text-muted">{t('Гэрчилгээ', 'Certificate')}: {c.code} — {location.origin}/verify/{c.code}</p> : null}
                    {i.verified_at ? <p className="text-leaf">✓ {t('Багш баталгаажуулсан', 'Verified by faculty')}</p> : null}
                  </li>
                )
              })}
            </ul>
          </section>
        ) : null}
        {p.interests.length ? (
          <section className="mt-5">
            <h2 className="text-[12px] font-bold text-navy">{t('СОНИРХОЛ', 'INTERESTS')}</h2>
            <p className="mt-1">{p.interests.join(' · ')}</p>
          </section>
        ) : null}
      </article>
    </div>
  )
}
