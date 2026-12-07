import { memo, useMemo } from 'react'
import { cn } from '@/lib/utils'
import { CHARACTER_CSS, renderCharacterSVG, type Motion, type RenderOptions } from './svg'
import type { CharacterConfig } from './types'

/* One shared stylesheet for every inline character on the page. */
let injected = false
function ensureStyles() {
  if (injected || typeof document === 'undefined') return
  injected = true
  const el = document.createElement('style')
  el.dataset.chx = '1'
  el.textContent = CHARACTER_CSS
  document.head.appendChild(el)
}

export interface CharacterRendererProps {
  config: CharacterConfig | unknown
  motion?: Motion
  pose?: RenderOptions['pose']
  crop?: RenderOptions['crop']
  title?: string
  className?: string
}

/** The single renderer used by the crowd, feed, dashboard, profile and editor. */
export const CharacterRenderer = memo(function CharacterRenderer({ config, motion = 'none', pose, crop = 'full', title, className }: CharacterRendererProps) {
  ensureStyles()
  const svg = useMemo(() => renderCharacterSVG(config, { motion, pose, crop, title }), [config, motion, pose, crop, title])
  return <span className={cn('block [&>svg]:h-full [&>svg]:w-full', className)} dangerouslySetInnerHTML={{ __html: svg }} />
})

/** Head-and-shoulders badge used next to posts, comments and menus. */
export function CharacterBust({ config, className, ring }: { config: unknown; className?: string; ring?: boolean }) {
  return (
    <span
      className={cn(
        'inline-block shrink-0 overflow-hidden rounded-full bg-sky',
        ring && 'ring-2 ring-white shadow-[0_0_0_3px_rgba(0,82,204,.35)]',
        className,
      )}
    >
      <CharacterRenderer config={config} crop="bust" className="h-full w-full" />
    </span>
  )
}

export function NicknameLabel({ nickname, highlight, className }: { nickname: string; highlight?: boolean; className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex max-w-[14ch] items-center truncate rounded-full border px-2 py-0.5 text-[11px] font-semibold leading-4',
        highlight ? 'border-brand bg-brand text-white' : 'border-line bg-white/95 text-ink',
        className,
      )}
    >
      @{nickname}
    </span>
  )
}

/** Large preview with nickname tag and floor, used in the creator and onboarding. */
export function CharacterPreview({
  config,
  nickname,
  motion = 'idle',
  className,
}: {
  config: CharacterConfig
  nickname?: string
  motion?: Motion
  className?: string
}) {
  return (
    <div className={cn('relative flex flex-col items-center', className)}>
      {nickname ? (
        <div className="mb-1 animate-pop" key={nickname}>
          <NicknameLabel nickname={nickname} highlight className="max-w-[22ch] px-3 py-1 text-sm" />
        </div>
      ) : null}
      <CharacterRenderer config={config} motion={motion} className="aspect-[220/360] h-full max-h-full" title={nickname ? '@' + nickname : 'Character'} />
    </div>
  )
}

/** Plays a short animation (walk → wave → idle) for "Preview animation". */
export function CharacterAnimation({ config, sequence, className }: { config: CharacterConfig; sequence: 'walk' | 'wave' | 'idle'; className?: string }) {
  const pose = sequence === 'walk' ? 'walking' : sequence === 'wave' ? 'waving' : undefined
  return <CharacterRenderer config={config} motion={sequence} pose={pose} className={className} />
}
