import { useState } from 'react'
import { cn } from '@/lib/utils'

/* The official ISMD logo is never redrawn here. Drop the department's file at
   public/assets/ismd-logo.svg (or .png) and every surface picks it up. Until
   then a plain text wordmark stands in — clearly not a logo. */

const SOURCES = ['/assets/ismd-logo.svg', '/assets/ismd-logo.png']

export function Logo({ className, tone = 'dark', showText = true }: { className?: string; tone?: 'dark' | 'light'; showText?: boolean }) {
  const [i, setI] = useState(0)
  const failed = i >= SOURCES.length
  return (
    <span className={cn('inline-flex items-center gap-2.5', className)}>
      {!failed ? (
        <img src={SOURCES[i]} alt="ISMD" className="h-8 w-auto" onError={() => setI((n) => n + 1)} />
      ) : (
        <span
          className={cn(
            'grid h-8 place-items-center rounded-[9px] px-2 text-[13px] font-extrabold tracking-[0.08em]',
            tone === 'dark' ? 'bg-navy text-white' : 'bg-white text-navy',
          )}
          aria-label="ISMD"
        >
          ISMD
        </span>
      )}
      {showText ? (
        <span className={cn('text-[15px] font-semibold leading-tight tracking-[-0.01em]', tone === 'dark' ? 'text-ink' : 'text-white')}>
          Student Hub
        </span>
      ) : null}
    </span>
  )
}
