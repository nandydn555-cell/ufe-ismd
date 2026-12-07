import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react'
import { CheckCircle2, CircleExclamationPoint, Info, X } from 'lucide-react'
import { cn } from '@/lib/utils'

type Kind = 'success' | 'error' | 'info'
interface T { id: number; kind: Kind; title: string; body?: string }
interface Ctx {
  toast: (title: string, opts?: { kind?: Kind; body?: string }) => void
  /** Runs an action, shows its error as a toast, and a success message if given. */
  run: <R>(fn: () => Promise<R>, success?: string) => Promise<R | undefined>
}

const ToastCtx = createContext<Ctx>({ toast: () => {}, run: async (fn) => fn() })

let seq = 0
export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<T[]>([])
  const dismiss = useCallback((id: number) => setItems((x) => x.filter((i) => i.id !== id)), [])
  const toast = useCallback<Ctx['toast']>(
    (title, opts) => {
      const id = ++seq
      setItems((x) => [...x.slice(-3), { id, title, kind: opts?.kind ?? 'success', body: opts?.body }])
      window.setTimeout(() => dismiss(id), opts?.kind === 'error' ? 7000 : 4200)
    },
    [dismiss],
  )
  const run = useCallback<Ctx['run']>(
    async (fn, success) => {
      try {
        const r = await fn()
        if (success) toast(success)
        return r
      } catch (e) {
        toast(e instanceof Error ? e.message : String(e), { kind: 'error' })
        return undefined
      }
    },
    [toast],
  )
  const value = useMemo(() => ({ toast, run }), [toast, run])
  return (
    <ToastCtx.Provider value={value}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 bottom-20 z-[120] flex flex-col items-center gap-2 px-4 md:bottom-6 md:items-end md:pr-6" aria-live="polite">
        {items.map((i) => {
          const Icon = i.kind === 'error' ? CircleExclamationPoint : i.kind === 'info' ? Info : CheckCircle2
          return (
            <div
              key={i.id}
              role={i.kind === 'error' ? 'alert' : 'status'}
              className={cn('pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-item border bg-white px-4 py-3 shadow-lift animate-rise', i.kind === 'error' ? 'border-[#f7c6cf]' : 'border-line')}
            >
              <Icon className={cn('mt-0.5 size-[18px] shrink-0', i.kind === 'error' ? 'text-must' : i.kind === 'info' ? 'text-brand' : 'text-leaf')} aria-hidden />
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold leading-5 text-ink">{i.title}</p>
                {i.body ? <p className="mt-0.5 text-[13px] leading-5 text-muted">{i.body}</p> : null}
              </div>
              <button type="button" onClick={() => dismiss(i.id)} className="text-muted hover:text-ink" aria-label="Dismiss">
                <X className="size-4" />
              </button>
            </div>
          )
        })}
      </div>
    </ToastCtx.Provider>
  )
}

export const useToast = () => useContext(ToastCtx)
