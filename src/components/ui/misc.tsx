import { useEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useLang } from '@/lib/i18n'

/* Small shared primitives: badge, dialog, tabs, empty state, page header, progress. */

const tones = {
  neutral: 'bg-canvas text-ink-2 ring-line',
  brand: 'bg-sky text-royal ring-sky-2',
  must: 'bg-must-bg text-must ring-[#f7c6cf]',
  warn: 'bg-warn-bg text-warn ring-[#f6dcb0]',
  leaf: 'bg-leaf-bg text-leaf ring-[#c4e5d2]',
  navy: 'bg-navy text-white ring-navy',
  demo: 'bg-[#fff8db] text-[#7a5a12] ring-[#f0e2a8]',
} as const
export type Tone = keyof typeof tones

export function Badge({ tone = 'neutral', children, className }: { tone?: Tone; children: ReactNode; className?: string }) {
  return <span className={cn('inline-flex h-[22px] items-center gap-1 whitespace-nowrap rounded-chip px-2 text-[11.5px] font-semibold ring-1 ring-inset [&_svg]:size-3', tones[tone], className)}>{children}</span>
}

export function DemoBadge({ className }: { className?: string }) {
  const { t } = useLang()
  return (
    <Badge tone="demo" className={className}>
      {t('Жишээ', 'Sample')}
    </Badge>
  )
}

/** Accessible modal: focus moves in, Esc and backdrop close, focus returns to the opener. */
export function Dialog({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  size = 'md',
}: {
  open: boolean
  onClose: () => void
  title: ReactNode
  description?: ReactNode
  children?: ReactNode
  footer?: ReactNode
  size?: 'sm' | 'md' | 'lg' | 'xl'
}) {
  const ref = useRef<HTMLDivElement>(null)
  const { t } = useLang()
  useEffect(() => {
    if (!open) return
    const prev = document.activeElement as HTMLElement | null
    const el = ref.current
    const first = el?.querySelector<HTMLElement>('input,textarea,select,button:not([data-close]),[href],[tabindex]:not([tabindex="-1"])')
    ;(first || el)?.focus()
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
      if (e.key === 'Tab' && el) {
        const f = Array.from(el.querySelectorAll<HTMLElement>('input,textarea,select,button,[href],[tabindex]:not([tabindex="-1"])')).filter((x) => !x.hasAttribute('disabled'))
        if (!f.length) return
        const a = f[0]
        const z = f[f.length - 1]
        if (e.shiftKey && document.activeElement === a) {
          e.preventDefault()
          z.focus()
        } else if (!e.shiftKey && document.activeElement === z) {
          e.preventDefault()
          a.focus()
        }
      }
    }
    document.addEventListener('keydown', onKey)
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = overflow
      prev?.focus?.()
    }
  }, [open, onClose])
  if (!open) return null
  const w = { sm: 'max-w-md', md: 'max-w-xl', lg: 'max-w-3xl', xl: 'max-w-5xl' }[size]
  return createPortal(
    <div className="fixed inset-0 z-[100] flex items-end justify-center p-0 sm:items-center sm:p-4">
      <div className="absolute inset-0 bg-navy/45 backdrop-blur-[2px]" onClick={onClose} aria-hidden />
      <div ref={ref} role="dialog" aria-modal="true" aria-labelledby="dlg-title" tabIndex={-1} className={cn('relative flex max-h-[92vh] w-full flex-col overflow-hidden rounded-t-panel bg-white shadow-lift animate-pop sm:rounded-panel', w)}>
        <div className="flex items-start justify-between gap-4 border-b border-line px-5 py-4">
          <div>
            <h2 id="dlg-title" className="text-[17px] font-semibold text-ink">
              {title}
            </h2>
            {description ? <p className="mt-0.5 text-[13px] text-muted">{description}</p> : null}
          </div>
          <button data-close type="button" onClick={onClose} className="grid size-8 place-items-center rounded-chip text-muted hover:bg-canvas hover:text-ink" aria-label={t('Хаах', 'Close')}>
            <X className="size-4" />
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">{children}</div>
        {footer ? <div className="flex flex-wrap justify-end gap-2 border-t border-line bg-canvas/60 px-5 py-3">{footer}</div> : null}
      </div>
    </div>,
    document.body,
  )
}

export function Tabs<T extends string>({ tabs, value, onChange, className }: { tabs: { value: T; label: ReactNode; count?: number }[]; value: T; onChange: (v: T) => void; className?: string }) {
  return (
    <div role="tablist" className={cn('rail -mx-1 flex gap-1 overflow-x-auto overflow-y-hidden px-1 shadow-[inset_0_-1px_0_var(--color-line)]', className)}>
      {tabs.map((tb) => (
        <button
          key={tb.value}
          role="tab"
          type="button"
          aria-selected={value === tb.value}
          onClick={() => onChange(tb.value)}
          onKeyDown={(e) => {
            const i = tabs.findIndex((x) => x.value === value)
            if (e.key === 'ArrowRight') onChange(tabs[(i + 1) % tabs.length].value)
            if (e.key === 'ArrowLeft') onChange(tabs[(i - 1 + tabs.length) % tabs.length].value)
          }}
          className={cn(
            'relative flex h-10 shrink-0 items-center gap-1.5 border-b-2 px-3 text-sm font-semibold transition-colors',
            value === tb.value ? 'border-brand text-ink' : 'border-transparent text-muted hover:text-ink',
          )}
        >
          {tb.label}
          {tb.count ? <span className="rounded-full bg-sky px-1.5 text-[11px] font-bold text-royal">{tb.count}</span> : null}
        </button>
      ))}
    </div>
  )
}

export function Empty({ icon, title, children, action, className }: { icon?: ReactNode; title: ReactNode; children?: ReactNode; action?: ReactNode; className?: string }) {
  return (
    <div className={cn('flex flex-col items-center rounded-panel border border-dashed border-line-2 bg-white/60 px-6 py-10 text-center', className)}>
      {icon ? <span className="mb-3 grid size-11 place-items-center rounded-full bg-sky text-brand [&_svg]:size-5">{icon}</span> : null}
      <p className="text-[15px] font-semibold text-ink">{title}</p>
      {children ? <div className="mt-1 max-w-md text-[13.5px] leading-6 text-muted">{children}</div> : null}
      {action ? <div className="mt-4">{action}</div> : null}
    </div>
  )
}

export function PageHeader({ title, description, actions, eyebrow }: { title: ReactNode; description?: ReactNode; actions?: ReactNode; eyebrow?: ReactNode }) {
  return (
    <header className="mb-6 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
      <div className="min-w-0">
        {eyebrow ? <div className="mb-1.5 text-[13px] font-semibold text-brand">{eyebrow}</div> : null}
        <h1 className="font-display text-[30px] leading-[1.15] tracking-[-0.015em] text-ink md:text-[34px]">{title}</h1>
        {description ? <p className="mt-2 max-w-2xl text-[15px] leading-6 text-muted">{description}</p> : null}
      </div>
      {actions ? <div className="flex shrink-0 flex-wrap gap-2">{actions}</div> : null}
    </header>
  )
}

export function Progress({ value, className, tone = 'brand' }: { value: number; className?: string; tone?: 'brand' | 'leaf' | 'warn' | 'must' }) {
  const c = { brand: 'bg-brand', leaf: 'bg-leaf', warn: 'bg-[#e0a030]', must: 'bg-must' }[tone]
  return (
    <div className={cn('h-2 overflow-hidden rounded-full bg-line', className)} role="progressbar" aria-valuenow={Math.round(value)} aria-valuemin={0} aria-valuemax={100}>
      <div className={cn('h-full rounded-full transition-[width] duration-500', c)} style={{ width: `${Math.max(0, Math.min(100, value))}%` }} />
    </div>
  )
}

export function Stat({ label, value, hint, icon }: { label: ReactNode; value: ReactNode; hint?: ReactNode; icon?: ReactNode }) {
  return (
    <div className="rounded-panel border border-line bg-white p-4 shadow-soft">
      <div className="flex items-center gap-2 text-[12.5px] font-semibold text-muted [&_svg]:size-4 [&_svg]:text-brand">
        {icon}
        {label}
      </div>
      <div className="mt-1.5 text-[26px] font-semibold tabular-nums tracking-tight text-ink">{value}</div>
      {hint ? <div className="mt-0.5 text-[12.5px] text-muted">{hint}</div> : null}
    </div>
  )
}

/** Live-updating countdown text. */
export function useNow(intervalMs = 30_000) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), intervalMs)
    return () => clearInterval(id)
  }, [intervalMs])
  return now
}

export function Loading({ label }: { label?: string }) {
  const { t } = useLang()
  return (
    <div className="grid min-h-[30vh] place-items-center" role="status" aria-live="polite">
      <div className="flex items-center gap-3 text-sm text-muted">
        <span className="size-5 animate-spin rounded-full border-2 border-sky-2 border-t-brand" aria-hidden />
        {label || t('Ачаалж байна…', 'Loading…')}
      </div>
    </div>
  )
}
