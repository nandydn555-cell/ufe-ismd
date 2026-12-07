import { useLang } from '@/lib/i18n'
import { cn } from '@/lib/utils'

export function LangSwitch({ className }: { className?: string }) {
  const { lang, setLang } = useLang()
  return (
    <div role="group" aria-label="Хэл / Language" className={cn('inline-flex h-8 items-center rounded-chip bg-canvas p-0.5 ring-1 ring-line', className)}>
      {(['mn', 'en'] as const).map((l) => (
        <button
          key={l}
          type="button"
          aria-pressed={lang === l}
          onClick={() => setLang(l)}
          className={cn('h-7 rounded-[6px] px-2 text-[12px] font-bold uppercase', lang === l ? 'bg-white text-ink shadow-soft' : 'text-muted hover:text-ink')}
        >
          {l === 'mn' ? 'МН' : 'EN'}
        </button>
      ))}
    </div>
  )
}
