/* All campus times are shown in Asia/Ulaanbaatar (UTC+8, no DST). */
export const TZ = 'Asia/Ulaanbaatar'
const UB_OFFSET_MS = 8 * 3600 * 1000


function parts(iso: string) {
  const d = new Date(new Date(iso).getTime() + UB_OFFSET_MS)
  return { y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate(), h: d.getUTCHours(), mi: d.getUTCMinutes(), wd: d.getUTCDay() }
}
const p2 = (n: number) => String(n).padStart(2, '0')

const MN_MONTHS = ['1-р сар', '2-р сар', '3-р сар', '4-р сар', '5-р сар', '6-р сар', '7-р сар', '8-р сар', '9-р сар', '10-р сар', '11-р сар', '12-р сар']
const EN_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const MN_WD = ['Ня', 'Да', 'Мя', 'Лх', 'Пү', 'Ба', 'Бя']
const EN_WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

export function fmtDate(iso: string | null | undefined, lang = 'mn') {
  if (!iso) return '—'
  const t = parts(iso)
  return lang === 'en' ? `${t.d} ${EN_MONTHS[t.m - 1]} ${t.y}` : `${t.y}.${p2(t.m)}.${p2(t.d)}`
}
export function fmtDateTime(iso: string | null | undefined, lang = 'mn') {
  if (!iso) return '—'
  const t = parts(iso)
  return `${fmtDate(iso, lang)} ${p2(t.h)}:${p2(t.mi)}`
}
export function fmtTime(iso: string) {
  const t = parts(iso)
  return `${p2(t.h)}:${p2(t.mi)}`
}
export function fmtDayLabel(iso: string, lang = 'mn') {
  const t = parts(iso)
  return lang === 'en' ? `${EN_WD[t.wd]}, ${t.d} ${EN_MONTHS[t.m - 1]}` : `${MN_MONTHS[t.m - 1]}ын ${t.d}, ${MN_WD[t.wd]}`
}
const MN_WD_LONG = ['Ням', 'Даваа', 'Мягмар', 'Лхагва', 'Пүрэв', 'Баасан', 'Бямба']
const EN_WD_LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
const EN_MONTHS_LONG = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
/** "12-р сарын 7, Даваа гараг" / "Monday, 7 December" — browsers ship no mn-MN month data, so format by hand. */
export function fmtLongDay(iso: string, lang = 'mn') {
  const t = parts(iso)
  return lang === 'en' ? `${EN_WD_LONG[t.wd]}, ${t.d} ${EN_MONTHS_LONG[t.m - 1]}` : `${MN_MONTHS[t.m - 1]}ын ${t.d}, ${MN_WD_LONG[t.wd]} гараг`
}
/** "12-р сарын 7" / "7 Dec" */
export function fmtShortDay(iso: string, lang = 'mn') {
  const t = parts(iso)
  return lang === 'en' ? `${t.d} ${EN_MONTHS[t.m - 1]}` : `${MN_MONTHS[t.m - 1]}ын ${t.d}`
}
/** "12-р сар · Да" / "Dec · Mon" */
export function fmtMonthWeekday(iso: string, lang = 'mn') {
  const t = parts(iso)
  return lang === 'en' ? `${EN_MONTHS[t.m - 1]} · ${EN_WD[t.wd]}` : `${MN_MONTHS[t.m - 1]} · ${MN_WD[t.wd]}`
}
export const dayOfMonth = (iso: string) => parts(iso).d
export function monthLabel(y: number, m: number, lang = 'mn') {
  return lang === 'en' ? `${EN_MONTHS[m - 1]} ${y}` : `${y} оны ${MN_MONTHS[m - 1]}`
}
export const weekdayShort = (lang = 'mn') => (lang === 'en' ? ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] : ['Да', 'Мя', 'Лх', 'Пү', 'Ба', 'Бя', 'Ня'])

/** YYYY-MM-DD in Ulaanbaatar */
export function dayKey(iso: string) {
  const t = parts(iso)
  return `${t.y}-${p2(t.m)}-${p2(t.d)}`
}
export function ubNowParts() {
  return parts(new Date().toISOString())
}

/** value for <input type="datetime-local"> shown in UB time */
export function toLocalInput(iso: string | null | undefined) {
  if (!iso) return ''
  const t = parts(iso)
  return `${t.y}-${p2(t.m)}-${p2(t.d)}T${p2(t.h)}:${p2(t.mi)}`
}
/** parse <input type="datetime-local"> as UB time */
export function fromLocalInput(v: string) {
  if (!v) return null
  const [date, time = '00:00'] = v.split('T')
  const [y, m, d] = date.split('-').map(Number)
  const [h, mi] = time.split(':').map(Number)
  return new Date(Date.UTC(y, m - 1, d, h, mi) - UB_OFFSET_MS).toISOString()
}

export function countdown(iso: string, now = Date.now()) {
  const diff = new Date(iso).getTime() - now
  const abs = Math.abs(diff)
  return {
    overdue: diff < 0,
    ms: diff,
    d: Math.floor(abs / 86400000),
    h: Math.floor((abs % 86400000) / 3600000),
    m: Math.floor((abs % 3600000) / 60000),
    s: Math.floor((abs % 60000) / 1000),
  }
}

export type Urgency = 'overdue' | 'critical' | 'soon' | 'later'
export function urgency(iso: string, now = Date.now()): Urgency {
  const diff = new Date(iso).getTime() - now
  if (diff < 0) return 'overdue'
  if (diff < 86400000) return 'critical'
  if (diff < 3 * 86400000) return 'soon'
  return 'later'
}

export function relative(iso: string, lang = 'mn', now = Date.now()) {
  const diff = new Date(iso).getTime() - now
  const a = Math.abs(diff)
  const future = diff > 0
  const min = Math.round(a / 60000)
  const hr = Math.round(a / 3600000)
  const day = Math.round(a / 86400000)
  if (lang === 'en') {
    const v = min < 1 ? 'just now' : min < 60 ? `${min} min` : hr < 24 ? `${hr} h` : `${day} d`
    return min < 1 ? v : future ? `in ${v}` : `${v} ago`
  }
  if (min < 1) return 'дөнгөж сая'
  const v = min < 60 ? `${min} минутын` : hr < 24 ? `${hr} цагийн` : `${day} өдрийн`
  return future ? `${v} дараа` : `${v} өмнө`
}

export const days = (n: number) => new Date(Date.now() + n * 86400000).toISOString()
export const hours = (n: number) => new Date(Date.now() + n * 3600000).toISOString()

/** ISO week key like 2026-W49 (UB) */
export function weekKey(iso = new Date().toISOString()) {
  const t = parts(iso)
  const d = new Date(Date.UTC(t.y, t.m - 1, t.d))
  const day = d.getUTCDay() || 7
  d.setUTCDate(d.getUTCDate() + 4 - day)
  const yStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1))
  const wk = Math.ceil(((d.getTime() - yStart.getTime()) / 86400000 + 1) / 7)
  return `${d.getUTCFullYear()}-W${p2(wk)}`
}

/** iCalendar export for Deadline Radar (FR-15) */
export function toIcs(events: { uid: string; title: string; start: string; description?: string; url?: string }[]) {
  const stamp = (iso: string) => new Date(iso).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')
  const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/,/g, '\\,').replace(/;/g, '\\;')
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//ISMD Student Hub//Deadline Radar//MN', 'CALSCALE:GREGORIAN']
  for (const e of events) {
    lines.push(
      'BEGIN:VEVENT',
      `UID:${e.uid}@ismd-hub`,
      `DTSTAMP:${stamp(new Date().toISOString())}`,
      `DTSTART:${stamp(e.start)}`,
      `DTEND:${stamp(new Date(new Date(e.start).getTime() + 30 * 60000).toISOString())}`,
      `SUMMARY:${esc(e.title)}`,
      ...(e.description ? [`DESCRIPTION:${esc(e.description)}`] : []),
      ...(e.url ? [`URL:${e.url}`] : []),
      'BEGIN:VALARM', 'TRIGGER:-P1D', 'ACTION:DISPLAY', `DESCRIPTION:${esc(e.title)}`, 'END:VALARM',
      'END:VEVENT',
    )
  }
  lines.push('END:VCALENDAR')
  return lines.join('\r\n')
}
