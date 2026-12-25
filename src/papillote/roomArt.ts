/**
 * How Papillote looks: the garden, the room and everything that stands in it. All of it follows from a `Room` and the size
 * of a square, so the shift and the building draw the same restaurant. Things are drawn in units of a hundredth of a square.
 */
import { sprite, type Layer } from '../ui/art'
import { asDrawing, picture } from '../ui/picture'
import { chairsOf, isTable, isUsed } from './room'
import { doorOf, FOOTPRINT, type ItemKind, type Placed, type Room, type TableKind } from './types'

type Rect = { x: number; y: number; w: number; h: number }
const n = (v: number) => Math.round(v * 10) / 10
const e = (x: number, y: number, a: number, b = a) => `M${n(x - a)} ${n(y)}A${n(a)} ${n(b)} 0 1 0 ${n(x + a)} ${n(y)}A${n(a)} ${n(b)} 0 1 0 ${n(x - a)} ${n(y)}Z`
const r = (x: number, y: number, w: number, h: number, f: string, rx = 0, s = true) => `<rect x="${n(x)}" y="${n(y)}" width="${n(w)}" height="${n(h)}" rx="${rx}" fill="${f}"${s ? ' filter="url(#s)"' : ''}/>`
const p = (d: string, f: string, s = true) => `<path d="${d}" fill="${f}"${s ? ' filter="url(#s)"' : ''}/>`
const shadow = (id: string, k = 1) => `<filter id="${id}" x="-30%" y="-30%" width="170%" height="170%"><feDropShadow dx="${2 * k}" dy="${3.5 * k}" stdDeviation="${2 * k}" flood-color="#2b1a10" flood-opacity=".38"/></filter>`
const FOREST = '#2c5243', DARK = '#23433a', MOSS = '#3c6a57', BRASS = '#cfa349', CREAM = '#fbf3e2'

// ---- Where the room is on the stage

/** The panel on the right, and the walls around the floor. */
export const PANEL = 188
const LEFT = 12, RIGHT = 24, SILL = 10
/** Squares between the right wall and the panel, where parties wait for a table. */
const STREET = 1.03
/** The size of a square, the top left corner of the floor on the stage and the height of the wall above it. */
export interface Plan { size: number; x: number; y: number; wall: number }
/** The biggest square with which the whole room fits, so a small restaurant is seen from up close. `below` is height taken by something else. */
export function planOf({ cols, rows }: Pick<Room, 'cols' | 'rows'>, below = 0): Plan {
  const width = 1280 - PANEL - LEFT - RIGHT, height = 720 - SILL - below
  const size = Math.floor(Math.min(width / (cols + STREET), height / (rows + (below ? 1.2 : 1.45)))), free = width - cols * size
  const wall = height - rows * size
  return { size, wall, x: Math.round(LEFT + free - Math.max(STREET * size, free / 2)), y: wall }
}

// ---- Furniture

/** The faster version of anything is green with brass. */
const cabinet = (fine: boolean, front = '#8d9a97', top = '#c9d1cd') => r(4, 34, 92, 62, fine ? FOREST : front, 7) + r(1, -10, 98, 52, fine ? '#dfe5df' : top, 8) + (fine ? r(4, 44, 92, 5, BRASS, 0, false) + p(e(86, 85, 6), BRASS, false) : '')
const knobs = (y: number, c: string) => p([22, 40, 58].map(x => e(x, y, 4.5)).join(''), c, false)
/** How far a thing rises above its squares, and its drawing. */
const PIECE: Record<Exclude<ItemKind, TableKind>, [up: number, body: (fine: boolean, busy: boolean) => string]> = {
  stove: [30, (f, busy) => cabinet(f) + p(e(26, 16, 21, 17) + e(74, 16, 21, 17), '#3b444a', false) + p(e(26, 16, 13, 10) + e(74, 16, 13, 10), '#59646b', false) + (busy ? p(e(26, 16, 22, 18), '#f0953c', false) : '')
    + p(e(26, 11, 20, 14), '#46525a') + p(e(26, 10, 15, 9.5), busy ? '#c98a4a' : '#333c42', false) + (busy ? p(e(21, 8, 5, 3) + e(31, 12, 5, 3), '#f2c65a', false) : '') + r(22, 24, 8, 23, '#5a3426', 3)
    + p('M57-4H91V18Q91 27 74 27Q57 27 57 18Z', '#c97a45') + p(e(74, -4, 17, 7), '#d98d52', false) + p(e(74, -9, 4), '#5a3426', false) + knobs(62, f ? BRASS : CREAM) + r(16, 76, 68, 5, f ? BRASS : '#c9d1cd', 2, false)],
  oven: [44, (f, busy) => r(8, -26, 84, 30, f ? MOSS : '#a5b0ad', 7) + knobs(-13, f ? BRASS : CREAM) + cabinet(f) + r(1, -10, 98, 24, f ? MOSS : '#a5b0ad', 8, false) + knobs(2, f ? BRASS : CREAM) + r(12, 24, 76, 58, '#2f373b', 8) + r(18, 30, 64, 44, busy ? '#e08a3c' : '#56626a', 5, false)
    + (busy ? p('M18 66H82V74H18Z', '#b8552a', false) + p('M30 64Q30 46 50 46Q70 46 70 64Z', '#f3cf86', false) : r(18, 54, 64, 3, '#7d8a90', 0, false) + p('M30 30H42L26 74H18V62Z', '#6b7880', false)) + r(18, 82, 64, 6, f ? BRASS : '#dfe5df', 3)],
  grill: [30, (f, busy) => cabinet(f, '#59646b', '#7c888c') + r(9, -4, 82, 40, '#2b3034', 5, false) + r(13, 0, 74, 32, busy ? '#d9592e' : '#6b3b30', 3, false) + (busy ? p(e(30, 20, 12, 7) + e(62, 12, 15, 8), '#ffb347', false) : '')
    + [18, 30, 42, 54, 66, 78].map(x => r(x, -4, 4.5, 40, '#2b3034', 0, false)).join('') + (busy ? p('M30 12Q34 0 50 4Q66 4 64 16Q58 28 42 25Q30 24 30 12Z', '#8a4a30') + p('M38 9L44 21L48 21L42 8ZM50 7L56 20L60 18L54 7Z', '#4a2418', false) : '') + knobs(60, f ? BRASS : '#dfe5df') + r(12, 74, 76, 5, f ? BRASS : '#8d9a97', 2, false)],
  // A cook at the board has the knife in hand.
  board: [22, (f, busy) => r(4, 34, 92, 62, f ? FOREST : '#b98350', 7) + r(1, -10, 98, 52, '#f0dfbf', 8) + (f ? r(4, 44, 92, 5, BRASS, 0, false) : '') + r(11, -4, 66, 39, '#c08c5a', 7) + r(15, 0, 58, 31, '#cf9f6b', 5, false)
    + p(e(30, 18, 11, 10), '#ea463d') + p(e(27, 15, 4, 3), '#ff9d8c', false) + p(e(50, 12, 8, 7) + e(58, 21, 8, 7), '#7fb54a') + p(e(50, 12, 4.5, 4) + e(58, 21, 4.5, 4), '#d9ecaa', false)
    + (busy ? p('M34-12L64 6L60 13Q44 8 30-5Z', '#e8edec') + p('M20-20L35-12L31-5L16-13Z', '#5a3426') : p('M81-4H91V22Q82 18 81 8Z', '#e8edec') + r(82, 20, 8, 18, '#5a3426', 3))
    + r(12, 54, 34, 34, f ? MOSS : '#cc9c69', 4, false) + r(54, 54, 34, 34, f ? MOSS : '#cc9c69', 4, false) + p(e(41, 70, 3) + e(59, 70, 3), BRASS, false)],
  pass: [24, f => r(6, 34, 88, 62, FOREST, 6) + r(13, 52, 74, 36, MOSS, 4, false) + r(0, -12, 100, 56, BRASS, 9) + r(5, -8, 90, 47, '#f6efe0', 6, false) + (f ? p(e(50, 70, 13), BRASS) + p(e(50, 70, 8), '#ffe08a', false) : '')],
  flowers: [70, () => p(e(50, 90, 30, 9), '#5a341f33', false) + p('M50 60Q8 50 14 14Q38 20 50 60ZM50 60Q92 50 86 14Q62 20 50 60ZM50 58Q22 20 48-28Q80 18 50 58Z', '#4f8a55') + p('M50 58Q18 24 24-12Q48 14 50 58ZM50 58Q82 24 78-12Q54 14 50 58Z', '#6fa865')
    + [[22, 2], [77, 0], [50, -26], [36, 20], [65, 22]].map(([x, y], i) => p([0, 1, 2, 3, 4].map(k => e(x + 8 * Math.cos(k * 1.257), y + 8 * Math.sin(k * 1.257), 6.5)).join(''), i % 2 ? CREAM : '#e58a76') + p(e(x, y, 4.5), '#f0b92e', false)).join('') + p('M26 54H74L67 92Q50 98 33 92Z', '#c97a52') + r(22, 48, 56, 13, '#d98d64', 5)],
  lamp: [110, () => p(e(50, -46, 62), '#ffe08a40', false) + p(e(50, -46, 42), '#ffe08a50', false) + p(e(50, 88, 24, 8), BRASS) + r(47, -34, 6, 120, BRASS, 3) + p('M20-30L34-78H66L80-30Q50-20 20-30Z', '#f8dc93') + p('M20-30L22-37Q50-27 78-37L80-30Q50-20 20-30Z', '#e0b45a', false)],
  carpet: [0, () => r(8, 8, 284, 284, '#a34f3f', 18) + r(20, 20, 260, 260, '#f0dfbf', 12, false) + r(27, 27, 246, 246, '#b9604c', 9, false) + r(44, 44, 212, 212, '#c97560', 6, false)
    + Array.from({ length: 16 }, (_, i) => { const at = 36 + i % 4 * 76, [x, y] = [[at, 36], [264, at], [300 - at, 264], [36, 300 - at]][i >> 2]; return p(`M${x} ${y - 7}L${x + 7} ${y}L${x} ${y + 7}L${x - 7} ${y}Z`, '#f3d79a', false) }).join('')],
  picture: [0, () => r(6, 14, 88, 70, BRASS, 5) + r(14, 22, 72, 54, '#bfe0e6', 2, false) + p(e(68, 36, 7), '#ffe08a', false) + p('M14 60L34 38L52 58L62 48L86 66V76H14Z', '#6fa36a', false) + p('M14 68Q40 58 86 70V76H14Z', '#3f7a55', false)],
}
const chair = (x: number, y: number) => r(x - 27, y + 6, 54, 56, '#8a5a33', 12) + r(x - 19, y + 15, 38, 38, '#a87442', 7, false) + r(x - 25, y + 70, 7, 26, '#7a4c2a', 2) + r(x + 18, y + 70, 7, 26, '#7a4c2a', 2) + r(x - 29, y + 56, 58, 22, '#3f7a62', 8)
const cloth = (h: number) => p(`M88 ${h * 100 - 34}V${h * 100 - 8}Q100 ${h * 100 + 4} 114 ${h * 100 - 7}Q132 ${h * 100 + 6} 150 ${h * 100 - 6}Q168 ${h * 100 + 6} 186 ${h * 100 - 7}Q200 ${h * 100 + 4} 212 ${h * 100 - 8}V${h * 100 - 34}Z`, '#dccfae')
  + r(86, 6, 128, h * 100 - 28, '#fffaf0', 20) + r(139, 6, 22, h * 100 - 28, '#7fa58c', 0, false) + p(`M139 ${h * 100 - 22}H161V${h * 100 - 6}L150 ${h * 100 + 2}L139 ${h * 100 - 6}Z`, '#5f8c73', false)

function body(kind: ItemKind, fine: boolean, busy: boolean): [up: number, body: string] {
  if (!isTable(kind)) return [PIECE[kind][0], PIECE[kind][1](fine, busy)]
  return [10, chairsOf({ kind, x: 0, y: 0 }).map(c => chair(c.x ? 252 : 48, c.y * 100)).join('') + cloth(FOOTPRINT[kind].h)]
}
/** Room for shadows around a thing. */
const MARGIN = 20
/** A picture of one thing `size` big, and where it belongs from the top left corner of its squares. A table comes with its chairs. */
export function pieceArt(kind: ItemKind, size: number, level: Placed['level'] = 1, busy = false): Rect & { src: string } {
  const { w, h } = FOOTPRINT[kind], [up, drawing] = body(kind, level === 2, busy), wide = w * 100 + 2 * MARGIN, high = h * 100 + up + MARGIN, k = size / 100
  const src = picture(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${-MARGIN} ${-up} ${wide} ${high}" width="${n(wide * k)}" height="${n(high * k)}">${shadow('s', 1.5)}${drawing}</svg>`)
  return { src, x: -MARGIN * k, y: -up * k, w: wide * k, h: high * k }
}
/** Things so tall that people behind them must be hidden, and things that change. The view shows them one by one, the rest is part of the background. */
export const standsAlone = (kind: ItemKind) => !isTable(kind) && (isUsed(kind) || kind === 'flowers' || kind === 'lamp')
/** Pictures hang high enough for the wainscot below them. */
export const pictureTop = ({ wall, size }: Plan) => -Math.min(wall * .97, wall * .67 + size * .5)

// ---- The room

/**
 * The garden, the empty room and the given things in it, as one picture as big as the stage. While building, the room changes
 * all the time and nothing in it moves, so there it stays a drawing (`still`): a bitmap of every layout would only fill the memory.
 */
export function roomArt(room: Room, plan: Plan, things: readonly Placed[] = [], still = false): string {
  const { size, x, y } = plan
  const drawn = [...things].sort((a, b) => Number(b.kind === 'carpet') - Number(a.kind === 'carpet') || a.y - b.y).map(i => {
    const top = i.kind === 'picture' ? pictureTop(plan) : i.y * size
    return `<g transform="translate(${n(i.x * size)} ${n(top)}) scale(${size / 100})">${body(i.kind, i.level === 2, false)[1].replaceAll('#s)', '#t)')}</g>`
  }).join('')
  return (still ? asDrawing : picture)(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 720" width="1280" height="720">${shadow('s')}${shadow('t', 1.5)}${garden(room, plan)}<g transform="translate(${x} ${y})">${shell(room, plan)}${drawn}</g></svg>`)
}

function shell(room: Room, { size: S, wall }: Plan): string {
  const { cols, rows, edge, items } = room, W = cols * S, H = rows * S, E = edge * S
  let b = r(-LEFT, -wall, W + LEFT + RIGHT, wall + H + SILL, DARK, 5)
  // Kitchen: small tiles, four in a square
  b += r(0, 0, E, H, '#c7d3cb', 0, false)
  for (let i = 0; i < edge * 2; i++) for (let j = 0; j < rows * 2; j++) b += r(i * S / 2 + .8, j * S / 2 + .8, S / 2 - 1.6, S / 2 - 1.6, (i + j) % 2 ? '#dce5dd' : '#f3f4ec', 2, false)
  // Dining room: honey boards
  const x0 = E + S, D = W - x0, plank = S / 3, tone = ['#dca965', '#d5a05b', '#e0b06f', '#d8a560']
  for (let j = 0; j < rows * 3; j++) {
    b += r(x0, j * plank, D, plank + .5, tone[j * 7 % 4], 0, false) + r(x0, j * plank, D, 1.3, '#b9833f', 0, false)
    for (let x = (j * 137) % 230; x < D; x += 230) b += r(x0 + x, j * plank, 1.5, plank, '#b9833f', 0, false)
  }
  // The kitchen edge: dark tiles between two brass strips
  b += r(E, 0, S, H, '#3d6a58', 0, false)
  for (let j = 0; j < rows * 2; j++) b += p(`M${E + S / 2} ${n(j * S / 2 + 4)}L${n(E + S * .75 - 4)} ${n((j + .5) * S / 2)}L${E + S / 2} ${n((j + 1) * S / 2 - 4)}L${n(E + S / 4 + 4)} ${n((j + .5) * S / 2)}Z`, '#53836e', false)
  b += r(E - 2.5, 0, 5, H, BRASS, 0, false) + r(E + S - 2.5, 0, 5, H, BRASS, 0, false)
  // Kitchen wall: glazed tiles and a shelf with copper pans
  const lines = Math.round(wall / 20), th = wall / lines, tw = th * 2, shelf = -wall * .76
  b += r(0, -wall, E, wall, '#b7cfc4', 0, false)
  for (let j = 0; j < lines; j++) for (let x = j % 2 ? -tw / 2 : 0; x < E; x += tw) {
    const from = Math.max(0, x), to = Math.min(E, x + tw)
    b += r(from + .8, -wall + j * th + .8, Math.max(0, to - from - 1.6), th - 1.6, (j * 3 + Math.round(x / tw)) % 5 ? '#e4efe8' : '#d3e4da', 2, false)
  }
  b += r(S * .15, shelf, E - S * .3, 7, '#a87442', 3)
  for (let i = 0; i < edge * 2 - 1; i++) {
    const x = S * (.5 + i * .5)
    b += i % 3 === 1 ? p(e(x - 5, shelf - 15, 6) + e(x + 5, shelf - 15, 6) + e(x, shelf - 19, 6), '#6fa865') + p(`M${x - 8} ${n(shelf - 12)}H${x + 8}L${x + 6} ${n(shelf)}H${x - 6}Z`, '#e58a76')
      : r(x - 1.5, -wall * .72, 3, 13, '#8a5a3c', 0, false) + p(e(x, -wall * .72 + 20, 9), i % 2 ? '#c97a45' : '#d98d52')
  }
  // Dining wall: cream above, wainscot below, windows where no picture hangs
  b += r(x0, -wall, D, wall, '#f5e8cb', 0, false) + r(x0, -wall * .34, D, wall * .34, '#3a6b57', 0, false) + r(x0, -wall * .36, D, 5, BRASS)
  for (let x = x0 + 5; x < W - S / 3; x += S / 2) b += r(x, -wall * .27, S / 2 - 9, wall * .19, '#467a65', 3, false)
  const hung = new Set(items.filter(i => i.kind === 'picture').map(i => i.x))
  for (let c = edge + 1; c < cols - 1;) if (hung.has(c) || hung.has(c + 1)) c++; else { b += pane((c + .24) * S, -wall * .93, S * 1.52, wall * .52); c += 2 }
  // Post where the two walls meet, and shade under the walls
  b += r(E + S * .12, -wall, S * .76, wall, '#2f5a49') + r(E + S * .05, -wall * .12, S * .9, wall * .12, DARK) + r(E + S * .05, -wall, S * .9, 9, BRASS) + r(0, 0, W, 7, '#2b1a1026', 0, false)
  // Right wall with the door
  const y = doorOf(room).y * S
  b += r(W, -wall, RIGHT, wall + H + SILL, FOREST) + r(W, y - 6, RIGHT, S + 12, BRASS, 3) + r(W, y + 2, RIGHT, S - 4, '#cfe6c0', 0, false)
  b += r(W - S * .84, y + S * .13, S * .78, S * .74, '#3f7a62', 6) + r(W - S * .77, y + S * .2, S * .64, S * .6, '#7fa58c', 4, false) + p(`M${W - S * .28} ${y + S * .3}L${W - S * .62} ${y + S * .5}L${W - S * .28} ${y + S * .7}Z`, '#e8f0dc', false)
  return b + r(-LEFT, H, W + LEFT + RIGHT, SILL, DARK, 0, false)
}
const pane = (x: number, y: number, w: number, h: number) => r(x, y, w, h, '#fffaf0', 6) + r(x + 6, y + 6, w - 12, h - 12, '#bfe3ee', 3, false) + p(e(x + w * .3, y + h * .36, w * .1, 5) + e(x + w * .38, y + h * .3, w * .08, 6), '#fff', false)
  + p(`M${x + 6} ${y + h - 6}V${y + h * .66}Q${x + w * .25} ${y + h * .45} ${x + w * .48} ${y + h * .68}Q${x + w * .72} ${y + h * .48} ${x + w - 6} ${y + h * .7}V${y + h - 6}Z`, '#8fbf78', false) + r(x + w / 2 - 2.5, y + 5, 5, h - 10, '#fffaf0', 0, false)
  + p(`M${x - 5} ${y - 3}H${x + w * .2}Q${x + w * .17} ${y + h * .6} ${x - 5} ${y + h * .8}ZM${x + w + 5} ${y - 3}H${x + w * .8}Q${x + w * .83} ${y + h * .6} ${x + w + 5} ${y + h * .8}Z`, '#d98d72')

/** What is around a restaurant that does not fill the picture: a lawn, bushes and a path to the door. */
function garden(room: Room, { size: S, x: left, y: top }: Plan): string {
  const y = top + doorOf(room).y * S, x = left + room.cols * S + RIGHT, end = 1280 - PANEL
  let b = r(0, 0, 1280, 720, '#a9c38c', 0, false)
  for (let i = 0; i < 90; i++) b += p(`M${(i * 173) % 1110} ${(i * 97) % 720}l3-9l3 9l4-7l1 7Z`, '#94b276', false)
  for (let k = 0; x + k * 38 < end; k++) b += r(x + k * 38 - 4, y + 6 + (k % 2) * 3, 34, S * .42, '#e9dcc0', 6) + r(x + k * 38 + 6, y + S * .52, 34, S * .4, '#ddceb0', 6)
  const bush = (a: number, c: number, s: number) => p(e(a, c, 30 * s, 24 * s) + e(a + 26 * s, c + 8 * s, 26 * s, 20 * s) + e(a - 24 * s, c + 10 * s, 24 * s, 18 * s), '#5f9460') + p(e(a - 6 * s, c - 6 * s, 13 * s, 9 * s) + e(a + 26 * s, c + 2 * s, 10 * s, 7 * s), '#7bb074', false) + p(e(a - 18 * s, c + 8 * s, 4) + e(a + 8 * s, c + 6 * s, 4) + e(a + 30 * s, c + 12 * s, 4), CREAM, false)
  // Parties wait below the door, so nothing grows there.
  const side = (middle: number, gap: number, free: (c: number) => boolean) => { if (gap > 50) for (const [c, s] of [[70, 1], [250, .8], [420, 1.1], [640, 1]]) if (free(c)) b += bush(middle, c, s * Math.min(1, gap / 115)) }
  side((left - LEFT) / 2 - 3, left - LEFT, () => true)
  side((x + end) / 2 + 2, end - x, c => c < y - 60 || c > y + S * 3.2)
  return b
}

// ---- Signs for the work that waits, and a plate somebody has finished

const SIGNS = {
  order: [['M-30-32H24V44H-30Z', '#fffaf0'], ['M-34-40H28V-26H-34Z', '#c9604b'], ['M-20-12H14V-6H-20ZM-20 4H8V10H-20ZM-20 20H0V26H-20Z', '#a89a84', 1], ['M36-20L48-10L18 28L4 34L8 18Z', '#4c8fb0']],
  cook: [['M-50-2H50V10H-50Z', '#8a3a2c'], ['M-36-10H36V24Q36 40 20 40H-20Q-36 40-36 24Z', '#c9604b'], [e(0, -10, 38, 10), '#dd7a64'], [e(0, -21, 7, 5), '#8a3a2c'], ['M-18-26Q-28-36-18-46L-13-44Q-21-36-13-28ZM14-26Q4-36 14-46L19-44Q11-36 19-28Z', '#8d9a97', 1]],
  carry: [[e(0, 28, 50, 13), '#fffaf0'], ['M-38 24Q-38-28 0-28Q38-28 38 24Z', '#7f9a92'], [e(0, -34, 8), '#5f7a72'], ['M-26 14Q-24-14-4-18L-3-13Q-16-8-18 14Z', '#c5d6d0', 1]],
  clear: [[e(-2, 28, 48, 17), '#fffaf0'], [e(-2, 26, 34, 10), '#e0d4bd', 1], ['M-34-6L18-34Q24-37 28-31L38-12Q41-6 35-3L-14 24Q-20 27-24 20L-36 2Q-39-3-34-6Z', '#f0b92e'], [e(-14, 4, 4.5) + e(4, -8, 5) + e(20, -18, 4) + e(14, -2, 3.5) + e(-6, 12, 3), '#c98f1c', 1], [e(-30, 18, 9) + e(-18, 29, 7) + e(-40, 28, 6), '#d6ecf2']],
  calm: [['M0 42Q-48 8-42-18Q-34-44-10-34Q-2-30 0-22Q2-30 10-34Q34-44 42-18Q48 8 0 42Z', '#d9594c'], ['M-32-14Q-28-30-14-28L-14-23Q-24-22-26-12Z', '#f7b0a4', 1]],
} satisfies Record<string, Layer[]>
export type SignId = keyof typeof SIGNS
export const signArt = (id: SignId) => sprite(`papillote_sign_${id}`, SIGNS[id])
export const finishedArt = () => sprite('papillote_finished', [[e(0, 22, 56, 26), '#fffaf0'], [e(0, 20, 43, 18), '#e6dcc8', 1], [e(-14, 18, 9, 4) + e(12, 24, 12, 4), '#c98a4a', 1], ['M20-4L34 26L38 24L25-5Z', '#a5b0ad']])
