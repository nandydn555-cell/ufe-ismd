/* Lightweight text moderation: nickname rules + a profanity filter for
   Mongolian (Cyrillic & Latin transliteration) and English. It blocks
   the obvious cases; reports and admin moderation handle the rest. */

const BLOCK = [
  // English
  'fuck', 'shit', 'bitch', 'cunt', 'dick', 'pussy', 'whore', 'slut', 'nigg', 'fag', 'retard', 'nazi', 'rape',
  // Mongolian (common insults, Cyrillic + latin forms)
  'пизда', 'хуй', 'бляд', 'гичий', 'новш', 'янхан', 'үхэр толгой', 'баас',
  'gichii', 'novsh', 'yanhan',
]
// short words that are only offensive on their own (avoid flagging e.g. "хуйвалдаан")
const WHOLE = new Set(['хуй', 'баас', 'dick'])

const LEET: Record<string, string> = { '0': 'o', '1': 'i', '3': 'e', '4': 'a', '5': 's', '7': 't', '@': 'a', $: 's' }

export function normalizeText(s: string) {
  return s
    .toLowerCase()
    .normalize('NFKC')
    .replace(/[013457@$]/g, (c) => LEET[c] || c)
    .replace(/[._\-*]+/g, '')
}

export function findProfanity(text: string): string | null {
  const norm = normalizeText(text)
  const words = new Set(norm.split(/[^a-zа-яөүё]+/i).filter(Boolean))
  for (const w of BLOCK) {
    if (WHOLE.has(w)) {
      if (words.has(w)) return w
    } else if (norm.includes(w)) return w
  }
  return null
}

export const NICK_RE = /^[A-Za-zА-Яа-яӨөҮүЁё0-9_.]{3,20}$/

export function validateNickname(nick: string, taken: (n: string) => boolean): { ok: true } | { ok: false; mn: string; en: string } {
  const n = nick.trim()
  if (n.length < 3) return { ok: false, mn: 'Хамгийн багадаа 3 тэмдэгт.', en: 'At least 3 characters.' }
  if (n.length > 20) return { ok: false, mn: '20 тэмдэгтээс хэтрэхгүй.', en: 'At most 20 characters.' }
  if (!NICK_RE.test(n)) return { ok: false, mn: 'Зөвхөн кирилл, латин үсэг, тоо, "_" болон "." ашиглана.', en: 'Use Cyrillic or Latin letters, digits, "_" and "." only.' }
  if (/^[_.]|[_.]$/.test(n)) return { ok: false, mn: '"_" эсвэл "."-ээр эхэлж, төгсөхгүй.', en: 'Cannot start or end with "_" or ".".' }
  if (/^\d+$/.test(n)) return { ok: false, mn: 'Зөвхөн тооноос бүрдэх боломжгүй.', en: 'Cannot be only digits.' }
  if (/^(admin|ismd|ufe|moderator|system|support|тэнхим|админ)/i.test(n)) return { ok: false, mn: 'Албан ёсны нэртэй төстэй nickname сонгох боломжгүй.', en: 'Nicknames that look official are reserved.' }
  if (findProfanity(n)) return { ok: false, mn: 'Энэ nickname зохисгүй үг агуулж байна.', en: 'This nickname contains inappropriate language.' }
  if (taken(n)) return { ok: false, mn: 'Энэ nickname аль хэдийн бүртгэгдсэн байна.', en: 'This nickname is already taken.' }
  return { ok: true }
}
