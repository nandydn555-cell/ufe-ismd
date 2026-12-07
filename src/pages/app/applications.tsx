import { useState } from 'react'
import { Check } from 'lucide-react'
import type { Application, AppStatus, FileRef } from '@/types/db'
import { APP_STATUS_L, pickL, useLang } from '@/lib/i18n'
import { fmtDateTime } from '@/lib/time'
import { cn } from '@/lib/utils'
import { useTable } from '@/data/store'
import { apply } from '@/data/actions/work'
import { useActor, useProfileMap } from '@/hooks/data'
import { Button } from '@/components/ui/button'
import { Checkbox, Field, Input, Textarea } from '@/components/ui/form'
import { Badge, Dialog, type Tone } from '@/components/ui/misc'
import { useToast } from '@/components/ui/toast'
import { FilePicker } from '../shared'

/* Pieces shared by АБСД, micro-projects and the review queue. */

export const statusTone = (s: AppStatus): Tone => (s === 'accepted' || s === 'completed' || s === 'in_progress' ? 'leaf' : s === 'rejected' ? 'must' : s === 'interview' ? 'warn' : s === 'withdrawn' ? 'neutral' : 'brand')

export function StatusBadge({ s }: { s: AppStatus }) {
  const { lang } = useLang()
  return <Badge tone={statusTone(s)}>{pickL(APP_STATUS_L, s, lang)}</Badge>
}

const TRACK: AppStatus[] = ['applied', 'under_review', 'interview', 'accepted', 'in_progress', 'completed']

/** Horizontal progress through the application flow, with each step's date. */
export function StatusTimeline({ app }: { app: Application }) {
  const { lang } = useLang()
  const reached = new Map(app.history.map((h) => [h.status, h]))
  const ended = app.status === 'rejected' || app.status === 'withdrawn'
  const steps = ended ? [...TRACK.filter((s) => reached.has(s)), app.status] : TRACK
  return (
    <ol className="flex flex-wrap items-start gap-x-1 gap-y-3" aria-label="Status">
      {steps.map((s, i) => {
        const h = reached.get(s)
        const current = s === app.status
        return (
          <li key={s} className="flex items-center gap-1">
            {i > 0 ? <span className={cn('h-px w-4 md:w-6', h ? 'bg-brand' : 'bg-line-2')} aria-hidden /> : null}
            <span className="flex flex-col items-center gap-1">
              <span
                className={cn(
                  'grid size-6 place-items-center rounded-full text-[11px] font-bold ring-2',
                  current && (s === 'rejected' || s === 'withdrawn') ? 'bg-must text-white ring-must' : h ? 'bg-brand text-white ring-brand' : 'bg-white text-muted ring-line-2',
                )}
                aria-current={current ? 'step' : undefined}
              >
                {h && !current ? <Check className="size-3.5" aria-hidden /> : i + 1}
              </span>
              <span className={cn('max-w-[76px] text-center text-[10.5px] leading-tight', current ? 'font-semibold text-ink' : 'text-muted')}>
                {pickL(APP_STATUS_L, s, lang)}
                {h ? <span className="block font-normal text-muted">{fmtDateTime(h.at, lang).split(' ')[0]}</span> : null}
              </span>
            </span>
          </li>
        )
      })}
    </ol>
  )
}

/** Apply to a position (individual) or a micro-project (individual or team). */
export function ApplyDialog({ kind, refId, title, teamSize = 1, onClose }: { kind: Application['kind']; refId: string; title: string; teamSize?: number; onClose: () => void }) {
  const { t } = useLang()
  const actor = useActor()!
  const { run } = useToast()
  const items = useTable('portfolio_items').filter((i) => i.user_id === actor.id)
  const roles = useTable('user_roles')
  const pmap = useProfileMap()
  const [message, setMessage] = useState('')
  const [cv, setCv] = useState<FileRef[]>([])
  const [picked, setPicked] = useState<string[]>([])
  const [teamName, setTeamName] = useState('')
  const [mates, setMates] = useState<string[]>([])
  const [mateQ, setMateQ] = useState('')
  const studentIds = new Set(roles.filter((r) => r.role === 'student').map((r) => r.user_id))
  const candidates = mateQ.trim().length >= 2 ? [...pmap.values()].filter((p) => studentIds.has(p.id) && p.id !== actor.id && !mates.includes(p.id) && p.nickname.toLowerCase().includes(mateQ.trim().toLowerCase().replace(/^@/, ''))).slice(0, 5) : []

  const submit = async () => {
    const ok = await run(async () => {
      await apply(actor, { kind, ref_id: refId, message: message.trim(), cv: cv[0] ?? null, portfolio_item_ids: picked, teammates: mates, team_name: teamName.trim() })
      return true
    }, t('Өргөдөл илгээгдлээ', 'Application sent'))
    if (ok) onClose()
  }

  return (
    <Dialog
      open
      onClose={onClose}
      size="lg"
      title={t('Өргөдөл илгээх', 'Apply')}
      description={title}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>{t('Болих', 'Cancel')}</Button>
          <Button onClick={() => void submit()} disabled={message.trim().length < 20}>{t('Илгээх', 'Send application')}</Button>
        </>
      }
    >
      <div className="grid gap-4">
        <Field label={t('Яагаад та тохирох вэ?', 'Why are you a good fit?')} required hint={t('Хамгийн багадаа 20 тэмдэгт.', 'At least 20 characters.')}>
          {(id, d) => <Textarea id={id} aria-describedby={d} rows={5} value={message} onChange={(e) => setMessage(e.target.value)} />}
        </Field>
        <FilePicker value={cv} onChange={setCv} multiple={false} label={t('CV (PDF)', 'CV (PDF)')} />
        {items.length ? (
          <fieldset>
            <legend className="text-[13px] font-semibold text-ink-2">{t('Портфолиогоос хавсаргах', 'Attach from your portfolio')}</legend>
            <div className="mt-2 grid max-h-44 gap-1.5 overflow-auto rounded-item border border-line p-2">
              {items.map((i) => (
                <Checkbox key={i.id} checked={picked.includes(i.id)} onChange={(v) => setPicked(v ? [...picked, i.id] : picked.filter((x) => x !== i.id))} label={i.title + (i.verified_at ? ' ✓' : '')} />
              ))}
            </div>
          </fieldset>
        ) : null}
        {kind === 'project' && teamSize > 1 ? (
          <div className="grid gap-3 rounded-item bg-canvas p-4">
            <p className="text-[13px] font-semibold text-ink-2">{t(`Баг (хамгийн ихдээ ${teamSize} хүн, таныг оруулаад)`, `Team (up to ${teamSize} including you)`)}</p>
            <Input value={teamName} onChange={(e) => setTeamName(e.target.value)} placeholder={t('Багийн нэр (заавал биш)', 'Team name (optional)')} aria-label={t('Багийн нэр', 'Team name')} />
            <div className="flex flex-wrap gap-1.5">
              {mates.map((m) => (
                <button key={m} type="button" onClick={() => setMates(mates.filter((x) => x !== m))} className="rounded-chip bg-white px-2 py-1 text-[12.5px] font-semibold text-ink ring-1 ring-line" aria-label={t('Хасах', 'Remove') + ' @' + pmap.get(m)?.nickname}>
                  @{pmap.get(m)?.nickname} ×
                </button>
              ))}
            </div>
            {mates.length + 1 < teamSize ? (
              <div className="relative">
                <Input value={mateQ} onChange={(e) => setMateQ(e.target.value)} placeholder={t('Багийн гишүүний nickname…', 'Teammate nickname…')} aria-label={t('Багийн гишүүн хайх', 'Find teammate')} />
                {candidates.length ? (
                  <ul className="absolute inset-x-0 top-full z-10 mt-1 overflow-hidden rounded-item border border-line bg-white shadow-lift">
                    {candidates.map((p) => (
                      <li key={p.id}>
                        <button type="button" className="w-full px-3 py-2 text-left text-[13.5px] hover:bg-sky/50" onClick={() => { setMates([...mates, p.id]); setMateQ('') }}>
                          @{p.nickname}
                        </button>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </div>
            ) : null}
            <p className="text-[12px] text-muted">{t('Нэрлэгдсэн гишүүдэд мэдэгдэл очно.', 'Named teammates are notified.')}</p>
          </div>
        ) : null}
      </div>
    </Dialog>
  )
}
