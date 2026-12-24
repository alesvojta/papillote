/** Drawings of the sushi bar, in the same paper style as the rest of the game. */
import { sprite, type Layer } from '../ui/art'
import { picture } from '../ui/picture'
import { BELT, type Kind } from './content'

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

const FILTER = '<filter id="s" x="-30%" y="-30%" width="170%" height="170%"><feDropShadow dx="2" dy="3.5" stdDeviation="2" flood-color="#0d1020" flood-opacity=".42"/></filter>'
const svg = (w: number, h: number, body: string) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">${FILTER}${body}</svg>`
const r = (x: number, y: number, w: number, h: number, f: string, rx = 0, s = true) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${f}"${s ? ' filter="url(#s)"' : ''}/>`
const p = (d: string, f: string, s = true) => `<path d="${d}" fill="${f}"${s ? ' filter="url(#s)"' : ''}/>`

/** The roll on the board, shared by the painting and the moving parts. */
export const ROLL = { x: 416, y: 512, w: 308 }
export const knifeArt = () => picture(svg(60, 160, p('M22 56H36V148Q22 136 22 112Z', '#e8edec') + p('M22 56H26V126Q22 116 22 112Z', '#b9c4c4', false) + r(20, 6, 18, 52, '#5a3426', 7)))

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

export function barArt(): string {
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
  for (const s of [82, 918]) b += r(s - 5, 510, 10, 44, '#8f6238') + `<ellipse cx="${s}" cy="556" rx="24" ry="8" fill="#8f6238" filter="url(#s)"/><ellipse cx="${s}" cy="506" rx="36" ry="12" fill="#d9604a" filter="url(#s)"/>`
  for (const l of [166, 334, 500, 666, 834]) {
    b += `<circle cx="${l}" cy="52" r="58" fill="#ffb45e" opacity=".13"/>` + r(l - 1.5, -5, 3, 26, '#15192b', 0, false) + p(`M${l - 12} 20H${l + 12}V26H${l - 12}Z`, '#3a2a30')
      + p(`M${l - 14} 25Q${l - 34} 50 ${l - 14} 79H${l + 14}Q${l + 34} 50 ${l + 14} 25Z`, '#d9604a')
      + p(`M${l - 22} 38H${l + 22}V40H${l - 22}ZM${l - 24} 51H${l + 24}V53H${l - 24}ZM${l - 21} 65H${l + 21}V67H${l - 21}Z`, '#f0926a', false) + p(`M${l - 12} 78H${l + 12}V84H${l - 12}Z`, '#3a2a30')
  }
  return picture(svg(1280, 720, b))
}
