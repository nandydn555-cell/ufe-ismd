import { useRef, type KeyboardEvent, type ReactNode } from 'react'
import { cn } from '@/lib/utils'
import { useLang } from '@/lib/i18n'
import { characterDataUrl } from './svg'
import { CharacterColorPicker } from './CharacterColorPicker'
import {
  BODY, BOTTOM, BROWS, CLOTH_COLORS, EXPRESSION, EYES, FACE, FACIAL_HAIR, GLASSES, HAIR, HAIR_COLORS, HEADWEAR, MOUTH, NOSE,
  OPTION_LABELS, POSE, PROP, SHOES, SKIN_TONES, TOP, type CharacterConfig,
} from './types'

/* What can be changed, grouped the way students think about it. */

type EnumField = 'body' | 'face' | 'eyes' | 'brows' | 'nose' | 'mouth' | 'expression' | 'facialHair' | 'hair' | 'top' | 'bottom' | 'shoes' | 'glasses' | 'headwear' | 'prop' | 'pose'
type ColorField = 'skin' | 'hairColor' | 'topColor' | 'bottomColor' | 'shoeColor' | 'accentColor'
type BoolField = 'earrings' | 'backpack'

export type Item =
  | { kind: 'enum'; field: EnumField; options: readonly string[]; crop: 'bust' | 'full' }
  | { kind: 'color'; field: ColorField; swatches: string[] }
  | { kind: 'bool'; field: BoolField }

export interface Category { key: string; mn: string; en: string; items: Item[] }

const E = (field: EnumField, options: readonly string[], crop: 'bust' | 'full' = 'bust'): Item => ({ kind: 'enum', field, options, crop })
const C = (field: ColorField, swatches: string[]): Item => ({ kind: 'color', field, swatches })

export const CATEGORIES: Category[] = [
  { key: 'body', mn: 'Бие', en: 'Body', items: [C('skin', SKIN_TONES), E('body', BODY, 'full')] },
  { key: 'face', mn: 'Нүүр', en: 'Face', items: [E('face', FACE), E('expression', EXPRESSION), E('eyes', EYES), E('brows', BROWS), E('nose', NOSE), E('mouth', MOUTH), E('facialHair', FACIAL_HAIR)] },
  { key: 'hair', mn: 'Үс', en: 'Hair', items: [E('hair', HAIR), C('hairColor', HAIR_COLORS)] },
  { key: 'outfit', mn: 'Хувцас', en: 'Outfit', items: [E('top', TOP, 'full'), C('topColor', CLOTH_COLORS), E('bottom', BOTTOM, 'full'), C('bottomColor', CLOTH_COLORS), E('shoes', SHOES, 'full'), C('shoeColor', CLOTH_COLORS)] },
  { key: 'extras', mn: 'Нэмэлт', en: 'Accessories', items: [E('glasses', GLASSES), E('headwear', HEADWEAR), { kind: 'bool', field: 'earrings' }, { kind: 'bool', field: 'backpack' }, C('accentColor', CLOTH_COLORS)] },
  { key: 'pose', mn: 'Байрлал', en: 'Pose & props', items: [E('pose', POSE, 'full'), E('prop', PROP, 'full')] },
]

export const FIELD_L: Record<string, [string, string]> = {
  body: ['Биеийн хэлбэр', 'Body shape'], skin: ['Арьсны өнгө', 'Skin tone'], face: ['Нүүрний хэлбэр', 'Face shape'], eyes: ['Нүд', 'Eyes'],
  brows: ['Хөмсөг', 'Eyebrows'], nose: ['Хамар', 'Nose'], mouth: ['Ам', 'Mouth'], expression: ['Илэрхийлэл', 'Expression'], facialHair: ['Сахал', 'Facial hair'],
  hair: ['Үсний засалт', 'Hairstyle'], hairColor: ['Үсний өнгө', 'Hair colour'], top: ['Дээд хувцас', 'Top'], topColor: ['Дээд хувцасны өнгө', 'Top colour'],
  bottom: ['Доод хувцас', 'Bottom'], bottomColor: ['Доод хувцасны өнгө', 'Bottom colour'], shoes: ['Гутал', 'Shoes'], shoeColor: ['Гутлын өнгө', 'Shoe colour'],
  glasses: ['Нүдний шил', 'Glasses'], headwear: ['Малгай, чихэвч', 'Headwear'], earrings: ['Ээмэг', 'Earrings'], backpack: ['Үүргэвч', 'Backpack'],
  accentColor: ['Нэмэлт өнгө', 'Accent colour'], prop: ['Гартаа барих', 'Holding'], pose: ['Байрлал', 'Pose'],
}

export function optionLabel(field: string, opt: string, lang: 'mn' | 'en') {
  if (field === 'pose' && opt === 'laptop') return lang === 'en' ? 'Typing on laptop' : 'Компьютер дээр'
  const l = OPTION_LABELS[opt]
  return l ? l[lang] : opt
}

/** The option panel for one category. Each choice is shown on the student's own character. */
export function CharacterCustomizationPanel({ category, config, onChange }: { category: Category; config: CharacterConfig; onChange: (patch: Partial<CharacterConfig>) => void }) {
  const { lang } = useLang()
  return (
    <div className="grid gap-6">
      {category.items.map((it) => {
        const label = FIELD_L[it.field][lang === 'en' ? 1 : 0]
        return (
          <section key={it.field} aria-label={label}>
            <h3 className="mb-2.5 text-[13px] font-semibold text-ink-2">{label}</h3>
            {it.kind === 'color' ? (
              <CharacterColorPicker label={label} value={config[it.field]} swatches={it.swatches} onChange={(hex) => onChange({ [it.field]: hex } as Partial<CharacterConfig>)} />
            ) : it.kind === 'bool' ? (
              <OptionGrid
                label={label}
                options={['off', 'on']}
                value={config[it.field] ? 'on' : 'off'}
                render={(o) => <Thumb config={{ ...config, [it.field]: o === 'on' }} crop={it.field === 'earrings' ? 'bust' : 'full'} text={o === 'on' ? (lang === 'en' ? 'On' : 'Тийм') : lang === 'en' ? 'None' : 'Үгүй'} />}
                onPick={(o) => onChange({ [it.field]: o === 'on' } as Partial<CharacterConfig>)}
              />
            ) : (
              <OptionGrid
                label={label}
                options={it.options}
                value={config[it.field]}
                render={(o) => <Thumb config={{ ...config, [it.field]: o, ...(it.field === 'prop' && o !== 'none' && config.pose === 'laptop' ? { pose: 'standing' } : {}) }} crop={it.crop} text={optionLabel(it.field, o, lang)} />}
                onPick={(o) => onChange({ [it.field]: o } as Partial<CharacterConfig>)}
              />
            )}
          </section>
        )
      })}
    </div>
  )
}

function Thumb({ config, crop, text }: { config: CharacterConfig; crop: 'bust' | 'full'; text: string }) {
  return (
    <>
      <span className={cn('block overflow-hidden rounded-[10px] bg-sky/70', crop === 'bust' ? 'aspect-square' : 'aspect-[220/300]')}>
        <img src={characterDataUrl(config, { crop })} alt="" className={cn('h-full w-full', crop === 'full' && 'object-cover object-top')} draggable={false} />
      </span>
      <span className="mt-1.5 block truncate text-center text-[11.5px] font-medium leading-4 text-ink-2">{text}</span>
    </>
  )
}

/** Radio group with roving focus: arrows move, Enter/Space choose. */
function OptionGrid({ label, options, value, render, onPick }: { label: string; options: readonly string[]; value: string; render: (o: string) => ReactNode; onPick: (o: string) => void }) {
  const refs = useRef<(HTMLButtonElement | null)[]>([])
  const onKey = (e: KeyboardEvent, i: number) => {
    const dir = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0
    if (!dir) return
    e.preventDefault()
    const n = (i + dir + options.length) % options.length
    refs.current[n]?.focus()
    onPick(options[n])
  }
  const active = Math.max(0, options.indexOf(value))
  return (
    <div role="radiogroup" aria-label={label} className="grid grid-cols-3 gap-2 sm:grid-cols-4 lg:grid-cols-3 xl:grid-cols-4">
      {options.map((o, i) => (
        <button
          key={o}
          ref={(el) => void (refs.current[i] = el)}
          type="button"
          role="radio"
          aria-checked={o === value}
          tabIndex={i === active ? 0 : -1}
          onKeyDown={(e) => onKey(e, i)}
          onClick={() => onPick(o)}
          className={cn(
            'rounded-item border bg-white p-1.5 text-left transition-[border,box-shadow]',
            o === value ? 'border-brand shadow-[0_0_0_3px_rgba(0,82,204,.15)]' : 'border-line hover:border-line-2',
          )}
        >
          {render(o)}
        </button>
      ))}
    </div>
  )
}
