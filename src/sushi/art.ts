/** Drawings of the sushi bar, in the same paper style as the rest of the game. */
import { sprite, type Layer } from '../ui/art'
import { picture } from '../ui/picture'
import { bistroItemArt } from '../bistro/art'
import { BELT, SEATS, START, type Kind, type SushiStockId } from './content'

const e = (x: number, y: number, a: number, b = a) => `M${x - a} ${y}A${a} ${b} 0 1 0 ${x + a} ${y}A${a} ${b} 0 1 0 ${x - a} ${y}Z`
/** Kinds must be told apart at a glance: each has its own plate, its own wrapping and its own outline. */
const COLOUR: Record<Kind, { plate: string; wrap: string; mark: string; filling: string; light: string }> = {
  cucumber: { plate: '#8fd14f', wrap: '#1c2b25', mark: '#3c5248', filling: '#4fae35', light: '#d5eaa0' },
  salmon: { plate: '#2473c4', wrap: '#ff7a33', mark: '#ffe6d2', filling: '#ff7a33', light: '#ffc9a3' },
  avocado: { plate: '#ffc814', wrap: '#6f9a1e', mark: '#d9ec7c', filling: '#c5dc4a', light: '#f2f7b4' },
  shrimp: { plate: '#e8327f', wrap: '#fff6ea', mark: '#ff9d8a', filling: '#ff8570', light: '#ffd9cf' },
  tuna: { plate: '#fffaf0', wrap: '#a3122a', mark: '#e0566a', filling: '#c2182f', light: '#f08a98' },
}
const RICE = '#fffdf5'
/** What sticks out of the roll: a shrimp tail, or a stick of cucumber. */
const topping = (x: number, y: number, k: Kind): Layer[] => k === 'shrimp'
  ? [[`M${x - 5} ${y - 6}Q${x - 6} ${y - 20} ${x - 17} ${y - 31}Q${x - 5} ${y - 34} ${x} ${y - 25}Q${x + 6} ${y - 35} ${x + 17} ${y - 30}Q${x + 6} ${y - 19} ${x + 6} ${y - 6}Z`, '#ef4f35']]
  : k === 'cucumber' ? [[`M${x - 6} ${y - 5}L${x - 9} ${y - 25}L${x + 1} ${y - 27}L${x + 5} ${y - 5}Z`, '#4fae35'], [`M${x - 5} ${y - 7}L${x - 7} ${y - 23}L${x - 3} ${y - 24}L${x - 1} ${y - 7}Z`, '#c5e88a', 1]] : []
const maki = (x: number, y: number, k: Kind): Layer[] => {
  const c = COLOUR[k], stripe = (at: number) => `M${x + at} ${y + 2}h6l-4 22h-6Z`
  return [
    [`M${x - 25} ${y - 7}V${y + 13}A25 14 0 0 0 ${x + 25} ${y + 13}V${y - 7}Z`, c.wrap], [stripe(-17) + stripe(-3) + stripe(11), c.mark, 1],
    [e(x, y - 7, 25, 15), c.wrap, 1], [e(x, y - 7, 20, 11.5), RICE, 1], [e(x, y - 7, 13, 7.5), c.filling, 1], [e(x - 3, y - 9, 5, 2.5), c.light, 1], ...topping(x, y, k),
  ]
}
const squashed = (x: number, y: number, k: Kind): Layer[] => {
  const c = COLOUR[k]
  return [
    [`M${x - 27} ${y - 1}L${x - 20} ${y + 18}Q${x} ${y + 28} ${x + 24} ${y + 13}L${x + 22} ${y - 15}Z`, c.wrap], [`M${x - 14} ${y + 6}h6l0 15h-6ZM${x + 4} ${y + 6}h6l-1 14h-6Z`, c.mark, 1],
    [`M${x - 25} ${y - 2}Q${x - 14} ${y - 21} ${x + 20} ${y - 15}Q${x + 25} ${y - 2} ${x + 5} ${y + 5}Q${x - 14} ${y + 9} ${x - 25} ${y - 2}Z`, RICE, 1],
    [`M${x - 9} ${y - 2}L${x + 8} ${y - 12}L${x + 30} ${y - 5}L${x + 9} ${y + 5}Z`, c.filling],
  ]
}
export const plateArt = (k: Kind, crooked = false) => sprite(`sushi_${k}${crooked ? '_crooked' : ''}`, [
  [e(0, 26, 57, 25), COLOUR[k].plate], [e(0, 24, 47, 18), k === 'tuna' ? '#cbbfae' : '#ffffff', 1], [e(0, 24, 44, 16), COLOUR[k].plate, 1],
  ...(crooked ? [...squashed(-22, 5, k), ...squashed(22, 13, k)] : [...maki(-23, 4, k), ...maki(23, 11, k)]),
])
/** An empty plate for the stack. */
export const emptyPlateArt = (k: Kind) => sprite(`sushi_empty_${k}`, [
  ['M-54 0A54 21 0 0 0 54 0L40 15Q0 33-40 15Z', COLOUR[k].plate], [e(0, 0, 54, 21), COLOUR[k].plate, 1], [e(0, 0, 41, 14), k === 'tuna' ? '#d8ccba' : '#fffaf0', 1],
])

const ITEM: Record<Exclude<SushiStockId, 'salmon'>, Layer[]> = {
  rice: [['M-38 2C-40-34-14-42 0-40C16-44 40-32 38 2Z', RICE], [[[-22, -14, 20], [-8, -28, -30], [8, -20, 35], [22, -10, -25], [-6, -10, 10], [16, -30, 60], [-20, -26, -50]]
    .map(([x, y, turn]) => { const a = turn * Math.PI / 180, c = Math.cos(a) * 5, s = Math.sin(a) * 5; return `M${x - c} ${y - s}Q${x + s * .8} ${y - c * .8} ${x + c} ${y + s}Q${x - s * .8} ${y + c * .8} ${x - c} ${y - s}Z` }).join(''), '#d6cbb0', 1],
    ['M-48 0H48Q46 34 20 40H-20Q-46 34-48 0Z', '#2473c4'], ['M-46 9H46L44 16H-44Z', '#fffaf0', 1], ['M-18 38H18V46H-18Z', '#1c5a9c']],
  nori: [['M-44-20L16-42L46 18L-14 42Z', '#33493f'], ['M-42-30L20-40L42 24L-22 36Z', '#1c2b25'], ['M-30-23L-25-24L-10 26L-15 27ZM-11-26L-6-27L9 23L4 24ZM8-30L13-31L28 19L23 20Z', '#3c5248', 1]],
  cucumber: [['M-48 20Q-52 6-40-2L16-40Q32-48 42-36Q50-22 36-12L-20 28Q-38 38-48 20Z', '#3f8f2e'], ['M-38 14L24-32L27-28L-34 19ZM-28 23L34-20L36-16L-24 27Z', '#8fd14f', 1], [e(14, 24, 23, 21), '#3f8f2e'], [e(14, 24, 19, 17), '#d5eaa0', 1],
    [e(14, 24, 11, 10), '#b9dc78', 1], [e(9, 20, 2, 3.5) + e(19, 20, 2, 3.5) + e(8, 28, 2, 3) + e(20, 28, 2, 3) + e(14, 31, 2, 3), '#fffdf0', 1]],
  avocado: [['M4-46Q18-46 22-26Q26-12 34 0Q46 34 12 44Q-22 50-34 26Q-42 6-24-14Q-16-24-12-36Q-6-46 4-46Z', '#4f6f1e'], ['M4-39Q13-38 16-22Q20-8 28 4Q36 30 10 38Q-18 42-28 22Q-34 6-18-10Q-9-20-6-32Q-2-39 4-39Z', '#c5dc4a', 1],
    ['M4-31Q9-29 11-17Q14-4 22 7Q28 26 8 32Q-14 34-22 18Q-26 6-12-6Q-3-16-1-26Q1-31 4-31Z', '#f2f7b4', 1], [e(1, 12, 15), '#7a4a26'], [e(-4, 7, 5, 4), '#b07c4c', 1]],
  shrimp: [['M-26 28L-50 24L-38 36L-46 48L-22 40Z', '#ef4f35'], ['M-28 42Q22 50 36 14Q44-14 18-30Q-8-42-34-26Q-42-20-36-14Q-14-22-2-10Q8 2-4 12Q-14 20-30 24Z', '#ff9d8a'],
    ['M-14 21L-10 44L-4 44L-8 19ZM0 11L14 38L19 35L4 8ZM5-2L38 6L38 0L4-7ZM-2-12L20-29L15-31L-7-15Z', '#fff0e6', 1], [e(-22, -23, 3.5), '#3a2a30', 1], ['M-36-22Q-50-32-46-46L-43-46Q-45-33-32-26ZM-30-27Q-40-40-30-50L-28-48Q-35-40-26-29Z', '#ef4f35', 1]],
  tuna: [['M-46-8L-14-30L46-18V14L10 38L-46 20Z', '#8f1024'], ['M-46-8L-14-30L46-18L10 2Z', '#d8405a', 1], ['M-46-8L10 2V38L-46 20Z', '#c2182f', 1],
    ['M-36-5L-32-4L-36 22L-40 21ZM-20-2L-16-1L-20 27L-24 26ZM-4 0L0 1L-4 32L-8 31ZM-30-14L22-5L26-8L-25-17ZM-18-23L36-13L39-16L-13-26Z', '#f08a98', 1]],
}
/** The salmon is the same fish as in the bistro. */
export const sushiItemArt = (i: SushiStockId) => i === 'salmon' ? bistroItemArt(i) : sprite(`sushi_item_${i}`, ITEM[i])

const FILTER = '<filter id="s" x="-30%" y="-30%" width="170%" height="170%"><feDropShadow dx="2" dy="3.5" stdDeviation="2" flood-color="#0d1020" flood-opacity=".42"/></filter>'
const svg = (w: number, h: number, body: string) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">${FILTER}${body}</svg>`
const r = (x: number, y: number, w: number, h: number, f: string, rx = 0, s = true) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${f}"${s ? ' filter="url(#s)"' : ''}/>`
const p = (d: string, f: string, s = true) => `<path d="${d}" fill="${f}"${s ? ' filter="url(#s)"' : ''}/>`

/** The roll on the board, shared by the painting and the moving parts. */
export const ROLL = { x: 416, y: 512, w: 308 }
/** The edge is in the middle. The sharper one has a pointed steel blade and a dark handle with a gold ring. */
export const knifeArt = (sharp: boolean) => picture(svg(60, 160, sharp
  ? p('M21 50H37V122L29 152L21 122Z', '#f7fbfb') + p('M21 50H26V136L21 122Z', '#7f9fb0', false) + p('M26 58Q30 66 26 74T26 90T26 106T27 124L26 136L24 128V58Z', '#b5cbd4', false)
    + p('M33 58H35V118L33 124Z', '#ffffff', false) + r(19, 6, 20, 46, '#26344f', 7) + r(18, 42, 22, 8, '#dfb04e', 2)
  : p('M22 56H36V148Q22 136 22 112Z', '#e8edec') + p('M22 56H26V126Q22 116 22 112Z', '#b9c4c4', false) + r(20, 6, 18, 52, '#5a3426', 7)))
/** A light glass cover for a plate on the belt, laid over it in the same size. Whatever is under it must stay easy to tell apart. */
export const coverArt = () => picture(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="-60 -60 120 120" width="200" height="200">
  <path d="M-52 24C-54-60 54-60 52 24A52 21 0 0 1-52 24Z" fill="#e8f6ff" fill-opacity=".05" stroke="#f4fbff" stroke-opacity=".85" stroke-width="2.5"/>
  <path d="M-42-8C-39-23-31-32-19-36" fill="none" stroke="#fff" stroke-opacity=".9" stroke-width="4" stroke-linecap="round"/>
  <ellipse cx="0" cy="-44" rx="8" ry="6" fill="#dfb04e" stroke="#fff6dc" stroke-width="1.5"/></svg>`)

/** The lucky cat beside the cook; nothing before it is bought. At the last level it is all gold and waves. */
export function catArt(level: number): string {
  if (!level) return ''
  const gold = level > 1, fur = gold ? '#f0bf4a' : '#fffaf0', shade = gold ? '#d59a2b' : '#e3d6c2', patch = gold ? '#ffdc82' : '#e8924a', trim = gold ? '#fff0b8' : '#dfb04e'
  const oval = (x: number, y: number, a: number, b: number, f: string, s = false) => `<ellipse cx="${x}" cy="${y}" rx="${a}" ry="${b}" fill="${f}"${s ? ' filter="url(#s)"' : ''}/>`
  const line = (d: string, width = 2.5) => `<path d="${d}" fill="none" stroke="#4a2c2a" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`
  const body = r(20, 124, 88, 12, '#a3283a', 6) + p('M34 128Q24 92 42 76H86Q104 92 94 128Z', fur) + oval(46, 124, 13, 8, fur, true) + oval(82, 124, 13, 8, fur, true)
    + p('M30 46L31 13L55 29ZM98 46L97 13L73 29Z', fur) + p('M36 36L37 22L48 30ZM92 36L91 22L80 30Z', '#f2a59a', false)
    + oval(64, 52, 39, 30, fur, true) + p('M66 22Q92 22 100 42Q84 46 74 38Q67 32 66 22Z', patch, false)
    + oval(38, 60, 6, 4, '#f2a59a') + oval(90, 60, 6, 4, '#f2a59a') + p('M60 55H68L64 60Z', '#d9604a', false)
    + line('M44 52Q50 45 56 52M72 52Q78 45 84 52', 3) + line('M64 60Q63 66 57 65M64 60Q65 66 71 65') + line('M20 54L32 56M20 64L32 63M108 54L96 56M108 64L96 63', 1.8)
    + r(38, 79, 52, 7, '#c8321f', 3.5) + `<circle cx="64" cy="87" r="6" fill="${trim}" filter="url(#s)"/>` + r(63, 87, 2, 5, '#4a2c2a', 1, false)
    + oval(64, 109, 13, 16, gold ? '#fff0b8' : '#f3c64f', true) + oval(64, 109, 9, 12, gold ? '#f3c64f' : '#ffe08a') + r(62, 101, 4, 16, '#a8701c', 1, false)
    + p('M42 88Q34 100 48 110Q56 112 56 104Q48 98 52 90Z', fur) + oval(52, 107, 5, 4, shade)
  const paw = p('M10 92V24A14 14 0 0 1 38 24V92A14 12 0 0 1 10 92Z', fur) + r(10, 44, 28, 6, '#c8321f', 3, false) + oval(24, 26, 6, 5, '#f2a59a') + oval(16, 17, 2.6, 3, '#f2a59a') + oval(24, 14, 2.6, 3, '#f2a59a') + oval(32, 17, 2.6, 3, '#f2a59a')
  return `<div class="cat ${gold ? 'gold' : ''}"><img src="${picture(svg(48, 110, paw))}" alt=""><img src="${picture(svg(128, 142, body))}" alt=""></div>`
}

/** Pieces of the roll between the cuts made so far, slightly apart. Drawn anew only after a cut. */
export function rollArt(kind: Kind, cuts: number[]): string {
  const edges = [0, ...[...cuts].sort((a, b) => a - b), 1]
  return picture(svg(ROLL.w + 40, 80, edges.slice(1).map((to, i) => {
    const x = 14 + edges[i] * ROLL.w + (i ? 5 : 0), end = 14 + to * ROLL.w - (i < edges.length - 2 ? 9 : 0)
    const w = Math.max(2, end - x), bend = Math.min(10, w / 2)
    const c = COLOUR[kind], stripes = Array.from({ length: Math.floor((w - 12) / 26) }, (_, n) => `M${x + 20 + n * 26} 14h7l-9 48h-7Z`).join('')
    return p(`M${x} 13H${x + w}A${bend} 25 0 0 1 ${x + w} 63H${x}Z`, c.wrap) + (stripes && p(stripes, c.mark, false))
      + `<ellipse cx="${x}" cy="38" rx="9" ry="25" fill="${c.wrap}"/><ellipse cx="${x}" cy="38" rx="7" ry="21" fill="${RICE}"/><ellipse cx="${x}" cy="38" rx="4.5" ry="13" fill="${c.filling}"/>`
  }).join('')))
}

/** Only the stools bought so far stand at the sides. */
export function barArt(seats: number): string {
  let b = r(0, 0, 1280, 720, '#2f3d63', 0, false)
  for (let i = 0; i < 15; i++) b += r(0, 196 + i * 38, 1000, 2, '#28365a', 0, false)
  b += r(-10, -10, 1020, 160, '#222d4e') + r(-10, 138, 1020, 12, '#c99a63')
  for (const x of [40, 960]) b += r(x - 6, -10, 12, 150, '#c99a63')
  // The ledge for the guests, the belt and the kitchen in the middle
  const { x, y, w, h, r: round } = BELT
  const belt = (colour: string, width: number) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${round}" fill="none" stroke="${colour}" stroke-width="${width}"/>`
  b += r(122, 222, 756, 490, '#8f6238', 118) + r(122, 212, 756, 490, '#dcb27a', 118) + r(150, 242, 700, 430, '#c3965f', 98, false)
  b += belt('#39434f', 66) + belt('#56626e', 54)
  b += r(224, 314, 552, 286, '#c99a63', 46) + r(232, 322, 536, 270, '#a87849', 40, false)
  b += r(386, 442, 372, 140, '#f0d9ac', 14) + r(394, 450, 356, 124, '#e4c792', 10, false)
  b += r(1000, -10, 300, 740, '#3b4a78')
  for (const { x, side } of SEATS.slice(START.seats, seats)) { const s = side === 'left' ? x - 4 : x + 4; b += r(s - 5, 510, 10, 44, '#8f6238') + `<ellipse cx="${s}" cy="556" rx="24" ry="8" fill="#8f6238" filter="url(#s)"/><ellipse cx="${s}" cy="506" rx="36" ry="12" fill="#d9604a" filter="url(#s)"/>` }
  for (const l of [166, 334, 500, 666, 834]) {
    b += `<circle cx="${l}" cy="52" r="58" fill="#ffb45e" opacity=".13"/>` + r(l - 1.5, -5, 3, 26, '#15192b', 0, false) + p(`M${l - 12} 20H${l + 12}V26H${l - 12}Z`, '#3a2a30')
      + p(`M${l - 14} 25Q${l - 34} 50 ${l - 14} 79H${l + 14}Q${l + 34} 50 ${l + 14} 25Z`, '#d9604a')
      + p(`M${l - 22} 38H${l + 22}V40H${l - 22}ZM${l - 24} 51H${l + 24}V53H${l - 24}ZM${l - 21} 65H${l + 21}V67H${l - 21}Z`, '#f0926a', false) + p(`M${l - 12} 78H${l + 12}V84H${l - 12}Z`, '#3a2a30')
  }
  return picture(svg(1280, 720, b))
}
