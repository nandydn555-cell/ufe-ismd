import { cn } from '@/lib/utils'

/* Hand-drawn style pot plants, six varieties. Health tints the leaves:
   healthy → full green, thirsty → paler and drooping, neglected → brown. */

const LEAF = { healthy: ['#3f9a6e', '#2e7d5b'], thirsty: ['#8fbf6a', '#6f9e52'], neglected: ['#b39b62', '#8c7442'] } as const
export type PlantState = keyof typeof LEAF

export function PlantArt({ variant, state = 'healthy', className, title }: { variant: number; state?: PlantState; className?: string; title?: string }) {
  const [a, b] = LEAF[state]
  const droop = state === 'healthy' ? 0 : state === 'thirsty' ? 6 : 12
  const pot = ['#c96f4a', '#0052cc', '#f2b33d', '#e9e4da', '#334155', '#7c5cd6'][variant % 6]
  const ink = '#1f2937'
  const v = variant % 6
  const leaves =
    v === 0
      ? // monstera-ish
        `<path d="M60 70 C40 ${50 + droop} 22 ${52 + droop} 18 ${36 + droop} C34 ${30 + droop} 52 40 60 70Z" fill="${a}" stroke="${ink}" stroke-width="2.4"/><path d="M60 70 C78 ${46 + droop} 98 ${46 + droop} 102 ${30 + droop} C84 ${24 + droop} 66 36 60 70Z" fill="${b}" stroke="${ink}" stroke-width="2.4"/><path d="M60 72 C56 46 60 26 64 12 C70 30 68 52 60 72Z" fill="${a}" stroke="${ink}" stroke-width="2.4"/>`
      : v === 1
        ? // cactus
          `<rect x="50" y="22" width="20" height="54" rx="10" fill="${a}" stroke="${ink}" stroke-width="2.4"/><path d="M50 52 H40 a8 8 0 0 1 -8 -8 V36" fill="none" stroke="${ink}" stroke-width="10" stroke-linecap="round"/><path d="M50 52 H40 a8 8 0 0 1 -8 -8 V36" fill="none" stroke="${b}" stroke-width="5.6" stroke-linecap="round"/><path d="M70 44 H80 a7 7 0 0 0 7 -7 V30" fill="none" stroke="${ink}" stroke-width="10" stroke-linecap="round"/><path d="M70 44 H80 a7 7 0 0 0 7 -7 V30" fill="none" stroke="${b}" stroke-width="5.6" stroke-linecap="round"/><circle cx="60" cy="20" r="4" fill="#f28cb1" stroke="${ink}" stroke-width="2"/>`
        : v === 2
          ? // snake plant
            `<path d="M48 76 C44 50 46 30 50 ${14 + droop} C56 32 56 52 54 76Z" fill="${a}" stroke="${ink}" stroke-width="2.4"/><path d="M58 76 C58 48 60 24 64 ${8 + droop} C70 28 68 52 64 76Z" fill="${b}" stroke="${ink}" stroke-width="2.4"/><path d="M68 76 C70 54 74 36 80 ${22 + droop} C82 40 78 58 74 76Z" fill="${a}" stroke="${ink}" stroke-width="2.4"/>`
            : v === 3
              ? // round-leaf pilea
                `<path d="M60 76 V40 M60 56 L42 ${44 + droop} M60 50 L80 ${38 + droop} M60 40 L52 ${24 + droop / 2}" stroke="${ink}" stroke-width="2.4" fill="none"/><circle cx="38" cy="${42 + droop}" r="11" fill="${a}" stroke="${ink}" stroke-width="2.4"/><circle cx="84" cy="${36 + droop}" r="12" fill="${b}" stroke="${ink}" stroke-width="2.4"/><circle cx="50" cy="${20 + droop / 2}" r="10" fill="${b}" stroke="${ink}" stroke-width="2.4"/><circle cx="66" cy="30" r="9" fill="${a}" stroke="${ink}" stroke-width="2.4"/>`
              : v === 4
                ? // fern
                  Array.from({ length: 5 }, (_, i) => {
                    const ang = -70 + i * 35
                    const r = (ang * Math.PI) / 180
                    const x = 60 + Math.sin(r) * 40
                    const y = 74 - Math.cos(r) * 52 + droop * (Math.abs(ang) / 70)
                    return `<path d="M60 74 Q${(60 + x) / 2} ${y - 6} ${x} ${y}" stroke="${i % 2 ? b : a}" stroke-width="9" fill="none" stroke-linecap="round"/><path d="M60 74 Q${(60 + x) / 2} ${y - 6} ${x} ${y}" stroke="${ink}" stroke-width="1.6" fill="none" stroke-linecap="round" opacity=".55"/>`
                  }).join('')
                : // tulip-ish flowering plant
                  `<path d="M60 76 V30" stroke="${ink}" stroke-width="2.6"/><path d="M60 64 C44 ${58 + droop} 38 ${48 + droop} 40 ${40 + droop} C50 42 58 52 60 64Z" fill="${a}" stroke="${ink}" stroke-width="2.4"/><path d="M60 58 C76 ${52 + droop} 82 ${42 + droop} 80 ${34 + droop} C70 36 62 46 60 58Z" fill="${b}" stroke="${ink}" stroke-width="2.4"/><path d="M50 30 C50 16 70 16 70 30 C66 26 64 32 60 26 C56 32 54 26 50 30Z" fill="${state === 'neglected' ? '#b39b62' : '#e25555'}" stroke="${ink}" stroke-width="2.4"/>`
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><ellipse cx="60" cy="114" rx="32" ry="4" fill="#0f172a" opacity=".1"/>${leaves}<path d="M36 76 H84 L78 112 H42 Z" fill="${pot}" stroke="${ink}" stroke-width="2.6" stroke-linejoin="round"/><rect x="32" y="72" width="56" height="10" rx="3" fill="${pot}" stroke="${ink}" stroke-width="2.6"/></svg>`
  return <span role="img" aria-label={title || 'plant'} className={cn('block [&>svg]:h-full [&>svg]:w-full', className)} dangerouslySetInnerHTML={{ __html: svg }} />
}
