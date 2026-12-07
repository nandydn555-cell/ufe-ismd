import { z } from 'zod'

/* The character is stored as structured JSON — never as a flat image — so
   every surface (crowd, feed, dashboard, profile) renders the same student. */

export const BODY = ['slim', 'regular', 'broad'] as const
export const FACE = ['oval', 'round', 'square', 'heart'] as const
export const EYES = ['round', 'dot', 'wide', 'smile', 'sleepy'] as const
export const BROWS = ['arched', 'flat', 'thick', 'angled'] as const
export const NOSE = ['button', 'line', 'round'] as const
export const MOUTH = ['auto', 'smile', 'grin', 'neutral', 'open', 'smirk'] as const
export const EXPRESSION = ['happy', 'neutral', 'excited', 'thinking'] as const
export const FACIAL_HAIR = ['none', 'stubble', 'mustache', 'beard'] as const
export const HAIR = ['short', 'buzz', 'long', 'curly', 'ponytail', 'bun', 'bob', 'spiky', 'bald'] as const
export const TOP = ['tshirt', 'hoodie', 'jacket', 'shirt', 'sweater', 'blazer', 'ismd_tee', 'ismd_hoodie'] as const
export const BOTTOM = ['trousers', 'jeans', 'shorts', 'skirt'] as const
export const SHOES = ['sneakers', 'boots', 'formal'] as const
export const GLASSES = ['none', 'round', 'square', 'sunglasses'] as const
export const HEADWEAR = ['none', 'cap', 'beanie', 'headphones'] as const
export const PROP = ['none', 'laptop', 'books', 'coffee'] as const
export const POSE = ['standing', 'waving', 'walking', 'laptop'] as const

const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/)

export const characterSchema = z.object({
  v: z.literal(1),
  body: z.enum(BODY),
  skin: hex,
  face: z.enum(FACE),
  eyes: z.enum(EYES),
  brows: z.enum(BROWS),
  nose: z.enum(NOSE),
  mouth: z.enum(MOUTH),
  expression: z.enum(EXPRESSION),
  facialHair: z.enum(FACIAL_HAIR),
  hair: z.enum(HAIR),
  hairColor: hex,
  top: z.enum(TOP),
  topColor: hex,
  bottom: z.enum(BOTTOM),
  bottomColor: hex,
  shoes: z.enum(SHOES),
  shoeColor: hex,
  glasses: z.enum(GLASSES),
  headwear: z.enum(HEADWEAR),
  accentColor: hex,
  earrings: z.boolean(),
  backpack: z.boolean(),
  prop: z.enum(PROP),
  pose: z.enum(POSE),
})

export type CharacterConfig = z.infer<typeof characterSchema>

export const SKIN_TONES = ['#fde3cf', '#f7cfae', '#ecb88f', '#d99d70', '#bd7f52', '#97603d', '#73472e', '#4e3022']
export const HAIR_COLORS = ['#1d1a19', '#3a2a21', '#6a4329', '#a56a3b', '#d8a75c', '#b8bcc4', '#2f55c4', '#c04a7e']
export const CLOTH_COLORS = [
  '#0052cc', '#1246a0', '#3b82f6', '#082452', '#f8fafc', '#94a3b8', '#334155',
  '#e25555', '#f2b33d', '#3f9a6e', '#7c5cd6', '#f28cb1', '#d9c3a0', '#5b8bd9',
]

export const DEFAULT_CHARACTER: CharacterConfig = {
  v: 1,
  body: 'regular',
  skin: '#ecb88f',
  face: 'oval',
  eyes: 'round',
  brows: 'arched',
  nose: 'button',
  mouth: 'auto',
  expression: 'happy',
  facialHair: 'none',
  hair: 'short',
  hairColor: '#1d1a19',
  top: 'ismd_hoodie',
  topColor: '#0052cc',
  bottom: 'jeans',
  bottomColor: '#334155',
  shoes: 'sneakers',
  shoeColor: '#f8fafc',
  glasses: 'none',
  headwear: 'none',
  accentColor: '#f2b33d',
  earrings: false,
  backpack: false,
  prop: 'none',
  pose: 'standing',
}

/** Accepts anything (old data, tampered JSON) and returns a safe config. */
export function normalizeCharacter(input: unknown): CharacterConfig {
  const parsed = characterSchema.safeParse({ ...DEFAULT_CHARACTER, ...(typeof input === 'object' && input ? input : {}) })
  return parsed.success ? parsed.data : DEFAULT_CHARACTER
}

/** Deterministic PRNG so seeded demo characters stay identical across reloads. */
export function mulberry(seed: number) {
  let s = seed | 0
  return () => {
    s = (s + 0x6d2b79f5) | 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export function randomCharacter(rand: () => number = Math.random): CharacterConfig {
  const pick = <T,>(arr: readonly T[]) => arr[Math.floor(rand() * arr.length)]
  const hair = pick(HAIR)
  const top = pick(TOP)
  return {
    v: 1,
    body: pick(BODY),
    skin: pick(SKIN_TONES),
    face: pick(FACE),
    eyes: pick(EYES),
    brows: pick(BROWS),
    nose: pick(NOSE),
    mouth: rand() < 0.5 ? 'auto' : pick(MOUTH),
    expression: pick(EXPRESSION),
    facialHair: rand() < 0.78 ? 'none' : pick(FACIAL_HAIR),
    hair,
    hairColor: rand() < 0.72 ? pick(HAIR_COLORS.slice(0, 4)) : pick(HAIR_COLORS),
    top,
    topColor: top.startsWith('ismd') ? pick(['#0052cc', '#082452', '#1246a0', '#f8fafc']) : pick(CLOTH_COLORS),
    bottom: pick(BOTTOM),
    bottomColor: pick(['#334155', '#1246a0', '#082452', '#94a3b8', '#d9c3a0', '#5b8bd9', '#1d1a19']),
    shoes: pick(SHOES),
    shoeColor: pick(['#f8fafc', '#1d1a19', '#e25555', '#0052cc', '#a56a3b']),
    glasses: rand() < 0.6 ? 'none' : pick(GLASSES),
    headwear: rand() < 0.72 ? 'none' : pick(HEADWEAR),
    accentColor: pick(CLOTH_COLORS),
    earrings: rand() < 0.25,
    backpack: rand() < 0.35,
    prop: rand() < 0.55 ? 'none' : pick(PROP),
    pose: pick(POSE),
  }
}

/* ---------------- labels for the editor (MN / EN) ---------------- */
type L = { mn: string; en: string }
export const OPTION_LABELS: Record<string, L> = {
  slim: { mn: 'Туранхай', en: 'Slim' }, regular: { mn: 'Дунд', en: 'Regular' }, broad: { mn: 'Өргөн', en: 'Broad' },
  oval: { mn: 'Зууван', en: 'Oval' }, round: { mn: 'Дугуй', en: 'Round' }, square: { mn: 'Дөрвөлжин', en: 'Square' }, heart: { mn: 'Зүрх', en: 'Heart' },
  dot: { mn: 'Цэг', en: 'Dot' }, wide: { mn: 'Том', en: 'Wide' }, smile: { mn: 'Инээмсэглэл', en: 'Smile' }, sleepy: { mn: 'Нойрмог', en: 'Sleepy' },
  arched: { mn: 'Нумарсан', en: 'Arched' }, flat: { mn: 'Шулуун', en: 'Flat' }, thick: { mn: 'Өтгөн', en: 'Thick' }, angled: { mn: 'Налуу', en: 'Angled' },
  button: { mn: 'Товч', en: 'Button' }, line: { mn: 'Шугам', en: 'Line' },
  auto: { mn: 'Илэрхийллээр', en: 'Match expression' }, grin: { mn: 'Шүдээ гаргасан', en: 'Grin' }, neutral: { mn: 'Тайван', en: 'Neutral' }, open: { mn: 'Ангайсан', en: 'Open' }, smirk: { mn: 'Хажуу инээд', en: 'Smirk' },
  happy: { mn: 'Баяртай', en: 'Happy' }, excited: { mn: 'Догдолсон', en: 'Excited' }, thinking: { mn: 'Бодолд автсан', en: 'Thinking' },
  none: { mn: 'Байхгүй', en: 'None' }, stubble: { mn: 'Сахал (богино)', en: 'Stubble' }, mustache: { mn: 'Сахал', en: 'Mustache' }, beard: { mn: 'Эрүүний сахал', en: 'Beard' },
  short: { mn: 'Богино', en: 'Short' }, buzz: { mn: 'Тэгш тайруулсан', en: 'Buzz' }, long: { mn: 'Урт', en: 'Long' }, curly: { mn: 'Буржгар', en: 'Curly' }, ponytail: { mn: 'Гэзэг', en: 'Ponytail' }, bun: { mn: 'Боодол', en: 'Bun' }, bob: { mn: 'Боб', en: 'Bob' }, spiky: { mn: 'Сэртгэр', en: 'Spiky' }, bald: { mn: 'Халзан', en: 'Bald' },
  tshirt: { mn: 'Футболк', en: 'T-shirt' }, hoodie: { mn: 'Hoodie', en: 'Hoodie' }, jacket: { mn: 'Хүрэм', en: 'Jacket' }, shirt: { mn: 'Цамц', en: 'Shirt' }, sweater: { mn: 'Цамц (ноосон)', en: 'Sweater' }, blazer: { mn: 'Албан хувцас', en: 'Formal blazer' }, ismd_tee: { mn: 'ISMD футболк', en: 'ISMD tee' }, ismd_hoodie: { mn: 'UFE ISMD hoodie', en: 'UFE ISMD hoodie' },
  trousers: { mn: 'Өмд', en: 'Trousers' }, jeans: { mn: 'Жинсэн өмд', en: 'Jeans' }, shorts: { mn: 'Шорт', en: 'Shorts' }, skirt: { mn: 'Банзал', en: 'Skirt' },
  sneakers: { mn: 'Пүүз', en: 'Sneakers' }, boots: { mn: 'Гутал', en: 'Boots' }, formal: { mn: 'Албан гутал', en: 'Formal shoes' },
  sunglasses: { mn: 'Нарны шил', en: 'Sunglasses' },
  cap: { mn: 'Малгай (cap)', en: 'Cap' }, beanie: { mn: 'Ноосон малгай', en: 'Beanie' }, headphones: { mn: 'Чихэвч', en: 'Headphones' },
  laptop: { mn: 'Зөөврийн компьютер', en: 'Laptop' }, books: { mn: 'Ном', en: 'Books' }, coffee: { mn: 'Кофе', en: 'Coffee' },
  standing: { mn: 'Зогсож буй', en: 'Standing' }, waving: { mn: 'Даллаж буй', en: 'Waving' }, walking: { mn: 'Алхаж буй', en: 'Walking' },
}
