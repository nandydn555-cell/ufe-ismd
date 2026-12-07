import { useCallback, useEffect, useReducer, useRef, useState } from 'react'
import { ArrowRight, Dices, Play, Redo2, RotateCcw, Save, Undo2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useLang } from '@/lib/i18n'
import { Button } from '@/components/ui/button'
import { CharacterPreview } from './CharacterRenderer'
import { CATEGORIES, CharacterCustomizationPanel } from './CharacterCustomizationPanel'
import type { Motion } from './svg'
import { DEFAULT_CHARACTER, normalizeCharacter, randomCharacter, type CharacterConfig } from './types'

/* The character studio: categories left, live preview centre, options right,
   controls along the bottom. On phones the categories become tabs and the
   save button sticks to the bottom of the screen. */

interface Hist { past: CharacterConfig[]; present: CharacterConfig; future: CharacterConfig[] }
type Act = { type: 'set'; patch: Partial<CharacterConfig> } | { type: 'replace'; config: CharacterConfig } | { type: 'undo' } | { type: 'redo' }

function reducer(s: Hist, a: Act): Hist {
  switch (a.type) {
    case 'set': {
      const next = { ...s.present, ...a.patch }
      // a prop in the hands and the "laptop" pose would overlap: keep them exclusive
      if (a.patch.prop && a.patch.prop !== 'none' && next.pose === 'laptop') next.pose = 'standing'
      if (a.patch.pose === 'laptop') next.prop = 'none'
      if (JSON.stringify(next) === JSON.stringify(s.present)) return s
      return { past: [...s.past.slice(-49), s.present], present: next, future: [] }
    }
    case 'replace':
      return { past: [...s.past.slice(-49), s.present], present: a.config, future: [] }
    case 'undo':
      if (!s.past.length) return s
      return { past: s.past.slice(0, -1), present: s.past[s.past.length - 1], future: [s.present, ...s.future] }
    case 'redo':
      if (!s.future.length) return s
      return { past: [...s.past, s.present], present: s.future[0], future: s.future.slice(1) }
  }
}

export interface CharacterCreatorProps {
  initial?: CharacterConfig
  nickname?: string
  onSave: (config: CharacterConfig) => Promise<unknown> | void
  /** Shown during registration: saves, then moves on. */
  onContinue?: (config: CharacterConfig) => void
  saveLabel?: string
  className?: string
}

export function CharacterCreator({ initial, nickname, onSave, onContinue, saveLabel, className }: CharacterCreatorProps) {
  const { t, lang } = useLang()
  const start = useRef(normalizeCharacter(initial ?? DEFAULT_CHARACTER))
  const [h, dispatch] = useReducer(reducer, { past: [], present: start.current, future: [] })
  const [cat, setCat] = useState(CATEGORIES[0].key)
  const [motion, setMotion] = useState<Motion>('idle')
  const [saving, setSaving] = useState(false)
  const [savedAt, setSavedAt] = useState<CharacterConfig | null>(start.current)
  const timers = useRef<number[]>([])
  const config = h.present
  const dirty = JSON.stringify(savedAt) !== JSON.stringify(config)
  const category = CATEGORIES.find((c) => c.key === cat)!

  const set = useCallback((patch: Partial<CharacterConfig>) => dispatch({ type: 'set', patch }), [])

  // Ctrl/Cmd+Z, Ctrl+Shift+Z and Ctrl+Y — but never while typing in a field
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return
      if (!(e.ctrlKey || e.metaKey)) return
      const k = e.key.toLowerCase()
      if (k === 'z' && !e.shiftKey) {
        e.preventDefault()
        dispatch({ type: 'undo' })
      } else if ((k === 'z' && e.shiftKey) || k === 'y') {
        e.preventDefault()
        dispatch({ type: 'redo' })
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  useEffect(() => () => timers.current.forEach(clearTimeout), [])

  const playPreview = () => {
    timers.current.forEach(clearTimeout)
    setMotion('walk')
    timers.current = [window.setTimeout(() => setMotion('wave'), 1900), window.setTimeout(() => setMotion('idle'), 3900)]
  }

  const save = async () => {
    setSaving(true)
    try {
      await onSave(config)
      setSavedAt(config)
      return true
    } catch {
      return false
    } finally {
      setSaving(false)
    }
  }

  const controls = (
    <div className="flex flex-wrap items-center gap-2">
      <Button variant="secondary" size="sm" onClick={() => dispatch({ type: 'replace', config: randomCharacter() })}>
        <Dices aria-hidden /> {t('Санамсаргүй', 'Randomize')}
      </Button>
      <Button variant="secondary" size="sm" onClick={() => dispatch({ type: 'replace', config: start.current })} disabled={JSON.stringify(config) === JSON.stringify(start.current)}>
        <RotateCcw aria-hidden /> {t('Анхны байдал', 'Reset')}
      </Button>
      <span className="mx-1 hidden h-5 w-px bg-line sm:block" aria-hidden />
      <Button variant="ghost" size="sm" onClick={() => dispatch({ type: 'undo' })} disabled={!h.past.length} title="Ctrl+Z">
        <Undo2 aria-hidden /> {t('Буцаах', 'Undo')}
      </Button>
      <Button variant="ghost" size="sm" onClick={() => dispatch({ type: 'redo' })} disabled={!h.future.length} title="Ctrl+Shift+Z">
        <Redo2 aria-hidden /> {t('Дахих', 'Redo')}
      </Button>
      <Button variant="soft" size="sm" onClick={playPreview}>
        <Play aria-hidden /> {t('Хөдөлгөөн үзэх', 'Preview animation')}
      </Button>
    </div>
  )

  const saveButtons = (
    <div className="flex items-center gap-2">
      <span className="hidden text-[12.5px] text-muted sm:inline" aria-live="polite">
        {dirty ? t('Хадгалаагүй өөрчлөлт байна', 'Unsaved changes') : t('Хадгалсан', 'Saved')}
      </span>
      {onContinue ? (
        <Button
          size="md"
          onClick={async () => {
            if (await save()) onContinue(config)
          }}
          loading={saving}
        >
          {t('Бүртгэлээ үргэлжлүүлэх', 'Continue registration')} <ArrowRight aria-hidden />
        </Button>
      ) : (
        <Button size="md" onClick={save} loading={saving} disabled={!dirty}>
          <Save aria-hidden /> {saveLabel || t('Хадгалах', 'Save')}
        </Button>
      )}
    </div>
  )

  return (
    <div className={cn('overflow-hidden rounded-panel border border-line bg-white shadow-soft', className)}>
      {/* phones: category tabs */}
      <div className="rail flex gap-1 overflow-x-auto border-b border-line px-3 py-2 lg:hidden" role="tablist" aria-label={t('Ангилал', 'Categories')}>
        {CATEGORIES.map((c) => (
          <button
            key={c.key}
            role="tab"
            type="button"
            aria-selected={cat === c.key}
            onClick={() => setCat(c.key)}
            className={cn('h-9 shrink-0 rounded-full px-3.5 text-[13px] font-semibold', cat === c.key ? 'bg-navy text-white' : 'text-ink-2 hover:bg-canvas')}
          >
            {lang === 'en' ? c.en : c.mn}
          </button>
        ))}
      </div>

      <div className="grid lg:grid-cols-[180px_minmax(0,1fr)_minmax(320px,400px)]">
        {/* desktop: categories */}
        <nav className="hidden border-r border-line bg-canvas/50 p-3 lg:block" aria-label={t('Ангилал', 'Categories')}>
          <ul className="grid gap-1" role="tablist" aria-orientation="vertical">
            {CATEGORIES.map((c) => (
              <li key={c.key}>
                <button
                  role="tab"
                  type="button"
                  aria-selected={cat === c.key}
                  onClick={() => setCat(c.key)}
                  className={cn('flex h-10 w-full items-center rounded-item px-3 text-left text-sm font-semibold transition-colors', cat === c.key ? 'bg-white text-ink shadow-soft ring-1 ring-line' : 'text-muted hover:text-ink')}
                >
                  {lang === 'en' ? c.en : c.mn}
                </button>
              </li>
            ))}
          </ul>
        </nav>

        {/* preview */}
        <div className="relative flex min-h-[300px] items-end justify-center overflow-hidden bg-[radial-gradient(120%_80%_at_50%_0%,#ffffff_0%,#eaf3ff_70%,#d6e7ff_100%)] px-4 pb-6 pt-6 lg:min-h-[520px]">
          <div className="absolute inset-x-[18%] bottom-5 h-5 rounded-[50%] bg-navy/10 blur-[2px]" aria-hidden />
          <CharacterPreview config={config} nickname={nickname || undefined} motion={motion} className="relative h-[270px] lg:h-[440px]" />
        </div>

        {/* options */}
        <div className="max-h-none border-t border-line p-4 lg:max-h-[560px] lg:overflow-y-auto lg:border-l lg:border-t-0 lg:p-5" role="tabpanel" aria-label={lang === 'en' ? category.en : category.mn}>
          <CharacterCustomizationPanel category={category} config={config} onChange={set} />
        </div>
      </div>

      {/* controls */}
      <div className="sticky bottom-0 z-10 flex flex-col gap-3 border-t border-line bg-white/95 px-4 py-3 backdrop-blur sm:flex-row sm:items-center sm:justify-between">
        {controls}
        {saveButtons}
      </div>
    </div>
  )
}
