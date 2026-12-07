import { Check, ExternalLink, ShieldCheck, X } from 'lucide-react'
import { programLabel, useLang } from '@/lib/i18n'
import { relative } from '@/lib/time'
import { useTable } from '@/data/store'
import { verifyItem } from '@/data/actions/growth'
import { useActor, useProfileMap } from '@/hooks/data'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Badge, Empty, PageHeader } from '@/components/ui/misc'
import { useToast } from '@/components/ui/toast'
import { Author, FileList, PORTFOLIO_TYPE_L } from '../shared'

/* Faculty verify student portfolio items (FR-53). */

export default function VerifyQueue() {
  const { t, lang } = useLang()
  const actor = useActor()!
  const { run } = useToast()
  const items = useTable('portfolio_items')
  const pmap = useProfileMap()
  const queue = items.filter((i) => i.verify_requested && !i.verified_at).sort((a, b) => a.created_at.localeCompare(b.created_at))
  const recent = items.filter((i) => i.verified_by === actor.id).sort((a, b) => (b.verified_at || '').localeCompare(a.verified_at || '')).slice(0, 8)
  return (
    <div>
      <PageHeader title={t('Портфолио баталгаажуулах', 'Verify portfolios')} description={t('Оюутнуудын хүсэлт гаргасан бүтээлийг шалгаж баталгаажуулна. Баталгаажсан бүтээл ажил олгогчид ✓ тэмдэгтэй харагдана.', 'Check items students submitted. Verified work shows a ✓ to employers.')} />
      {!queue.length ? (
        <Empty icon={<ShieldCheck />} title={t('Хүлээгдэж буй хүсэлт алга', 'Nothing waiting')} />
      ) : (
        <ul className="grid gap-3">
          {queue.map((i) => {
            const p = pmap.get(i.user_id)
            return (
              <li key={i.id}>
                <Card className="grid gap-4 p-5 md:grid-cols-[1fr_auto]">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <Author p={p} sub={`${p?.full_name || ''} · ${p ? programLabel(p.program, lang) : ''}`} />
                      <Badge>{lang === 'en' ? PORTFOLIO_TYPE_L[i.type][1] : PORTFOLIO_TYPE_L[i.type][0]}</Badge>
                      <span className="text-[12px] text-muted">{relative(i.updated_at || i.created_at, lang)}</span>
                    </div>
                    <h2 className="mt-3 text-[15.5px] font-semibold text-ink">{i.title}</h2>
                    {i.description ? <p className="mt-1 text-[14px] leading-6 text-ink-2">{i.description}</p> : null}
                    <p className="mt-1 text-[12.5px] text-muted">{[i.course, i.semester].filter(Boolean).join(' · ')}</p>
                    <div className="mt-2 flex flex-wrap gap-3 text-[13px]">
                      {i.links.map((l) => <a key={l} href={l} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-semibold text-brand"><ExternalLink className="size-3.5" aria-hidden /> {l}</a>)}
                    </div>
                    {i.files.length ? <FileList files={i.files} className="mt-3" /> : null}
                  </div>
                  <div className="flex gap-2 md:flex-col">
                    <Button variant="leaf" size="sm" onClick={() => void run(() => verifyItem(actor, i.id, true), t('Баталгаажлаа', 'Verified'))}><Check aria-hidden /> {t('Баталгаажуулах', 'Verify')}</Button>
                    <Button variant="secondary" size="sm" onClick={() => void run(() => verifyItem(actor, i.id, false), t('Буцаалаа', 'Returned'))}><X aria-hidden /> {t('Буцаах', 'Decline')}</Button>
                  </div>
                </Card>
              </li>
            )
          })}
        </ul>
      )}
      {recent.length ? (
        <section className="mt-8">
          <h2 className="text-[13px] font-bold text-muted">{t('Миний сүүлд баталгаажуулсан', 'Recently verified by me')}</h2>
          <ul className="mt-2 grid gap-1 text-[13.5px] text-ink-2">
            {recent.map((i) => <li key={i.id}>✓ {i.title} — @{pmap.get(i.user_id)?.nickname} · {relative(i.verified_at!, lang)}</li>)}
          </ul>
        </section>
      ) : null}
    </div>
  )
}
