/** PROTOTYPE: drawings of the bistro, in the same paper style as the rest of the game. */
import { itemArt, sprite, type Layer } from '../ui/art'
import type { ItemId } from '../game/content'
import { TABLE_X } from './shift'
import type { BistroItem, DishId, Setup } from './content'

const e = (x: number, y: number, a: number, b = a) => `M${x - a} ${y}A${a} ${b} 0 1 0 ${x + a} ${y}A${a} ${b} 0 1 0 ${x - a} ${y}Z`
/** A dish in opened parchment on a plate. */
const open = (food: Layer[]): Layer[] => [
  [e(0, 28, 54, 18), '#fffaf0'], [e(0, 26, 42, 11), '#e9dfcf', 1], ['M-46 16Q-40-24-14-22Q0-32 14-22Q40-24 46 16Z', '#e8cf9f'], ...food,
  ['M-52 8L-40 13Q-20 24 0 20Q20 24 40 13L52 8L46 22Q30 38 0 38Q-30 38-46 22Z', '#f3e0b8'], ['M-30 25Q0 34 30 25L29 28Q0 37-30 28Z', '#cfae74', 1],
]
const slice = (x: number, y: number): Layer[] => [[e(x, y, 11), '#f2c230'], [e(x, y, 8), '#fdeb9a', 1]]
const DISH: Record<DishId, Layer[]> = {
  salmon: open([['M-34 14Q-34-10-8-12Q28-14 36 6L34 18H-34Z', '#f0865e'], ['M-22 12Q-20-4-6-9L-2-9Q-14-2-15 12ZM0 12Q2-4 14-9L18-8Q8-2 7 12Z', '#fbc0a0', 1],
    ...slice(-14, 2), ...slice(8, -3), ['M20 10Q18-8 30-20L32-18Q24-6 24 10ZM22-2L14-10L16-12L24-5ZM25 0L36-6L37-3L25 4Z', '#5cb045']]),
  vegetables: open([['M-36 14Q-34-8-22-8L-6 16Z', '#f58a2c'], [e(-4, 2, 13, 15), '#ea463d'], [e(16, 4, 14, 12), '#7fb54a'], [e(16, 4, 9, 7), '#d9ecaa', 1],
    ['M-26-4Q-18-22-8-10L-14 4Z', '#b0569c'], ['M26 12Q26-8 38-2L38 14Z', '#f5c534']]),
  chicken: open([['M-32 16Q-38-8-12-13Q14-20 28-4Q38 6 32 16Z', '#dfa24c'], ['M-20-2L-8-8L-5-5L-17 2ZM-4 0L10-8L13-5L0 4ZM12 4L24-2L26 2L15 8Z', '#a8682a', 1],
    ['M-30 4C-30-12-8-12-8 4Q-19 9-30 4Z', '#c9684a'], ['M10 0C10-14 30-14 30 0Q20 5 10 0Z', '#c9684a']]),
  pear: open([['M-8 16Q-32 12-28-2Q-24-10-18-14Q-14-26-6-20Q2-10 4 0Q8 12-8 16Z', '#dfe08a'], ['M10 16Q-6 10 2-2Q8-10 12-14Q18-24 25-18Q30-8 33 2Q34 14 10 16Z', '#e9e69c'],
    ['M-8-20L-12-31L-8-33L-4-21Z', '#6b4226'], ['M-26 4Q-14-6-4 4T18 2T34 8L32 14Q16 6 6 12T-14 11T-26 12Z', '#e8a020']]),
}
const parcel = (h: number, paper: string, fold: string): Layer[] => [
  ['M-54 6L-40 16V28L-55 34ZM54 6L40 16V28L55 34Z', fold], [`M-44 22Q-44 ${18 - h}-18 ${14 - h}Q0 ${6 - h} 18 ${14 - h}Q44 ${18 - h} 44 22Q42 38 0 38Q-42 38-44 22Z`, paper],
  [`M-36 ${20 - h * .45}Q0 ${28 - h * .45} 36 ${20 - h * .45}L36 ${23 - h * .45}Q0 ${32 - h * .45}-36 ${23 - h * .45}ZM-20 ${14 - h * .7}L-16 ${26 - h * .5}H-14L-17 ${14 - h * .7}ZM16 ${14 - h * .7}L13 ${26 - h * .5}H15L19 ${14 - h * .7}Z`, fold, 1],
]
const PARCEL = { flat: parcel(6, '#f3e0b8', '#cfae74'), rising: parcel(20, '#efd49c', '#c99b5a'), done: parcel(36, '#f0c878', '#c28a3c'), dry: parcel(24, '#a8703c', '#6b3f22') }
export type ParcelLook = keyof typeof PARCEL

const ITEM: Record<Exclude<BistroItem, ItemId>, Layer[]> = {
  salmon: [['M-46 18Q-44-18-8-26Q30-32 46-8L40 22Q0 38-46 18Z', '#f0865e'], ['M-46 18Q0 38 40 22L46-8L49 2L44 30Q0 48-45 28Z', '#8d99a6'],
    ['M-30 14Q-26-10-6-20L0-21Q-18-8-21 17ZM-6 19Q-2-8 16-24L22-23Q6-6 4 20ZM18 18Q20-4 34-19L39-15Q28-2 27 16Z', '#fbc0a0', 1]],
  lemon: [['M-46 0Q-40-6-34-12Q-14-36 14-28Q34-22 40-4L48 2L40 8Q32 32 4 32Q-24 32-36 10Z', '#f7d23c'], [e(12, 4, 26), '#f2c230'], [e(12, 4, 22), '#fdf3c0', 1],
    ['M12 2L4-14Q12-18 20-14ZM14 3L26-10Q33-4 32 4ZM14 7L31 9Q28 19 20 22ZM12 8L16 24Q8 26 2 22ZM9 6L-1 19Q-8 12-8 6ZM9 3L-8 2Q-6-8 0-12Z', '#f7d23c', 1]],
  dill: [['M-4 48Q-6 6 2-46L6-45Q2 6 2 48Z', '#4f8f3c'], [[[-1, -30, -20, -46], [2, -30, 24, -44], [-2, -14, -32, -32], [1, -14, 34, -28], [-3, 4, -38, -12], [0, 4, 38, -8], [-3, 22, -32, 8], [0, 22, 32, 10]]
    .map(([x, y, a, b]) => `M${x} ${y}L${a} ${b}L${(a + x) / 2 + 3} ${(b + y) / 2 + 4}ZM${(a + x) / 2} ${(b + y) / 2}L${a} ${b + 14}L${(a + x) / 2 + 4} ${(b + y) / 2 + 6}Z${e(a, b, 5)}${e(a, b + 12, 4)}`).join(''), '#5cb045']],
  chicken: [['M14 14L38 34Q50 30 48 40Q46 46 40 45Q40 54 32 50Q28 46 31 41L8 24Z', '#fbf3e2'], ['M-40-8Q-38-40-4-40Q28-38 28-8Q28 14 16 26Q0 34-18 24Q-40 14-40-8Z', '#e8a55c'], ['M-30-10Q-28-30-8-32L-6-27Q-22-24-24-8Z', '#f8d3a0', 1],
    [e(8, -14, 3) + e(-4, 2, 3) + e(12, 6, 3), '#c07a34', 1]],
  zucchini: [['M-46 20Q-50 8-38 0L22-34Q36-40 42-28Q46-18 34-10L-26 30Q-40 36-46 20Z', '#5c9440'], ['M36-32L46-44L52-38L42-26Z', '#8cae4a'], ['M-32 16L26-24L28-21L-30 20Z', '#9ccb70', 1], [e(12, 26, 21, 19), '#5c9440'], [e(12, 26, 17, 15), '#e3f0b4', 1],
    [e(6, 22, 2.5, 3.5) + e(17, 21, 2.5, 3.5) + e(12, 32, 3.5, 2.5), '#b9cf7c', 1]],
  pear: [['M-2-26L-6-46L1-48L5-28Z', '#6b4226'], ['M0-32Q16-32 16-12Q18 0 30 10Q40 42 0 44Q-40 42-30 10Q-18 0-16-12Q-16-32 0-32Z', '#c9d256'], ['M3-36Q14-52 30-42Q20-28 3-36Z', '#6fa35a'], [e(-16, 18, 6, 11), '#eef0a8', 1]],
  honey: [['M-30-20H30Q38-12 38 2V30Q38 44 24 44H-24Q-38 44-38 30V2Q-38-12-30-20Z', '#eda323'], ['M-32-40H32V-20H-32Z', '#c9604b'], ['M-24 0H24V30H-24Z', '#fff4dc', 1], ['M0 4L10 10V21L0 27L-10 21V10Z', '#eda323', 1]],
}
export const bistroItemArt = (id: BistroItem) => id in ITEM ? sprite(`bistro_${id}`, ITEM[id as keyof typeof ITEM]) : itemArt(id as ItemId)
export const bistroDishArt = (id: DishId) => sprite(`bistro_dish_${id}`, DISH[id])
export const parcelArt = (look: ParcelLook) => sprite(`parcel_${look}`, PARCEL[look])

const uri = (svg: string) => `data:image/svg+xml,${encodeURIComponent(svg)}`
const FILTER = '<filter id="s" x="-30%" y="-30%" width="170%" height="170%"><feDropShadow dx="2" dy="3.5" stdDeviation="2" flood-color="#2b1a10" flood-opacity=".38"/></filter>'
export const clothArt = () => uri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 120" width="240" height="120">${FILTER}<path d="M12 44V74Q24 92 38 84Q54 104 74 94Q94 112 120 100Q146 112 166 94Q186 104 202 84Q216 92 228 74V44Z" fill="#e3d3b4" filter="url(#s)"/><ellipse cx="120" cy="46" rx="108" ry="40" fill="#fbf3e2"/></svg>`)

/** Positions shared by the painting and the clickable parts. */
export const OVEN = (n: number, i: number) => ({ x: 467 + (i - (n - 1) / 2) * 98 - 44, y: 526 })
export const PASS = (n: number, i: number) => ({ x: 842 + (i - (n - 1) / 2) * (n > 3 ? 69 : 90), y: 542 })

export function roomArt({ tables, pass }: Setup): string {
  const r = (x: number, y: number, w: number, h: number, f: string, rx = 0, s = true) =>
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${f}"${s ? ' filter="url(#s)"' : ''}/>`
  let b = r(0, 0, 1280, 720, '#8f5f45', 0, false)
  for (let i = 0; i < 9; i++) for (let j = 0; j < 13; j++) if ((i + j) % 2) b += `<path d="M${j * 80} ${150 + i * 40}l40-20 40 20-40 20Z" fill="#9c6a4d"/>`
  b += r(-10, -10, 1020, 160, '#6b2f3a') + r(-10, 112, 1020, 38, '#54232d') + r(-10, 106, 1020, 8, '#dfb04e')
  ;[70, 390, 710].forEach((x, i) => {
    b += r(x, 14, 170, 84, '#dfb04e', 8) + r(x + 7, 21, 156, 70, '#26344f', 4) + [[30, 38], [66, 54], [110, 74], [48, 76], [138, 36]].map(([a, c]) => `<circle cx="${x + a}" cy="${c}" r="1.8" fill="#fff"/>`).join('')
      + (i === 2 ? `<circle cx="${x + 122}" cy="46" r="11" fill="#f6e6b4"/>` : '') + r(x + 82, 21, 5, 70, '#dfb04e', 0, false)
  })
  for (const x of [315, 635, 940]) b += `<circle cx="${x}" cy="58" r="56" fill="#ffd968" opacity=".16"/>` + r(x - 3, 64, 6, 20, '#dfb04e') + `<path d="M${x - 20} 66L${x - 11} 36H${x + 11}L${x + 20} 66Z" fill="#f6dc9a" filter="url(#s)"/>`
  for (const x of TABLE_X[tables]) b += `<ellipse cx="${x}" cy="296" rx="128" ry="62" fill="#6f4433"/>`
  b += r(0, 480, 1000, 250, '#8a5a3c') + r(-10, 466, 1020, 214, '#efdcb8', 10)
  b += r(26, 486, 206, 172, '#c08c5a', 12) + r(33, 493, 192, 158, '#cc9c69', 8, false)
  b += r(262, 482, 410, 182, '#4d5661', 14) + r(262, 482, 410, 34, '#6a7480', 14, false)
  for (const x of [586, 612, 638]) b += `<circle cx="${x}" cy="499" r="8" fill="#fbf3e2"/>`
  b += r(700, 486, 284, 172, '#c3cbc9', 12) + r(707, 493, 270, 158, '#d9dfdc', 8, false)
  for (let i = 0; i < pass; i++) { const p = PASS(pass, i); b += `<ellipse cx="${p.x}" cy="${p.y + 8}" rx="${pass > 3 ? 30 : 38}" ry="30" fill="#b9c2bf"/>` }
  b += r(1000, -10, 300, 740, '#a9744f')
  return uri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 720" width="1280" height="720">${FILTER}${b}</svg>`)
}
