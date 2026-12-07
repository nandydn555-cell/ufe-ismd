import { useRef, useState, type ReactNode } from 'react'
import { Link, useLocation } from 'react-router'
import { Clock, Download, LogIn, Paperclip, Upload, X } from 'lucide-react'
import type { FileRef, Priority, Profile } from '@/types/db'
import { cn } from '@/lib/utils'
import { pickL, PRIORITY_L, useLang } from '@/lib/i18n'
import { countdown, fmtDateTime, urgency } from '@/lib/time'
import { ACCEPT_ATTR, fmtSize, openFile, uploadFile } from '@/lib/files'
import { Badge, useNow } from '@/components/ui/misc'
import { ButtonLink } from '@/components/ui/button'
import { useToast } from '@/components/ui/toast'
import { CharacterBust } from '@/components/character/CharacterRenderer'

/** "/app" inside the hub, "" on the public site — so shared pages link to the right place. */
export function useBase() {
  const { pathname } = useLocation()
  return pathname.startsWith('/app') ? '/app' : ''
}

export function PriorityBadge({ p }: { p: Priority }) {
  const { lang } = useLang()
  return <Badge tone={p === 'mandatory' ? 'must' : p === 'important' ? 'warn' : 'brand'}>{pickL(PRIORITY_L, p, lang)}</Badge>
}

/** Live countdown chip coloured by urgency. */
export function Countdown({ iso, className }: { iso: string; className?: string }) {
  const { t, lang } = useLang()
  const now = useNow(30_000)
  const c = countdown(iso, now)
  const u = urgency(iso, now)
  const text = c.overdue
    ? t('Хугацаа дууссан', 'Closed')
    : c.d > 0
      ? t(`${c.d} өдөр ${c.h} цаг`, `${c.d}d ${c.h}h`)
      : t(`${c.h} цаг ${c.m} мин`, `${c.h}h ${c.m}m`)
  return (
    <span
      title={fmtDateTime(iso, lang)}
      className={cn(
        'inline-flex h-[22px] items-center gap-1 whitespace-nowrap rounded-chip px-2 text-[11.5px] font-semibold tabular-nums ring-1 ring-inset',
        u === 'overdue' ? 'bg-canvas text-muted ring-line' : u === 'critical' ? 'bg-must-bg text-must ring-[#f7c6cf]' : u === 'soon' ? 'bg-warn-bg text-warn ring-[#f6dcb0]' : 'bg-sky text-royal ring-sky-2',
        className,
      )}
    >
      <Clock className="size-3" aria-hidden />
      {text}
    </span>
  )
}

export function Author({ p, sub, size = 'sm' }: { p: Profile | undefined; sub?: ReactNode; size?: 'sm' | 'md' }) {
  return (
    <span className="inline-flex min-w-0 items-center gap-2">
      <CharacterBust config={p?.character} className={size === 'md' ? 'size-10' : 'size-7'} />
      <span className="min-w-0">
        <span className="block truncate text-[13px] font-semibold text-ink">@{p?.nickname || '—'}</span>
        {sub ? <span className="block truncate text-[12px] text-muted">{sub}</span> : null}
      </span>
    </span>
  )
}

export function FileList({ files, className }: { files: FileRef[]; className?: string }) {
  const { run } = useToast()
  if (!files.length) return null
  return (
    <ul className={cn('grid gap-1.5', className)}>
      {files.map((f) => (
        <li key={f.id}>
          <button type="button" onClick={() => void run(() => openFile(f))} className="flex w-full items-center gap-2.5 rounded-item border border-line bg-white px-3 py-2 text-left text-[13px] hover:border-line-2 hover:bg-canvas">
            <Paperclip className="size-4 shrink-0 text-muted" aria-hidden />
            <span className="min-w-0 flex-1 truncate font-medium text-ink">{f.name}</span>
            <span className="text-[12px] text-muted">{fmtSize(f.size)}</span>
            <Download className="size-4 text-brand" aria-hidden />
          </button>
        </li>
      ))}
    </ul>
  )
}

/** Picks and uploads files (20 MB, allowed types), returns their references. */
export function FilePicker({ value, onChange, multiple = true, label }: { value: FileRef[]; onChange: (v: FileRef[]) => void; multiple?: boolean; label?: string }) {
  const { t } = useLang()
  const { toast } = useToast()
  const input = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  return (
    <div className="grid gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={busy}
          onClick={() => input.current?.click()}
          className="inline-flex h-9 items-center gap-2 rounded-item border border-dashed border-line-2 bg-white px-3 text-[13px] font-semibold text-ink-2 hover:border-brand hover:text-brand disabled:opacity-60"
        >
          <Upload className="size-4" aria-hidden /> {busy ? t('Хуулж байна…', 'Uploading…') : label || t('Файл хавсаргах', 'Attach files')}
        </button>
        <span className="text-[12px] text-muted">PDF, {t('зураг', 'images')}, Office, ZIP · ≤ 20 MB</span>
        <input
          ref={input}
          type="file"
          className="sr-only"
          accept={ACCEPT_ATTR}
          multiple={multiple}
          onChange={async (e) => {
            const files = Array.from(e.target.files || [])
            e.target.value = ''
            if (!files.length) return
            setBusy(true)
            const out: FileRef[] = []
            for (const f of files) {
              try {
                out.push(await uploadFile(f))
              } catch (err) {
                toast(err instanceof Error ? err.message : String(err), { kind: 'error' })
              }
            }
            setBusy(false)
            onChange(multiple ? [...value, ...out] : out.slice(0, 1))
          }}
        />
      </div>
      {value.length ? (
        <ul className="flex flex-wrap gap-1.5">
          {value.map((f) => (
            <li key={f.id} className="inline-flex items-center gap-1.5 rounded-chip bg-canvas px-2 py-1 text-[12.5px] ring-1 ring-line">
              <Paperclip className="size-3.5 text-muted" aria-hidden />
              <span className="max-w-[24ch] truncate">{f.name}</span>
              <button type="button" onClick={() => onChange(value.filter((x) => x.id !== f.id))} aria-label={t('Хасах', 'Remove')} className="text-muted hover:text-must">
                <X className="size-3.5" />
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  )
}

/** Shown on public pages where an action needs an account. */
export function LoginPrompt({ text }: { text?: string }) {
  const { t } = useLang()
  const { pathname } = useLocation()
  return (
    <div className="flex flex-col items-start justify-between gap-3 rounded-panel border border-sky-2 bg-sky/60 p-4 sm:flex-row sm:items-center">
      <p className="text-[14px] text-ink-2">{text || t('Хадгалах, бүртгүүлэх, сэтгэгдэл бичихийн тулд нэвтэрнэ үү.', 'Sign in to save, apply and comment.')}</p>
      <div className="flex gap-2">
        <ButtonLink to={`/login?next=${encodeURIComponent('/app' + pathname)}`} size="sm" variant="secondary">
          <LogIn aria-hidden /> {t('Нэвтрэх', 'Sign in')}
        </ButtonLink>
        <ButtonLink to="/join" size="sm">{t('Нэгдэх', 'Join')}</ButtonLink>
      </div>
    </div>
  )
}

/** Simple markdown-ish paragraphs with safe autolinks. */
export function RichText({ text, className }: { text: string; className?: string }) {
  const paras = text.split(/\n{2,}/)
  return (
    <div className={cn('prose-ismd text-[15px] text-ink-2', className)}>
      {paras.map((p, i) => (
        <p key={i}>
          {p.split('\n').map((line, j) => (
            <span key={j}>
              {j > 0 ? <br /> : null}
              {line.split(/(https?:\/\/[^\s)]+)/g).map((part, k) =>
                /^https?:\/\//.test(part) ? (
                  <a key={k} href={part} target="_blank" rel="noreferrer" className="font-medium text-brand underline underline-offset-2">
                    {part}
                  </a>
                ) : (
                  part
                ),
              )}
            </span>
          ))}
        </p>
      ))}
    </div>
  )
}

export function BackLink({ to, children }: { to: string; children: ReactNode }) {
  return (
    <Link to={to} className="mb-4 inline-flex items-center gap-1 text-[13px] font-semibold text-muted hover:text-ink">
      ← {children}
    </Link>
  )
}

export const PORTFOLIO_TYPE_L: Record<import('@/types/db').PortfolioItem['type'], [string, string]> = {
  assignment: ['Даалгавар', 'Assignment'],
  course_project: ['Хичээлийн төсөл', 'Course project'],
  github: ['GitHub репо', 'GitHub repo'],
  certificate: ['Гэрчилгээ', 'Certificate'],
  micro_project: ['Бичил төсөл', 'Micro-project'],
  seminar: ['Семинар', 'Seminar'],
  achievement: ['Амжилт', 'Achievement'],
  absd: ['АБСД', 'Work-based learning'],
}
