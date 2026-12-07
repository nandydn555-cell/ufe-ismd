import { normalizeCharacter, type CharacterConfig } from './types'

/* Modular SVG character renderer.
   Layers, back to front: shadow · backpack · back hair · legs · shoes ·
   bottoms · neck · body/clothing · arms · head · face · facial hair ·
   mouth · front hair · glasses · headwear · earrings · props.
   Every value interpolated below comes from a validated enum or a #rrggbb
   colour (see characterSchema), so the markup is safe to inline. */

export const VIEW_W = 220
export const VIEW_H = 360
const INK = '#1b2236'
const CX = 110

export type Motion = 'none' | 'idle' | 'walk' | 'wave'

type P = [number, number]

function shade(hex: string, amt: number) {
  const n = parseInt(hex.slice(1), 16)
  const c = (v: number) => Math.max(0, Math.min(255, Math.round(v + (amt < 0 ? v * amt : (255 - v) * amt))))
  const r = c(n >> 16), g = c((n >> 8) & 255), b = c(n & 255)
  return '#' + ((1 << 24) | (r << 16) | (g << 8) | b).toString(16).slice(1)
}
const isLight = (hex: string) => {
  const n = parseInt(hex.slice(1), 16)
  return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255 > 0.62
}

const line = (pts: P[]) => 'M' + pts.map((p) => p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' L')
function tube(pts: P[], w: number, color: string) {
  const d = line(pts)
  return (
    `<path d="${d}" fill="none" stroke="${INK}" stroke-width="${w + 5}" stroke-linecap="round" stroke-linejoin="round"/>` +
    `<path d="${d}" fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`
  )
}
const lerp = (a: P, b: P, t: number): P => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]
// A duplicated attribute makes the whole SVG invalid XML (the <img> data-URI then renders broken),
// so only add the default stroke width when the caller hasn't passed its own.
const fillPath = (d: string, fill: string, extra = '') =>
  `<path d="${d}" fill="${fill}" stroke="${INK}"${/stroke-width=/.test(extra) ? '' : ' stroke-width="3"'} stroke-linejoin="round" ${extra}/>`

/* ---------------- geometry by body type ---------------- */
function dims(c: CharacterConfig) {
  const s = c.body === 'slim' ? 38 : c.body === 'broad' ? 52 : 45 // shoulder half-width
  const w = c.body === 'slim' ? 30 : c.body === 'broad' ? 46 : 37 // waist half-width
  return { s, w }
}

function torsoPath(s: number, w: number) {
  return `M${CX - s} 172 C${CX - s} 158 ${CX - s + 9} 150 ${CX - s + 22} 148 L${CX + s - 22} 148 C${CX + s - 9} 150 ${CX + s} 158 ${CX + s} 172 L${CX + w + 1} 254 L${CX - w - 1} 254 Z`
}

/* ---------------- arms ---------------- */
function armPoints(c: CharacterConfig, s: number) {
  const L: P = [CX - s + 7, 162]
  const R: P = [CX + s - 7, 162]
  const pose = c.prop === 'laptop' && c.pose === 'standing' ? 'standing' : c.pose
  switch (pose) {
    case 'waving':
      return { L: [L, [L[0] - 9, 208], [L[0] - 5, 248]] as P[], R: [R, [R[0] + 26, 128], [R[0] + 18, 88]] as P[] }
    case 'walking':
      return { L: [L, [L[0] - 4, 206], [L[0] + 8, 244]] as P[], R: [R, [R[0] + 7, 206], [R[0] + 16, 242]] as P[] }
    case 'laptop':
      return { L: [L, [L[0] - 7, 202], [CX - 22, 214]] as P[], R: [R, [R[0] + 7, 202], [CX + 22, 214]] as P[] }
    default:
      return { L: [L, [L[0] - 9, 208], [L[0] - 6, 248]] as P[], R: [R, [R[0] + 9, 208], [R[0] + 6, 248]] as P[] }
  }
}

const LONG_SLEEVE = new Set(['hoodie', 'jacket', 'shirt', 'sweater', 'blazer', 'ismd_hoodie'])

function arm(pts: P[], c: CharacterConfig) {
  const sleeve = c.top === 'jacket' || c.top === 'blazer' ? c.topColor : c.topColor
  if (LONG_SLEEVE.has(c.top)) {
    const wrist = lerp(pts[1], pts[2], 0.82)
    return tube([pts[0], pts[1], wrist], 17, sleeve) + tube([wrist, pts[2]], 13, c.skin)
  }
  const cuff = lerp(pts[0], pts[1], 0.55)
  return tube(pts, 14, c.skin) + tube([pts[0], cuff], 19, sleeve)
}
const hand = (p: P, skin: string) => `<circle cx="${p[0]}" cy="${p[1]}" r="8" fill="${skin}" stroke="${INK}" stroke-width="3"/>`

/* ---------------- legs, bottoms, shoes ---------------- */
function legPoints(c: CharacterConfig): { L: P[]; R: P[] } {
  if (c.pose === 'walking') {
    return { L: [[98, 252], [90, 296], [84, 334]], R: [[122, 252], [129, 294], [138, 331]] }
  }
  return { L: [[98, 252], [96, 296], [95, 335]], R: [[122, 252], [124, 296], [125, 335]] }
}

function shoe(p: P, c: CharacterConfig, side: -1 | 1) {
  const [x, y] = p
  const col = c.shoeColor
  const ox = side * 3
  if (c.shoes === 'boots') {
    return fillPath(`M${x - 13 + ox} ${y - 14} L${x + 13 + ox} ${y - 14} L${x + 15 + ox} ${y + 6} C${x + 15 + ox} ${y + 11} ${x - 15 + ox} ${y + 11} ${x - 16 + ox} ${y + 6} Z`, col) +
      `<path d="M${x - 15 + ox} ${y + 4} H${x + 15 + ox}" stroke="${INK}" stroke-width="2.5"/>`
  }
  if (c.shoes === 'formal') {
    return fillPath(`M${x - 13 + ox} ${y - 4} C${x - 12 + ox} ${y - 10} ${x + 10 + ox} ${y - 10} ${x + 14 + side * 4 + ox} ${y - 2} C${x + 18 + side * 2 + ox} ${y + 2} ${x + 16 + ox} ${y + 8} ${x + 10 + ox} ${y + 8} L${x - 13 + ox} ${y + 8} Z`, col)
  }
  return fillPath(`M${x - 15 + ox} ${y + 8} C${x - 17 + ox} ${y - 2} ${x - 10 + ox} ${y - 9} ${x + ox} ${y - 9} C${x + 11 + ox} ${y - 9} ${x + 17 + ox} ${y - 2} ${x + 15 + ox} ${y + 8} Z`, col) +
    `<path d="M${x - 15 + ox} ${y + 4} H${x + 15 + ox}" stroke="${isLight(col) ? '#94a3b8' : '#f8fafc'}" stroke-width="2.5"/>`
}

function legs(c: CharacterConfig, w: number) {
  const { L, R } = legPoints(c)
  const col = c.bottomColor
  let out = ''
  const waist = `M${CX - w - 1} 246 L${CX + w + 1} 246 L${CX + w + 3} 266 L${CX - w - 3} 266 Z`
  if (c.bottom === 'skirt') {
    out += tube(L, 15, c.skin) + tube(R, 15, c.skin)
    out += shoe(L[2], c, -1) + shoe(R[2], c, 1)
    const flare = c.pose === 'walking' ? 22 : 18
    out += fillPath(`M${CX - w - 1} 246 L${CX + w + 1} 246 L${CX + w + flare} 300 C${CX + 20} 306 ${CX - 20} 306 ${CX - w - flare} 300 Z`, col)
    out += `<path d="M${CX - 8} 254 L${CX - 14} 300 M${CX + 10} 254 L${CX + 16} 300" stroke="${shade(col, -0.25)}" stroke-width="2"/>`
    return out
  }
  if (c.bottom === 'shorts') {
    out += tube(L, 15, c.skin) + tube(R, 15, c.skin)
    out += shoe(L[2], c, -1) + shoe(R[2], c, 1)
    out += tube([L[0], lerp(L[0], L[1], 0.78)], 25, col) + tube([R[0], lerp(R[0], R[1], 0.78)], 25, col)
    out += fillPath(waist, col)
    return out
  }
  out += tube(L, 23, col) + tube(R, 23, col)
  out += shoe(L[2], c, -1) + shoe(R[2], c, 1)
  out += fillPath(waist, col)
  if (c.bottom === 'jeans') {
    const seam = shade(col, 0.35)
    out += `<path d="M${L[0][0] + 6} 268 L${L[1][0] + 5} ${L[1][1]} M${R[0][0] - 6} 268 L${R[1][0] - 5} ${R[1][1]}" stroke="${seam}" stroke-width="1.8" stroke-dasharray="3 3" fill="none"/>`
    out += `<path d="M${CX - w + 4} 252 H${CX + w - 4}" stroke="${seam}" stroke-width="1.6" stroke-dasharray="3 3"/>`
  } else {
    out += `<path d="M${CX} 250 V266" stroke="${shade(col, -0.3)}" stroke-width="2"/>`
  }
  return out
}

/* ---------------- torso & clothing ---------------- */
function top(c: CharacterConfig, s: number, w: number) {
  const col = c.topColor
  const dark = shade(col, -0.22)
  const ink2 = isLight(col) ? INK : '#f8fafc'
  const body = torsoPath(s, w)
  let out = ''
  switch (c.top) {
    case 'hoodie':
    case 'ismd_hoodie': {
      out += fillPath(`M${CX - 30} 154 C${CX - 34} 136 ${CX + 34} 136 ${CX + 30} 154 Z`, dark) // hood behind
      out += fillPath(body, col)
      out += `<path d="M${CX - 30} 154 C${CX - 18} 166 ${CX + 18} 166 ${CX + 30} 154" fill="none" stroke="${INK}" stroke-width="3"/>`
      out += `<path d="M${CX - 6} 162 V184 M${CX + 6} 162 V182" stroke="${ink2}" stroke-width="2.2" stroke-linecap="round"/>`
      out += fillPath(`M${CX - 24} 218 H${CX + 24} L${CX + 28} 246 H${CX - 28} Z`, dark, 'stroke-width="2.5"')
      if (c.top === 'ismd_hoodie') {
        const t = isLight(col) ? '#0052cc' : '#ffffff'
        out += `<text x="${CX}" y="203" text-anchor="middle" font-family="Inter,Arial,sans-serif" font-weight="800" font-size="15" letter-spacing="1" fill="${t}">ISMD</text>`
        out += `<text x="${CX}" y="187" text-anchor="middle" font-family="Inter,Arial,sans-serif" font-weight="700" font-size="7.5" letter-spacing="2" fill="${t}" opacity=".8">UFE</text>`
      }
      break
    }
    case 'jacket': {
      out += fillPath(body, col)
      out += fillPath(`M${CX - 12} 150 L${CX + 12} 150 L${CX + 9} 254 L${CX - 9} 254 Z`, '#f8fafc', 'stroke-width="2.5"')
      out += `<path d="M${CX - 12} 150 L${CX - 2} 186 M${CX + 12} 150 L${CX + 2} 186" stroke="${INK}" stroke-width="2.5" fill="none"/>`
      out += `<path d="M${CX - s + 14} 214 H${CX - 22} M${CX + 22} 214 H${CX + s - 14}" stroke="${dark}" stroke-width="3" stroke-linecap="round"/>`
      out += `<path d="M${CX + 11} 160 V250" stroke="${dark}" stroke-width="2"/>`
      break
    }
    case 'blazer': {
      out += fillPath(body, col)
      out += fillPath(`M${CX - 14} 150 L${CX + 14} 150 L${CX + 8} 230 L${CX - 8} 230 Z`, '#f8fafc', 'stroke-width="2.5"')
      out += fillPath(`M${CX - 4} 156 L${CX + 4} 156 L${CX + 6} 206 L${CX} 214 L${CX - 6} 206 Z`, c.accentColor, 'stroke-width="2"')
      out += fillPath(`M${CX - 14} 150 L${CX - 4} 152 L${CX - 10} 196 L${CX - 22} 176 Z`, dark, 'stroke-width="2.5"')
      out += fillPath(`M${CX + 14} 150 L${CX + 4} 152 L${CX + 10} 196 L${CX + 22} 176 Z`, dark, 'stroke-width="2.5"')
      out += `<circle cx="${CX}" cy="238" r="3" fill="${INK}"/>`
      break
    }
    case 'shirt': {
      out += fillPath(body, col)
      out += fillPath(`M${CX - 14} 148 L${CX} 162 L${CX - 4} 172 L${CX - 18} 158 Z`, shade(col, 0.15), 'stroke-width="2.5"')
      out += fillPath(`M${CX + 14} 148 L${CX} 162 L${CX + 4} 172 L${CX + 18} 158 Z`, shade(col, 0.15), 'stroke-width="2.5"')
      out += `<path d="M${CX} 164 V252" stroke="${ink2}" stroke-width="2" opacity=".55"/>`
      for (const y of [182, 204, 226]) out += `<circle cx="${CX + 4}" cy="${y}" r="2.2" fill="${ink2}"/>`
      out += fillPath(`M${CX + 14} 182 h14 v12 h-14 z`, dark, 'stroke-width="2"')
      break
    }
    case 'sweater': {
      out += fillPath(body, col)
      out += `<path d="M${CX - 16} 150 C${CX - 10} 162 ${CX + 10} 162 ${CX + 16} 150" fill="none" stroke="${INK}" stroke-width="3"/>`
      out += `<path d="M${CX - 16} 154 C${CX - 10} 166 ${CX + 10} 166 ${CX + 16} 154" fill="none" stroke="${dark}" stroke-width="2"/>`
      for (let i = -3; i <= 3; i++) out += `<path d="M${CX + i * 9} 242 V252" stroke="${dark}" stroke-width="2"/>`
      out += `<path d="M${CX - 22} 196 l8 -8 l8 8 l8 -8 l8 8 l8 -8" fill="none" stroke="${shade(col, 0.35)}" stroke-width="2.5" stroke-linejoin="round"/>`
      break
    }
    default: {
      // tshirt, ismd_tee
      out += fillPath(body, col)
      out += `<path d="M${CX - 14} 149 C${CX - 8} 162 ${CX + 8} 162 ${CX + 14} 149" fill="${shade(col, -0.1)}" stroke="${INK}" stroke-width="3"/>`
      if (c.top === 'ismd_tee') {
        const t = isLight(col) ? '#0052cc' : '#ffffff'
        out += `<rect x="${CX - 24}" y="186" width="48" height="22" rx="5" fill="none" stroke="${t}" stroke-width="2"/>`
        out += `<text x="${CX}" y="202" text-anchor="middle" font-family="Inter,Arial,sans-serif" font-weight="800" font-size="13" letter-spacing=".5" fill="${t}">ISMD</text>`
      }
    }
  }
  // soft side shade
  out += `<path d="M${CX + s - 10} 156 C${CX + s - 2} 166 ${CX + s} 172 ${CX + w} 252 L${CX + w - 10} 252 C${CX + w - 8} 210 ${CX + s - 8} 180 ${CX + s - 18} 152 Z" fill="${INK}" opacity=".08"/>`
  return out
}

/* ---------------- head & face ---------------- */
const FACE_PATH: Record<CharacterConfig['face'], string> = {
  oval: 'M110 48 C134 48 148 66 148 92 C148 118 132 138 110 138 C88 138 72 118 72 92 C72 66 86 48 110 48 Z',
  round: 'M110 50 C135 50 151 68 151 95 C151 121 134 138 110 138 C86 138 69 121 69 95 C69 68 85 50 110 50 Z',
  square: 'M82 50 H138 C145 50 150 55 150 62 V112 C150 128 137 138 121 138 H99 C83 138 70 128 70 112 V62 C70 55 75 50 82 50 Z',
  heart: 'M110 49 C133 49 150 63 150 86 C150 111 131 132 110 139 C89 132 70 111 70 86 C70 63 87 49 110 49 Z',
}

function eyes(c: CharacterConfig) {
  const xs = [94, 126]
  const y = 94
  const big = c.expression === 'excited'
  let out = ''
  for (const x of xs) {
    switch (c.eyes) {
      case 'dot':
        out += `<circle cx="${x}" cy="${y}" r="${big ? 5 : 4.2}" fill="${INK}"/>`
        break
      case 'smile':
        out += `<path d="M${x - 7} ${y + 2} Q${x} ${y - 7} ${x + 7} ${y + 2}" fill="none" stroke="${INK}" stroke-width="3.2" stroke-linecap="round"/>`
        break
      case 'sleepy':
        out += `<path d="M${x - 8} ${y} A8 8 0 0 0 ${x + 8} ${y} Z" fill="#fff" stroke="${INK}" stroke-width="2.5"/>`
        out += `<circle cx="${x}" cy="${y + 3}" r="3.4" fill="${INK}"/>`
        out += `<path d="M${x - 9} ${y} H${x + 9}" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>`
        break
      case 'wide':
        out += `<ellipse cx="${x}" cy="${y}" rx="8.5" ry="9.5" fill="#fff" stroke="${INK}" stroke-width="2.5"/>`
        out += `<circle cx="${x + 1}" cy="${y + 1}" r="${big ? 5.2 : 4.6}" fill="${INK}"/><circle cx="${x + 2.6}" cy="${y - 1.6}" r="1.6" fill="#fff"/>`
        break
      default:
        out += `<circle cx="${x}" cy="${y}" r="7" fill="#fff" stroke="${INK}" stroke-width="2.5"/>`
        out += `<circle cx="${x + 1}" cy="${y + 0.5}" r="${big ? 4.2 : 3.6}" fill="${INK}"/><circle cx="${x + 2.3}" cy="${y - 1.2}" r="1.3" fill="#fff"/>`
    }
  }
  return `<g class="chx-eyes" style="transform-origin:110px 94px">${out}</g>`
}

function brows(c: CharacterConfig) {
  const col = c.hair === 'bald' ? INK : shade(c.hairColor, -0.35)
  const lift = c.expression === 'excited' ? -5 : c.expression === 'happy' ? -2 : 0
  const w = c.brows === 'thick' ? 5.5 : 3.2
  const y = 80 + lift
  let L = '', R = ''
  switch (c.brows) {
    case 'flat':
    case 'thick':
      L = `M86 ${y + 1} H101`; R = `M119 ${y + 1} H134`; break
    case 'angled':
      L = `M86 ${y - 2} L101 ${y + 3}`; R = `M119 ${y + 3} L134 ${y - 2}`; break
    default:
      L = `M86 ${y + 3} Q93 ${y - 3} 101 ${y + 1}`; R = `M119 ${y + 1} Q127 ${y - 3} 134 ${y + 3}`
  }
  if (c.expression === 'thinking') R = `M119 ${y - 3} Q127 ${y - 8} 134 ${y - 3}`
  return `<path d="${L} ${R}" fill="none" stroke="${col}" stroke-width="${w}" stroke-linecap="round"/>`
}

function nose(c: CharacterConfig) {
  const d = shade(c.skin, -0.22)
  if (c.nose === 'line') return `<path d="M111 98 Q105 108 112 110" fill="none" stroke="${d}" stroke-width="2.6" stroke-linecap="round"/>`
  if (c.nose === 'round') return `<path d="M104 108 Q110 114 116 108" fill="none" stroke="${d}" stroke-width="2.6" stroke-linecap="round"/><circle cx="110" cy="105" r="3.5" fill="${d}" opacity=".5"/>`
  return `<ellipse cx="110" cy="106" rx="4.2" ry="3.2" fill="${d}"/>`
}

function mouth(c: CharacterConfig) {
  let m = c.mouth
  if (m === 'auto') m = c.expression === 'excited' ? 'grin' : c.expression === 'thinking' ? 'smirk' : c.expression === 'neutral' ? 'neutral' : 'smile'
  switch (m) {
    case 'grin':
      return `<path d="M98 114 Q110 132 122 114 Z" fill="#fff" stroke="${INK}" stroke-width="2.8" stroke-linejoin="round"/><path d="M103 123 Q110 128 117 123" fill="#e86a7c" stroke="none"/>`
    case 'neutral':
      return `<path d="M102 119 H118" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>`
    case 'open':
      return `<ellipse cx="110" cy="120" rx="6" ry="7" fill="#7a2333" stroke="${INK}" stroke-width="2.6"/>`
    case 'smirk':
      return `<path d="M101 120 Q113 123 120 114" fill="none" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>`
    default:
      return `<path d="M99 115 Q110 127 121 115" fill="none" stroke="${INK}" stroke-width="3" stroke-linecap="round"/>`
  }
}

function facialHair(c: CharacterConfig) {
  const col = c.hairColor
  switch (c.facialHair) {
    case 'stubble':
      return `<path d="M78 112 C84 132 98 138 110 138 C122 138 136 132 142 112 C136 124 124 130 110 130 C96 130 84 124 78 112 Z" fill="${col}" opacity=".28"/>`
    case 'mustache':
      return `<path d="M97 113 C101 107 108 108 110 111 C112 108 119 107 123 113 C118 115 113 114 110 113 C107 114 102 115 97 113 Z" fill="${col}" stroke="${INK}" stroke-width="2"/>`
    case 'beard':
      return `<path d="M74 104 C76 130 92 144 110 144 C128 144 144 130 146 104 C140 116 132 112 124 112 C118 110 102 110 96 112 C88 112 80 116 74 104 Z" fill="${col}" stroke="${INK}" stroke-width="2.6" stroke-linejoin="round"/>`
    default:
      return ''
  }
}

/* ---------------- hair ---------------- */
function hairBack(c: CharacterConfig) {
  const col = c.hairColor
  switch (c.hair) {
    case 'long':
      return fillPath('M68 92 C62 52 86 40 110 40 C134 40 158 52 152 92 L166 204 C146 214 74 214 54 204 Z', col)
    case 'bob':
      return fillPath('M64 96 C60 54 86 40 110 40 C134 40 160 54 156 96 L157 132 C150 140 140 140 135 132 L85 132 C80 140 70 140 63 132 Z', col)
    case 'curly': {
      let out = ''
      const pts: P[] = [[70, 70], [66, 96], [70, 120], [150, 70], [154, 96], [150, 120], [84, 50], [110, 42], [136, 50]]
      for (const [x, y] of pts) out += `<circle cx="${x}" cy="${y}" r="17" fill="${col}" stroke="${INK}" stroke-width="3"/>`
      return out
    }
    case 'ponytail':
      return fillPath('M144 70 C172 72 180 118 162 158 C158 134 150 112 136 98 Z', col) +
        `<path d="M139 76 L148 70" stroke="${'#f2b33d'}" stroke-width="5" stroke-linecap="round"/>`
    case 'bun':
      return `<circle cx="110" cy="40" r="16" fill="${col}" stroke="${INK}" stroke-width="3"/>`
    default:
      return ''
  }
}

function hairFront(c: CharacterConfig) {
  const col = c.hairColor
  const hl = `<path d="M92 56 C100 50 112 49 122 52" fill="none" stroke="${shade(col, 0.35)}" stroke-width="2.5" stroke-linecap="round" opacity=".7"/>`
  switch (c.hair) {
    case 'short':
      return fillPath('M70 96 C66 62 84 44 110 44 C138 44 154 62 150 96 C147 80 142 72 134 68 C124 75 102 77 87 66 C79 74 74 83 70 96 Z', col) + hl
    case 'buzz':
      return `<path d="M72 88 C72 60 88 48 110 48 C132 48 148 60 148 88 C140 72 128 66 110 66 C92 66 80 72 72 88 Z" fill="${col}" opacity=".88" stroke="${INK}" stroke-width="3"/>`
    case 'long':
      return fillPath('M68 100 C64 58 88 42 112 42 C136 42 156 60 152 102 C146 82 136 66 118 62 C106 74 88 82 68 100 Z', col) + hl
    case 'curly': {
      let out = ''
      const pts: P[] = [[78, 70], [90, 56], [106, 50], [122, 51], [136, 58], [146, 72], [98, 64], [116, 62], [132, 68], [84, 82], [144, 86]]
      for (const [x, y] of pts) out += `<circle cx="${x}" cy="${y}" r="12" fill="${col}" stroke="${INK}" stroke-width="2.6"/>`
      return out
    }
    case 'ponytail':
    case 'bun':
      return fillPath('M70 94 C66 60 86 44 110 44 C136 44 154 60 150 94 C144 74 130 63 112 62 C100 64 94 70 88 74 C80 78 74 84 70 94 Z', col) + hl
    case 'bob':
      return fillPath('M70 88 C68 56 88 44 110 44 C132 44 152 56 150 88 C148 82 146 78 144 76 L76 76 C74 78 72 82 70 88 Z', col) + hl
    case 'spiky':
      return fillPath('M70 92 C68 72 72 60 78 54 L80 34 L93 47 L101 28 L111 45 L122 28 L128 47 L141 34 L142 55 C149 63 152 76 150 92 C144 78 132 68 110 68 C90 68 76 78 70 92 Z', col)
    default:
      return `<path d="M92 58 C98 54 106 53 112 54" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".45"/>`
  }
}

/* ---------------- accessories & props ---------------- */
function glasses(c: CharacterConfig) {
  const arms = `<path d="M84 92 L71 89 M136 92 L149 89" stroke="${INK}" stroke-width="2.6" stroke-linecap="round"/>`
  switch (c.glasses) {
    case 'round':
      return arms + `<circle cx="94" cy="94" r="11" fill="#fff" fill-opacity=".18" stroke="${INK}" stroke-width="2.8"/><circle cx="126" cy="94" r="11" fill="#fff" fill-opacity=".18" stroke="${INK}" stroke-width="2.8"/><path d="M105 93 Q110 89 115 93" fill="none" stroke="${INK}" stroke-width="2.6"/>`
    case 'square':
      return arms + `<rect x="82" y="85" width="24" height="18" rx="5" fill="#fff" fill-opacity=".18" stroke="${INK}" stroke-width="2.8"/><rect x="114" y="85" width="24" height="18" rx="5" fill="#fff" fill-opacity=".18" stroke="${INK}" stroke-width="2.8"/><path d="M106 92 H114" stroke="${INK}" stroke-width="2.6"/>`
    case 'sunglasses':
      return arms + `<path d="M81 86 H107 V96 C107 104 101 106 94 106 C86 106 81 102 81 96 Z M113 86 H139 V96 C139 102 134 106 126 106 C119 106 113 104 113 96 Z" fill="${INK}" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"/><path d="M107 89 H113" stroke="${INK}" stroke-width="3"/><path d="M86 90 l6 0" stroke="#fff" stroke-width="2" opacity=".6"/>`
    default:
      return ''
  }
}

function headwear(c: CharacterConfig) {
  const col = c.accentColor
  switch (c.headwear) {
    case 'cap':
      return fillPath('M70 82 C70 52 88 40 110 40 C132 40 150 52 150 82 Z', col) +
        fillPath('M66 80 Q110 94 158 80 Q166 84 160 90 Q110 100 64 88 Q60 84 66 80 Z', shade(col, -0.2)) +
        `<circle cx="110" cy="41" r="4" fill="${shade(col, -0.25)}" stroke="${INK}" stroke-width="2"/>`
    case 'beanie':
      return fillPath('M69 86 C69 50 88 36 110 36 C132 36 151 50 151 86 Z', col) +
        fillPath('M66 74 H154 V90 H66 Z', shade(col, -0.18), 'rx="6"') +
        `<circle cx="110" cy="31" r="9" fill="${shade(col, 0.3)}" stroke="${INK}" stroke-width="2.6"/>`
    case 'headphones':
      return `<path d="M70 98 C66 46 154 46 150 98" fill="none" stroke="${INK}" stroke-width="10" stroke-linecap="round"/><path d="M70 98 C66 46 154 46 150 98" fill="none" stroke="${col}" stroke-width="5" stroke-linecap="round"/>` +
        fillPath('M60 86 h14 a4 4 0 0 1 4 4 v20 a4 4 0 0 1 -4 4 h-14 a4 4 0 0 1 -4 -4 v-20 a4 4 0 0 1 4 -4 z', col) +
        fillPath('M146 86 h14 a4 4 0 0 1 4 4 v20 a4 4 0 0 1 -4 4 h-14 a4 4 0 0 1 -4 -4 v-20 a4 4 0 0 1 4 -4 z', col)
    default:
      return ''
  }
}

function backpack(c: CharacterConfig, s: number) {
  if (!c.backpack) return ''
  const col = c.accentColor
  return fillPath(`M${CX - s - 8} 168 C${CX - s - 8} 154 ${CX + s + 8} 154 ${CX + s + 8} 168 L${CX + s + 6} 240 C${CX + s + 6} 248 ${CX - s - 6} 248 ${CX - s - 6} 240 Z`, col)
}
function straps(c: CharacterConfig, s: number) {
  if (!c.backpack) return ''
  const col = shade(c.accentColor, -0.2)
  return `<path d="M${CX - s + 16} 150 L${CX - s + 12} 214 M${CX + s - 16} 150 L${CX + s - 12} 214" stroke="${INK}" stroke-width="9" stroke-linecap="round"/><path d="M${CX - s + 16} 150 L${CX - s + 12} 214 M${CX + s - 16} 150 L${CX + s - 12} 214" stroke="${col}" stroke-width="5" stroke-linecap="round"/>`
}

function prop(c: CharacterConfig, arms: { L: P[]; R: P[] }) {
  const p = c.pose === 'laptop' ? 'laptop' : c.prop
  if (p === 'laptop' && c.pose === 'laptop') {
    return fillPath(`M${CX - 34} 184 H${CX + 34} a5 5 0 0 1 5 5 V222 H${CX - 39} V189 a5 5 0 0 1 5 -5 Z`, '#cbd5e1') +
      fillPath(`M${CX - 46} 222 H${CX + 46} L${CX + 40} 232 H${CX - 40} Z`, '#94a3b8', 'stroke-width="2.6"') +
      `<circle cx="${CX}" cy="203" r="5" fill="#0052cc"/>` +
      hand(arms.L[2], c.skin) + hand(arms.R[2], c.skin)
  }
  const held = c.pose === 'waving' ? arms.L[2] : arms.R[2]
  if (p === 'laptop') {
    const h = arms.L[2]
    return fillPath(`M${h[0] - 6} ${h[1] - 46} h9 a2 2 0 0 1 2 2 v40 h-13 v-40 a2 2 0 0 1 2 -2 z`, '#cbd5e1', 'stroke-width="2.6"') + hand(h, c.skin)
  }
  if (p === 'books') {
    const h = arms.L[2]
    return fillPath(`M${h[0] - 16} ${h[1] - 26} h26 v14 h-26 z`, '#e25555', 'stroke-width="2.4"') +
      fillPath(`M${h[0] - 14} ${h[1] - 12} h26 v13 h-26 z`, '#3b82f6', 'stroke-width="2.4"') +
      `<path d="M${h[0] - 12} ${h[1] - 20} h18 M${h[0] - 10} ${h[1] - 6} h18" stroke="#fff" stroke-width="2"/>` + hand(h, c.skin)
  }
  if (p === 'coffee') {
    const [x, y] = held
    return fillPath(`M${x - 9} ${y - 22} H${x + 9} L${x + 7} ${y + 4} H${x - 7} Z`, '#f8fafc', 'stroke-width="2.5"') +
      fillPath(`M${x - 8} ${y - 13} H${x + 8} L${x + 7.4} ${y - 4} H${x - 7.4} Z`, '#a56a3b', 'stroke-width="2"') +
      fillPath(`M${x - 11} ${y - 27} H${x + 11} V${y - 22} H${x - 11} Z`, '#334155', 'stroke-width="2.2"') +
      `<path class="chx-steam" d="M${x - 3} ${y - 33} q-4 -6 0 -11 M${x + 4} ${y - 32} q-4 -6 0 -11" fill="none" stroke="#94a3b8" stroke-width="2" stroke-linecap="round"/>` +
      hand([x, y - 2], c.skin)
  }
  return ''
}

function expressionExtras(c: CharacterConfig) {
  if (c.expression === 'thinking') {
    return `<circle cx="160" cy="56" r="4" fill="#fff" stroke="${INK}" stroke-width="2.4"/><circle cx="170" cy="42" r="6" fill="#fff" stroke="${INK}" stroke-width="2.4"/><circle cx="184" cy="24" r="9" fill="#fff" stroke="${INK}" stroke-width="2.4"/>`
  }
  if (c.expression === 'excited') {
    return `<path d="M58 54 l-10 -8 M62 42 l-6 -12 M74 34 l-2 -12" stroke="#f2b33d" stroke-width="3.4" stroke-linecap="round"/>`
  }
  return ''
}

/* ---------------- animation stylesheet ---------------- */
export const CHARACTER_CSS = `
.chx-arm,.chx-leg,.chx-bodybob,.chx-eyes{transform-box:view-box}
.chx-anim-idle .chx-eyes,.chx-anim-walk .chx-eyes,.chx-anim-wave .chx-eyes{animation:chx-blink 4.6s infinite}
.chx-anim-idle .chx-bodybob{animation:chx-breathe 3.6s ease-in-out infinite}
.chx-anim-walk .chx-bodybob{animation:chx-bob .9s ease-in-out infinite}
.chx-anim-walk .chx-leg-l{animation:chx-swing .9s ease-in-out infinite}
.chx-anim-walk .chx-leg-r{animation:chx-swing .9s ease-in-out infinite reverse}
.chx-anim-walk .chx-arm-l{animation:chx-swing-arm .9s ease-in-out infinite reverse}
.chx-anim-walk .chx-arm-r{animation:chx-swing-arm .9s ease-in-out infinite}
.chx-anim-wave .chx-arm-r{animation:chx-wave .7s ease-in-out infinite alternate}
.chx-anim-wave .chx-bodybob{animation:chx-breathe 2.4s ease-in-out infinite}
.chx-steam{animation:chx-steam 2.4s ease-in-out infinite}
@keyframes chx-blink{0%,93%,100%{transform:scaleY(1)}95%{transform:scaleY(.1)}}
@keyframes chx-breathe{0%,100%{transform:translateY(0)}50%{transform:translateY(1.5px)}}
@keyframes chx-bob{0%,100%{transform:translateY(0)}50%{transform:translateY(-3px)}}
@keyframes chx-swing{0%,100%{transform:rotate(-9deg)}50%{transform:rotate(9deg)}}
@keyframes chx-swing-arm{0%,100%{transform:rotate(-10deg)}50%{transform:rotate(10deg)}}
@keyframes chx-wave{from{transform:rotate(-8deg)}to{transform:rotate(14deg)}}
@keyframes chx-steam{0%,100%{opacity:.2;transform:translateY(2px)}50%{opacity:.9;transform:translateY(-2px)}}
@media (prefers-reduced-motion:reduce){[class*=chx-anim] *{animation:none!important}}
`

export interface RenderOptions {
  motion?: Motion
  /** force a pose for this render (the crowd walks everyone) */
  pose?: CharacterConfig['pose']
  /** embed the animation stylesheet — needed for <img src="data:…"> */
  standalone?: boolean
  title?: string
  /** crop to head and shoulders */
  crop?: 'full' | 'bust'
}

export function renderCharacterSVG(input: unknown, opts: RenderOptions = {}): string {
  const base = normalizeCharacter(input)
  const c: CharacterConfig = opts.pose ? { ...base, pose: opts.pose } : base
  if (c.pose === 'walking' && c.prop === 'laptop') c.prop = 'none'
  const { s, w } = dims(c)
  const arms = armPoints(c, s)
  const legsSvg = legs(c, w)
  const motion = opts.motion ?? 'none'

  const shoulderL = arms.L[0], shoulderR = arms.R[0]
  const armL = `<g class="chx-arm chx-arm-l" style="transform-origin:${shoulderL[0]}px ${shoulderL[1]}px">${arm(arms.L, c)}${c.pose === 'laptop' ? '' : hand(arms.L[2], c.skin)}</g>`
  const armR = `<g class="chx-arm chx-arm-r" style="transform-origin:${shoulderR[0]}px ${shoulderR[1]}px">${arm(arms.R, c)}${c.pose === 'laptop' ? '' : hand(arms.R[2], c.skin)}</g>`

  const legParts = c.pose === 'walking'
    ? `<g class="chx-leg chx-leg-l" style="transform-origin:98px 252px">${legsSvgFor(c, w, 'L')}</g><g class="chx-leg chx-leg-r" style="transform-origin:122px 252px">${legsSvgFor(c, w, 'R')}</g>${waistOnly(c, w)}`
    : legsSvg

  const head =
    `<ellipse cx="71" cy="97" rx="7.5" ry="10" fill="${c.skin}" stroke="${INK}" stroke-width="3"/>` +
    `<ellipse cx="149" cy="97" rx="7.5" ry="10" fill="${c.skin}" stroke="${INK}" stroke-width="3"/>` +
    `<path d="${FACE_PATH[c.face]}" fill="${c.skin}" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>` +
    (c.expression !== 'neutral' ? `<ellipse cx="86" cy="110" rx="7" ry="4" fill="#f28c8c" opacity=".35"/><ellipse cx="134" cy="110" rx="7" ry="4" fill="#f28c8c" opacity=".35"/>` : '') +
    eyes(c) + brows(c) + nose(c) + facialHair(c) + mouth(c)

  const body =
    `<rect x="99" y="126" width="22" height="30" rx="6" fill="${c.skin}" stroke="${INK}" stroke-width="3"/>` +
    `<path d="M99 140 Q110 146 121 140" stroke="${shade(c.skin, -0.2)}" stroke-width="3" fill="none" opacity=".6"/>` +
    top(c, s, w) + straps(c, s)

  const front = c.pose === 'waving' || c.pose === 'walking'
    ? `${armL}${armR}`
    : `${armL}${armR}`

  const inner =
    `<ellipse cx="110" cy="350" rx="${s + 12}" ry="6" fill="${INK}" opacity=".12"/>` +
    `<g class="chx-bodybob">` +
    backpack(c, s) +
    hairBack(c) +
    legParts +
    body +
    front +
    head +
    hairFront(c) +
    glasses(c) +
    headwear(c) +
    (c.earrings ? `<circle cx="70" cy="110" r="3.4" fill="#f2b33d" stroke="${INK}" stroke-width="1.8"/><circle cx="150" cy="110" r="3.4" fill="#f2b33d" stroke="${INK}" stroke-width="1.8"/>` : '') +
    prop(c, arms) +
    expressionExtras(c) +
    `</g>`

  const vb = opts.crop === 'bust' ? '50 14 120 120' : `0 0 ${VIEW_W} ${VIEW_H}`
  const title = opts.title ? `<title>${escapeXml(opts.title)}</title>` : ''
  const style = opts.standalone && motion !== 'none' ? `<style>${CHARACTER_CSS}</style>` : ''
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}" class="chx-anim-${motion}" role="img" overflow="visible">${title}${style}${inner}</svg>`
}

/* walking pose splits each leg so it can swing on its own */
function legsSvgFor(c: CharacterConfig, _w: number, side: 'L' | 'R') {
  const { L, R } = legPoints(c)
  const pts = side === 'L' ? L : R
  const sd = side === 'L' ? -1 : 1
  if (c.bottom === 'skirt' || c.bottom === 'shorts') {
    let out = tube(pts, 15, c.skin) + shoe(pts[2], c, sd as -1 | 1)
    if (c.bottom === 'shorts') out += tube([pts[0], lerp(pts[0], pts[1], 0.78)], 25, c.bottomColor)
    return out
  }
  return tube(pts, 23, c.bottomColor) + shoe(pts[2], c, sd as -1 | 1)
}
function waistOnly(c: CharacterConfig, w: number) {
  const col = c.bottomColor
  if (c.bottom === 'skirt') {
    return fillPath(`M${CX - w - 1} 246 L${CX + w + 1} 246 L${CX + w + 22} 300 C${CX + 20} 306 ${CX - 20} 306 ${CX - w - 22} 300 Z`, col)
  }
  return fillPath(`M${CX - w - 1} 246 L${CX + w + 1} 246 L${CX + w + 3} 266 L${CX - w - 3} 266 Z`, col)
}

function escapeXml(s: string) {
  return s.replace(/[<>&"']/g, (ch) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;' })[ch]!)
}

const urlCache = new Map<string, string>()
/** data: URL for <img> use (crowd). Cached by config + options. */
export function characterDataUrl(config: unknown, opts: RenderOptions = {}) {
  const key = JSON.stringify(config) + JSON.stringify(opts)
  let url = urlCache.get(key)
  if (!url) {
    url = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(renderCharacterSVG(config, { ...opts, standalone: true }))
    if (urlCache.size > 400) urlCache.clear()
    urlCache.set(key, url)
  }
  return url
}
