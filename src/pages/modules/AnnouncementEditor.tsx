import { useState } from 'react'
import { Send } from 'lucide-react'
import type { Announcement, AnnouncementCategory, Priority } from '@/types/db'
import { ANN_CAT_L, pickL, PRIORITY_L, programLabel, PROGRAMS, useLang } from '@/lib/i18n'
import { fromLocalInput, toLocalInput } from '@/lib/time'
import { saveAnnouncement, type AnnouncementInput } from '@/data/actions/news'
import { useTable } from '@/data/store'
import { useActor } from '@/hooks/data'
import { Button } from '@/components/ui/button'
import { ChipSelect, Field, Input, Segmented, Select, Switch, Textarea } from '@/components/ui/form'
import { Dialog } from '@/components/ui/misc'
import { useToast } from '@/components/ui/toast'
import { FilePicker } from '../shared'

const CATS: AnnouncementCategory[] = ['general', 'notice', 'course', 'practice', 'absd', 'thesis', 'seminar', 'scholarship', 'club']

/** Create / edit an announcement with audience targeting (FR-06, FR-07). */
export function AnnouncementEditor({ open, onClose, initial, onSaved }: { open: boolean; onClose: () => void; initial?: Announcement; onSaved?: (a: Announcement) => void }) {
  const { t, lang } = useLang()
  const actor = useActor()
  const clubs = useTable('clubs')
  const profiles = useTable('profiles')
  const roles = useTable('user_roles')
  const { run } = useToast()
  const [f, setF] = useState<AnnouncementInput>(() => ({
    title: initial?.title ?? '',
    body: initial?.body ?? '',
    category: initial?.category ?? 'general',
    priority: initial?.priority ?? 'info',
    audience_years: initial?.audience_years ?? [],
    audience_programs: initial?.audience_programs ?? [],
    deadline: initial?.deadline ?? null,
    pinned: initial?.pinned ?? false,
    attachments: initial?.attachments ?? [],
    club_id: initial?.club_id ?? null,
  }))
  const [busy, setBusy] = useState<'draft' | 'pub' | null>(null)
  if (!actor) return null

  // how many real students this targeting reaches — shown before publishing
  const students = new Set(roles.filter((r) => r.role === 'student').map((r) => r.user_id))
  const reach = profiles.filter((p) => students.has(p.id) && (!f.audience_years.length || f.audience_years.includes(p.year)) && (!f.audience_programs.length || f.audience_programs.includes(p.program))).length

  const submit = async (publish: boolean) => {
    setBusy(publish ? 'pub' : 'draft')
    const row = await run(() => saveAnnouncement(actor, f, { id: initial?.id, publish }), publish ? t('Мэдээ нийтлэгдлээ', 'Announcement published') : t('Ноорог хадгалагдлаа', 'Draft saved'))
    setBusy(null)
    if (row) {
      onSaved?.(row)
      onClose()
    }
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      size="lg"
      title={initial ? t('Мэдээ засах', 'Edit announcement') : t('Мэдээ нийтлэх', 'New announcement')}
      description={t(`Энэ мэдээ ${reach} оюутанд хүрнэ.`, `This will reach ${reach} students.`)}
      footer={
        <>
          <Button variant="secondary" onClick={() => void submit(false)} loading={busy === 'draft'}>
            {t('Ноорог хадгалах', 'Save draft')}
          </Button>
          <Button onClick={() => void submit(true)} loading={busy === 'pub'}>
            <Send aria-hidden /> {t('Нийтлэх', 'Publish')}
          </Button>
        </>
      }
    >
      <div className="grid gap-4">
        <Field label={t('Гарчиг', 'Title')} required>
          {(id) => <Input id={id} value={f.title} onChange={(e) => setF({ ...f, title: e.target.value })} maxLength={160} />}
        </Field>
        <Field label={t('Агуулга', 'Body')} required hint={t('Хоосон мөрөөр догол мөр тусгаарлана. Линк автоматаар идэвхжинэ.', 'Blank line = new paragraph. Links become clickable.')}>
          {(id, d) => <Textarea id={id} aria-describedby={d} rows={7} value={f.body} onChange={(e) => setF({ ...f, body: e.target.value })} />}
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t('Ангилал', 'Category')}>
            {(id) => (
              <Select id={id} value={f.category} onChange={(e) => setF({ ...f, category: e.target.value as AnnouncementCategory })}>
                {CATS.map((c) => (
                  <option key={c} value={c}>{pickL(ANN_CAT_L, c, lang)}</option>
                ))}
              </Select>
            )}
          </Field>
          <Field label={t('Эцсийн хугацаа (Улаанбаатар)', 'Deadline (Ulaanbaatar time)')} hint={t('Тавибал Deadline Radar-т орно.', 'Adds it to Deadline Radar.')}>
            {(id, d) => <Input id={id} aria-describedby={d} type="datetime-local" value={toLocalInput(f.deadline)} onChange={(e) => setF({ ...f, deadline: fromLocalInput(e.target.value) })} />}
          </Field>
        </div>
        <div>
          <p className="mb-2 text-[13px] font-semibold text-ink-2">{t('Ач холбогдол', 'Priority')}</p>
          <Segmented<Priority> label={t('Ач холбогдол', 'Priority')} value={f.priority} onChange={(v) => setF({ ...f, priority: v })} options={(['mandatory', 'important', 'info'] as Priority[]).map((p) => ({ value: p, label: pickL(PRIORITY_L, p, lang) }))} />
          {f.priority === 'mandatory' ? <p className="mt-1.5 text-[12.5px] text-muted">{t('Оюутан бүр “Ойлголоо” дарж баталгаажуулна.', 'Every student must confirm with “Got it”.')}</p> : null}
        </div>
        <div>
          <p className="mb-2 text-[13px] font-semibold text-ink-2">{t('Курс (хоосон бол бүгд)', 'Years (empty = all)')}</p>
          <ChipSelect options={[1, 2, 3, 4]} value={f.audience_years} onChange={(v) => setF({ ...f, audience_years: v })} render={(y) => t(`${y}-р курс`, `Year ${y}`)} />
        </div>
        <div>
          <p className="mb-2 text-[13px] font-semibold text-ink-2">{t('Хөтөлбөр (хоосон бол бүгд)', 'Programmes (empty = all)')}</p>
          <ChipSelect options={PROGRAMS as readonly string[]} value={f.audience_programs} onChange={(v) => setF({ ...f, audience_programs: v })} render={(p) => programLabel(p, lang)} />
        </div>
        <Field label={t('Клуб (заавал биш)', 'Club (optional)')}>
          {(id) => (
            <Select id={id} value={f.club_id ?? ''} onChange={(e) => setF({ ...f, club_id: e.target.value || null })}>
              <option value="">—</option>
              {clubs.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </Select>
          )}
        </Field>
        <div>
          <p className="mb-2 text-[13px] font-semibold text-ink-2">{t('Хавсралт', 'Attachments')}</p>
          <FilePicker value={f.attachments} onChange={(v) => setF({ ...f, attachments: v })} />
        </div>
        <Switch checked={f.pinned} onChange={(v) => setF({ ...f, pinned: v })} label={t('Дээр бэхлэх', 'Pin to top')} />
      </div>
    </Dialog>
  )
}
