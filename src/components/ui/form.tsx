import { forwardRef, useId, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react'
import { Check } from 'lucide-react'
import { cn } from '@/lib/utils'

const field =
  'w-full rounded-item border border-line-2/80 bg-white px-3 text-sm text-ink placeholder:text-muted/80 transition-[border,box-shadow] focus:border-accent focus:outline-none focus:ring-4 focus:ring-accent/15 disabled:bg-canvas disabled:text-muted aria-[invalid=true]:border-must'

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(function Input({ className, ...rest }, ref) {
  return <input ref={ref} className={cn(field, 'h-10', className)} {...rest} />
})

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(function Textarea({ className, rows = 4, ...rest }, ref) {
  return <textarea ref={ref} rows={rows} className={cn(field, 'py-2.5 leading-6', className)} {...rest} />
})

export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement>>(function Select({ className, children, ...rest }, ref) {
  return (
    <select ref={ref} className={cn(field, 'h-10 appearance-none bg-[url("data:image/svg+xml,%3Csvg xmlns=%27http://www.w3.org/2000/svg%27 viewBox=%270 0 24 24%27 fill=%27none%27 stroke=%27%2364748b%27 stroke-width=%272%27%3E%3Cpath d=%27m6 9 6 6 6-6%27/%3E%3C/svg%3E")] bg-[length:16px] bg-[right_10px_center] bg-no-repeat pr-9', className)} {...rest}>
      {children}
    </select>
  )
})

/** Label + control + hint/error, wired together for screen readers. */
export function Field({
  label,
  hint,
  error,
  children,
  className,
  required,
}: {
  label: ReactNode
  hint?: ReactNode
  error?: ReactNode
  children: (id: string, describedBy: string | undefined) => ReactNode
  className?: string
  required?: boolean
}) {
  const id = useId()
  const descId = hint || error ? id + '-d' : undefined
  return (
    <div className={cn('grid gap-1.5', className)}>
      <label htmlFor={id} className="text-[13px] font-semibold text-ink-2">
        {label}
        {required ? <span className="ml-0.5 text-must" aria-hidden>*</span> : null}
      </label>
      {children(id, descId)}
      {error ? (
        <p id={descId} className="text-[12.5px] font-medium text-must" role="alert">
          {error}
        </p>
      ) : hint ? (
        <p id={descId} className="text-[12.5px] text-muted">
          {hint}
        </p>
      ) : null}
    </div>
  )
}

export function Switch({ checked, onChange, label, description, disabled }: { checked: boolean; onChange: (v: boolean) => void; label: ReactNode; description?: ReactNode; disabled?: boolean }) {
  const id = useId()
  return (
    <div className="flex items-start justify-between gap-4 py-2">
      <label htmlFor={id} className="min-w-0 cursor-pointer">
        <span className="block text-sm font-semibold text-ink">{label}</span>
        {description ? <span className="mt-0.5 block text-[13px] leading-5 text-muted">{description}</span> : null}
      </label>
      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={cn('relative mt-0.5 inline-flex h-6 w-11 shrink-0 rounded-full transition-colors disabled:opacity-50', checked ? 'bg-brand' : 'bg-line-2')}
      >
        <span className={cn('absolute top-0.5 size-5 rounded-full bg-white shadow transition-transform', checked ? 'translate-x-[22px]' : 'translate-x-0.5')} />
      </button>
    </div>
  )
}

export function Checkbox({ checked, onChange, label, className }: { checked: boolean; onChange: (v: boolean) => void; label: ReactNode; className?: string }) {
  return (
    <label className={cn('flex cursor-pointer items-start gap-2.5 text-sm text-ink-2', className)}>
      <input type="checkbox" className="peer sr-only" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      <span className="mt-0.5 grid size-[18px] shrink-0 place-items-center rounded-[5px] border border-line-2 bg-white text-white peer-checked:border-brand peer-checked:bg-brand peer-focus-visible:ring-2 peer-focus-visible:ring-accent">
        <Check className="size-3" strokeWidth={3.5} aria-hidden />
      </span>
      <span className="leading-5">{label}</span>
    </label>
  )
}

/** Multi-select as toggle chips (skills, interests, audience). */
export function ChipSelect<T extends string | number>({
  options,
  value,
  onChange,
  label,
  render,
  max,
  legend,
}: {
  options: readonly T[]
  value: T[]
  onChange: (v: T[]) => void
  label?: string
  render?: (o: T) => ReactNode
  max?: number
  /** visible caption above the chips */
  legend?: ReactNode
}) {
  const chips = (
    <div role="group" aria-label={label} className="flex flex-wrap gap-1.5">
      {options.map((o) => {
        const on = value.includes(o)
        const blocked = !on && max != null && value.length >= max
        return (
          <button
            key={String(o)}
            type="button"
            aria-pressed={on}
            disabled={blocked}
            onClick={() => onChange(on ? value.filter((x) => x !== o) : [...value, o])}
            className={cn(
              'h-8 rounded-full border px-3 text-[13px] font-medium transition-colors disabled:opacity-40',
              on ? 'border-brand bg-brand text-white' : 'border-line bg-white text-ink-2 hover:border-line-2',
            )}
          >
            {render ? render(o) : String(o)}
          </button>
        )
      })}
    </div>
  )
  if (!legend) return chips
  return (
    <div className="grid gap-1.5">
      <p className="text-[13px] font-semibold text-ink-2">{legend}</p>
      {chips}
    </div>
  )
}

/** Segmented single choice. */
export function Segmented<T extends string>({ options, value, onChange, label }: { options: { value: T; label: ReactNode }[]; value: T; onChange: (v: T) => void; label: string }) {
  return (
    <div role="radiogroup" aria-label={label} className="inline-flex flex-wrap gap-1 rounded-item bg-canvas p-1 ring-1 ring-line">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          role="radio"
          aria-checked={value === o.value}
          onClick={() => onChange(o.value)}
          className={cn('h-8 rounded-[9px] px-3 text-[13px] font-semibold transition-colors', value === o.value ? 'bg-white text-ink shadow-soft' : 'text-muted hover:text-ink')}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}
