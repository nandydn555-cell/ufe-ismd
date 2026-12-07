import { useState } from 'react'
import { CheckCheck, Inbox, Megaphone, Plus, Send } from 'lucide-react'
import type { Ticket, TicketStatus } from '@/types/db'
import { pickL, TICKET_L, useLang } from '@/lib/i18n'
import { fmtDate, relative } from '@/lib/time'
import { useAuth } from '@/data/auth'
import { useTable } from '@/data/store'
import { addImprovement, createTicket, updateTicket } from '@/data/actions/support'
import { useActor, useProfileMap, useReceiptLookup } from '@/hooks/data'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Checkbox, Field, Input, Select, Textarea } from '@/components/ui/form'
import { Badge, Dialog, Empty, PageHeader, Tabs } from '@/components/ui/misc'
import { useToast } from '@/components/ui/toast'
import { Countdown } from '../shared'

/* Requests & feedback (FR-86…FR-90): suggestions, complaints, document and
   grade requests with an SLA, staff workflow, and "You said — we did". */

const CAT_L: Record<Ticket['category'], [string, string]> = {
  suggestion: ['Санал', 'Suggestion'], complaint: ['Гомдол', 'Complaint'], admin: ['Захиргааны асуудал', 'Administrative'],
  academic: ['Сургалтын асуудал', 'Academic'], document: ['Тодорхойлолт, баримт', 'Document request'], grade: ['Дүнгийн асуудал', 'Grade issue'],
}
const FORM_FIELDS: Partial<Record<Ticket['category'], [string, string, string][]>> = {
  document: [['doc', 'Баримтын төрөл', 'Document type'], ['copies', 'Хувь', 'Copies'], ['purpose', 'Хаана өгөх', 'Purpose']],
  grade: [['course', 'Хичээл', 'Course'], ['semester', 'Улирал', 'Semester'], ['teacher', 'Багш', 'Teacher']],
}

export default function Tickets() {
  const { t } = useLang()
  const { has } = useAuth()
  const isStaff = has('admin', 'head', 'teacher')
  const [tab, setTab] = useState<'mine' | 'queue' | 'did'>(isStaff ? 'queue' : 'mine')
  const [compose, setCompose] = useState(false)
  return (
    <div>
      <PageHeader
        title={t('Санал, хүсэлт', 'Requests & feedback')}
        description={t('Санал, гомдол, тодорхойлолт, дүнгийн хүсэлтээ илгээж, шийдвэрлэлтийн явцыг хянаарай. Нэрээ нууцлах боломжтой.', 'Send suggestions, complaints, document or grade requests and track them. You can stay anonymous.')}
        actions={<Button onClick={() => setCompose(true)}><Plus aria-hidden /> {t('Хүсэлт илгээх', 'New request')}</Button>}
      />
      <Tabs
        className="mb-5"
        value={tab}
        onChange={setTab}
        tabs={[
          ...(isStaff ? [{ value: 'queue' as const, label: t('Ирсэн хүсэлтүүд', 'Queue') }] : []),
          { value: 'mine' as const, label: t('Миний хүсэлтүүд', 'My requests') },
          { value: 'did' as const, label: t('Та хэлсэн — бид хийсэн', 'You said — we did') },
        ]}
      />
      {tab === 'mine' ? <Mine /> : tab === 'queue' && isStaff ? <Queue /> : <Did />}
      {compose ? <Compose onClose={() => setCompose(false)} /> : null}
    </div>
  )
}

function TicketBody({ tk }: { tk: Ticket }) {
  const { t, lang } = useLang()
  const pmap = useProfileMap()
  return (
    <>
      <p className="mt-2 whitespace-pre-line text-[14px] leading-6 text-ink-2">{tk.body}</p>
      {Object.keys(tk.form).length ? (
        <dl className="mt-2 grid gap-1 text-[13px] sm:grid-cols-3">
          {Object.entries(tk.form).map(([k, v]) => {
            const f = FORM_FIELDS[tk.category]?.find((x) => x[0] === k)
            return <div key={k}><dt className="text-muted">{f ? (lang === 'en' ? f[2] : f[1]) : k}</dt><dd className="text-ink">{v}</dd></div>
          })}
        </dl>
      ) : null}
      {tk.responses.length ? (
        <ul className="mt-3 grid gap-2">
          {tk.responses.map((r) => (
            <li key={r.at} className="border-l-2 border-brand pl-3 text-[13.5px]">
              <p className="text-[12px] text-muted">{pmap.get(r.by)?.full_name || t('Тэнхим', 'Department')} · {relative(r.at, lang)}</p>
              <p className="text-ink">{r.body}</p>
            </li>
          ))}
        </ul>
      ) : null}
    </>
  )
}

function Mine() {
  const { t, lang } = useLang()
  const { userId } = useAuth()
  const tickets = useTable('tickets')
  const [receipt, setReceipt] = useState('')
  useReceiptLookup('tickets', [receipt])
  const mine = tickets.filter((x) => x.user_id === userId || (receipt.trim() && x.receipt === receipt.trim().toUpperCase())).sort((a, b) => b.created_at.localeCompare(a.created_at))
  return (
    <div>
      <Input className="mb-4 max-w-xs font-mono uppercase" value={receipt} onChange={(e) => setReceipt(e.target.value)} placeholder={t('Нэргүй хүсэлтийн код', 'Anonymous receipt code')} aria-label={t('Нэргүй хүсэлтийн код', 'Anonymous receipt code')} />
      {!mine.length ? (
        <Empty icon={<Inbox />} title={t('Хүсэлт алга', 'No requests')} />
      ) : (
        <ul className="grid gap-3">
          {mine.map((tk) => (
            <li key={tk.id}>
              <Card className="p-5">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge>{lang === 'en' ? CAT_L[tk.category][1] : CAT_L[tk.category][0]}</Badge>
                  <Badge tone={tk.status === 'resolved' || tk.status === 'closed' ? 'leaf' : tk.status === 'new' ? 'brand' : 'warn'}>{pickL(TICKET_L, tk.status, lang)}</Badge>
                  {tk.anonymous ? <Badge tone="navy">{t('Нэргүй', 'Anonymous')} · {tk.receipt}</Badge> : null}
                  <span className="ml-auto text-[12px] text-muted">{fmtDate(tk.created_at, lang)}</span>
                </div>
                <h2 className="mt-2 text-[15.5px] font-semibold text-ink">{tk.subject}</h2>
                <TicketBody tk={tk} />
              </Card>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

function Queue() {
  const { t, lang } = useLang()
  const actor = useActor()!
  const { has } = useAuth()
  const { run } = useToast()
  const tickets = useTable('tickets')
  const roles = useTable('user_roles')
  const pmap = useProfileMap()
  const [status, setStatus] = useState<TicketStatus | 'open'>('open')
  const [reply, setReply] = useState<Record<string, string>>({})
  const [did, setDid] = useState<Ticket | null>(null)
  const staff = Array.from(new Set(roles.filter((r) => ['admin', 'head', 'teacher'].includes(r.role)).map((r) => r.user_id)))
  const list = tickets
    .filter((x) => (status === 'open' ? !['resolved', 'closed'].includes(x.status) : x.status === status))
    .sort((a, b) => a.sla_due.localeCompare(b.sla_due))
  return (
    <div>
      <Select className="mb-4 max-w-[220px]" value={status} onChange={(e) => setStatus(e.target.value as typeof status)} aria-label={t('Төлөв', 'Status')}>
        <option value="open">{t('Шийдэгдээгүй', 'Open')}</option>
        {(Object.keys(TICKET_L) as TicketStatus[]).map((s) => <option key={s} value={s}>{pickL(TICKET_L, s, lang)}</option>)}
      </Select>
      {!list.length ? <Empty icon={<CheckCheck />} title={t('Хүлээгдэж буй хүсэлт алга', 'Queue is clear')} /> : null}
      <ul className="grid gap-3">
        {list.map((tk) => {
          const who = tk.user_id ? pmap.get(tk.user_id) : undefined
          return (
            <li key={tk.id}>
              <Card className="p-5">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge>{lang === 'en' ? CAT_L[tk.category][1] : CAT_L[tk.category][0]}</Badge>
                  <Badge tone={tk.status === 'new' ? 'brand' : tk.status === 'resolved' || tk.status === 'closed' ? 'leaf' : 'warn'}>{pickL(TICKET_L, tk.status, lang)}</Badge>
                  {!['resolved', 'closed'].includes(tk.status) ? <Countdown iso={tk.sla_due} /> : null}
                  <span className="ml-auto text-[12px] text-muted">{tk.anonymous ? t('Нэргүй', 'Anonymous') : who ? `${who.full_name} (@${who.nickname})` : '—'} · {relative(tk.created_at, lang)}</span>
                </div>
                <h2 className="mt-2 text-[15.5px] font-semibold text-ink">{tk.subject}</h2>
                <TicketBody tk={tk} />
                <div className="mt-4 grid gap-2 border-t border-line pt-4 md:grid-cols-[200px_200px_1fr]">
                  <Select value={tk.assignee_id || ''} onChange={(e) => void run(() => updateTicket(actor, tk.id, { assignee_id: e.target.value || null }))} aria-label={t('Хариуцагч', 'Assignee')}>
                    <option value="">{t('Хариуцагчгүй', 'Unassigned')}</option>
                    {staff.map((id) => <option key={id} value={id}>{pmap.get(id)?.full_name}</option>)}
                  </Select>
                  <Select value={tk.status} onChange={(e) => void run(() => updateTicket(actor, tk.id, { status: e.target.value as TicketStatus }))} aria-label={t('Төлөв', 'Status')}>
                    {(Object.keys(TICKET_L) as TicketStatus[]).map((s) => <option key={s} value={s}>{pickL(TICKET_L, s, lang)}</option>)}
                  </Select>
                  <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); void run(async () => { await updateTicket(actor, tk.id, { response: reply[tk.id] || '' }); setReply({ ...reply, [tk.id]: '' }) }, t('Хариу илгээгдлээ', 'Reply sent')) }}>
                    <Input value={reply[tk.id] || ''} onChange={(e) => setReply({ ...reply, [tk.id]: e.target.value })} placeholder={t('Хариу бичих…', 'Write a reply…')} aria-label={t('Хариу', 'Reply')} />
                    <Button type="submit" size="icon" aria-label={t('Илгээх', 'Send')} disabled={!(reply[tk.id] || '').trim()}><Send /></Button>
                  </form>
                </div>
                {has('admin', 'head') && tk.category === 'suggestion' ? (
                  <Button size="sm" variant="ghost" className="mt-2" onClick={() => setDid(tk)}><Megaphone aria-hidden /> {t('"Бид хийсэн" гэж нийтлэх', 'Publish as “we did”')}</Button>
                ) : null}
              </Card>
            </li>
          )
        })}
      </ul>
      {did ? <DidDialog ticket={did} onClose={() => setDid(null)} /> : null}
    </div>
  )
}

function DidDialog({ ticket, onClose }: { ticket?: Ticket; onClose: () => void }) {
  const { t } = useLang()
  const actor = useActor()!
  const { run } = useToast()
  const [said, setSaid] = useState(ticket?.subject || '')
  const [didText, setDidText] = useState('')
  return (
    <Dialog open onClose={onClose} title={t('Та хэлсэн — бид хийсэн', 'You said — we did')} footer={<><Button variant="secondary" onClick={onClose}>{t('Болих', 'Cancel')}</Button><Button disabled={!said.trim() || !didText.trim()} onClick={async () => { const ok = await run(async () => { await addImprovement(actor, said.trim(), didText.trim(), ticket?.id ?? null); if (ticket) await updateTicket(actor, ticket.id, { status: 'resolved' }); return true }, t('Нийтлэгдлээ', 'Published')); if (ok) onClose() }}>{t('Нийтлэх', 'Publish')}</Button></>}>
      <div className="grid gap-3">
        <Field label={t('Оюутнууд юу хэлсэн', 'What students said')}>{(id) => <Textarea id={id} rows={2} value={said} onChange={(e) => setSaid(e.target.value)} />}</Field>
        <Field label={t('Бид юу хийсэн', 'What we did')}>{(id) => <Textarea id={id} rows={3} value={didText} onChange={(e) => setDidText(e.target.value)} />}</Field>
      </div>
    </Dialog>
  )
}

function Did() {
  const { t, lang } = useLang()
  const { has } = useAuth()
  const items = useTable('improvements')
  const [add, setAdd] = useState(false)
  const list = [...items].sort((a, b) => b.done_at.localeCompare(a.done_at))
  return (
    <div>
      {has('admin', 'head') ? <Button className="mb-4" variant="secondary" onClick={() => setAdd(true)}><Plus aria-hidden /> {t('Нэмэх', 'Add')}</Button> : null}
      {!list.length ? (
        <Empty icon={<Megaphone />} title={t('Одоогоор бичлэг алга', 'Nothing here yet')} />
      ) : (
        <ol className="grid gap-3">
          {list.map((x) => (
            <li key={x.id}>
              <Card className="grid gap-3 p-5 md:grid-cols-2">
                <div>
                  <p className="text-[12px] font-semibold text-muted">{t('Та хэлсэн', 'You said')}</p>
                  <p className="mt-1 text-[14.5px] text-ink">{x.said}</p>
                </div>
                <div>
                  <p className="text-[12px] font-semibold text-leaf">{t('Бид хийсэн', 'We did')} · {fmtDate(x.done_at, lang)}</p>
                  <p className="mt-1 text-[14.5px] text-ink">{x.did}</p>
                </div>
              </Card>
            </li>
          ))}
        </ol>
      )}
      {add ? <DidDialog onClose={() => setAdd(false)} /> : null}
    </div>
  )
}

function Compose({ onClose }: { onClose: () => void }) {
  const { t, lang } = useLang()
  const actor = useActor()!
  const { run } = useToast()
  const [category, setCategory] = useState<Ticket['category']>('suggestion')
  const [subject, setSubject] = useState('')
  const [body, setBody] = useState('')
  const [anonymous, setAnonymous] = useState(false)
  const [form, setForm] = useState<Record<string, string>>({})
  const [receipt, setReceipt] = useState<string | null>(null)
  const canAnon = category === 'suggestion' || category === 'complaint'
  if (receipt) {
    return (
      <Dialog open onClose={onClose} size="sm" title={t('Хүсэлт илгээгдлээ', 'Request sent')} footer={<Button onClick={onClose}>{t('Ойлголоо', 'Done')}</Button>}>
        <p className="text-[14px] text-ink-2">{t('Нэргүй хүсэлтийнхээ явцыг энэ кодоор шалгана. Кодоо хадгална уу:', 'Use this code to follow your anonymous request. Keep it:')}</p>
        <p className="mt-3 rounded-item bg-canvas py-3 text-center font-mono text-[24px] tracking-[0.2em] text-ink">{receipt}</p>
      </Dialog>
    )
  }
  return (
    <Dialog
      open
      onClose={onClose}
      size="lg"
      title={t('Шинэ хүсэлт', 'New request')}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>{t('Болих', 'Cancel')}</Button>
          <Button
            disabled={!subject.trim() || body.trim().length < 10}
            onClick={async () => {
              const tk = await run(() => createTicket(actor, { category, subject: subject.trim(), body: body.trim(), form, anonymous: canAnon && anonymous }), t('Илгээгдлээ', 'Sent'))
              if (!tk) return
              if (tk.anonymous) setReceipt(tk.receipt)
              else onClose()
            }}
          >
            {t('Илгээх', 'Send')}
          </Button>
        </>
      }
    >
      <div className="grid gap-4">
        <Field label={t('Төрөл', 'Type')}>
          {(id) => (
            <Select id={id} value={category} onChange={(e) => { setCategory(e.target.value as Ticket['category']); setForm({}) }}>
              {(Object.keys(CAT_L) as Ticket['category'][]).map((c) => <option key={c} value={c}>{lang === 'en' ? CAT_L[c][1] : CAT_L[c][0]}</option>)}
            </Select>
          )}
        </Field>
        <Field label={t('Гарчиг', 'Subject')} required>{(id) => <Input id={id} value={subject} onChange={(e) => setSubject(e.target.value)} />}</Field>
        {FORM_FIELDS[category] ? (
          <div className="grid gap-3 sm:grid-cols-3">
            {FORM_FIELDS[category]!.map(([k, mn, en]) => (
              <Field key={k} label={lang === 'en' ? en : mn}>{(id) => <Input id={id} value={form[k] || ''} onChange={(e) => setForm({ ...form, [k]: e.target.value })} />}</Field>
            ))}
          </div>
        ) : null}
        <Field label={t('Дэлгэрэнгүй', 'Details')} required>{(id) => <Textarea id={id} rows={5} value={body} onChange={(e) => setBody(e.target.value)} />}</Field>
        {canAnon ? <Checkbox checked={anonymous} onChange={setAnonymous} label={t('Нэрээ нууцлах (хариуг кодоор харна)', 'Stay anonymous (follow it with a code)')} /> : null}
      </div>
    </Dialog>
  )
}
