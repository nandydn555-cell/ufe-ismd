import { useId } from 'react'
import { Check, Pipette } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useLang } from '@/lib/i18n'

/** Swatches plus a free colour ("Өнгө сонгох") through the native picker. */
export function CharacterColorPicker({ label, value, swatches, onChange }: { label: string; value: string; swatches: string[]; onChange: (hex: string) => void }) {
  const { t } = useLang()
  const id = useId()
  const custom = !swatches.some((s) => s.toLowerCase() === value.toLowerCase())
  return (
    <div role="radiogroup" aria-label={label} className="flex flex-wrap items-center gap-2">
      {swatches.map((c) => {
        const on = c.toLowerCase() === value.toLowerCase()
        return (
          <button
            key={c}
            type="button"
            role="radio"
            aria-checked={on}
            aria-label={c}
            onClick={() => onChange(c)}
            className={cn('grid size-8 place-items-center rounded-full ring-1 ring-black/10 transition-transform hover:scale-110', on && 'ring-2 ring-brand ring-offset-2')}
            style={{ background: c }}
          >
            {on ? <Check className={cn('size-3.5', isLight(c) ? 'text-ink' : 'text-white')} strokeWidth={3} aria-hidden /> : null}
          </button>
        )
      })}
      <label
        htmlFor={id}
        className={cn(
          'relative inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-full border border-line bg-white pl-1 pr-3 text-[12.5px] font-semibold text-ink-2 hover:border-line-2 focus-within:ring-2 focus-within:ring-accent',
          custom && 'border-brand',
        )}
      >
        <span className="grid size-6 place-items-center rounded-full ring-1 ring-black/10" style={{ background: value }}>
          <Pipette className={cn('size-3', isLight(value) ? 'text-ink' : 'text-white')} aria-hidden />
        </span>
        {t('Өнгө сонгох', 'Choose colour')}
        <input id={id} type="color" value={value} onChange={(e) => onChange(e.target.value)} className="absolute inset-0 cursor-pointer opacity-0" aria-label={`${label} — ${t('өөр өнгө', 'custom colour')}`} />
      </label>
    </div>
  )
}

function isLight(hex: string) {
  const n = parseInt(hex.slice(1), 16)
  const r = (n >> 16) & 255
  const g = (n >> 8) & 255
  const b = n & 255
  return r * 0.299 + g * 0.587 + b * 0.114 > 170
}
