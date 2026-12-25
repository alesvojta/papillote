/** Drawings of the final scene: the hall, the long table and the guests from all the venues. */
import { oval, person, sprite, type Layer } from '../ui/art'
import { picture } from '../ui/picture'
import { bistroHouse, burgerHouse, cut, garland, rect, sushiHouse } from '../ui/street'

const cap: Layer[] = [['M-27-12Q-31-40 0-40Q31-40 27-12Q0-24-27-12Z', '#c9604b'], ['M-25-17Q0-29 25-17Q36-9 32-5Q0-19-32-5Q-36-9-25-17Z', '#8a4a38']]
const crown: Layer[] = [['M-22-26L-26-50L-13-40L0-56L13-40L26-50L22-26Q0-34-22-26Z', '#f0b92e'], [oval(0, -38, 3) + oval(-14, -35, 2.5) + oval(14, -35, 2.5), '#c9604b', 1]]
const bow: Layer[] = [['M0 18L-12 11V25ZM0 18L12 11V25Z', '#2b2026'], [oval(0, 18, 3), '#2b2026']]
const pearls: Layer[] = [[[[-13, 13.5], [-8, 16.5], [-3, 18], [3, 18], [8, 16.5], [13, 13.5]].map(([x, y]) => oval(x, y, 2.7)).join(''), '#fffdf6', 1]]
const chopsticks: Layer[] = [['M-15-36L18-52L19-49L-13-33ZM-13-46L19-37L18-34L-14-43Z', '#c9604b'], [oval(0, -40, 12, 9), '#2b2026']]
const headband: Layer[] = [['M-26-13Q0-29 26-13L26-19Q0-36-26-19Z', '#fbf5e9'], [oval(0, -25, 4), '#c8321f', 1]]

/** Guests of the older venues, and what they came in. */
const GUESTS = {
  cap: [['#4c8fd0', '#f3bf95', '#6b3a26', false], cap], crown: [['#e0a03c', '#8a5638', '#2b2026', true], crown], bow: [['#fffaf0', '#f0c8a4', '#a34a2a', false], bow],
  pearls: [['#7d3744', '#f7cfae', '#e0a03c', true], pearls], chopsticks: [['#2b3b6c', '#f6d3b0', '#2b2026', false], chopsticks], headband: [['#2473c4', '#eab48c', '#2b2026', false], headband],
  green: [['#5c9c6c', '#f3bf95', '#b9b2ac', false], []], red: [['#d9594c', '#a86b47', '#2b2026', false], []],
  lime: [['#6f9a1e', '#f6d3b0', '#2b2026', true], []], purple: [['#7a5bb0', '#a86b47', '#4a2c2a', true], []],
} satisfies Record<string, [Parameters<typeof person>[0], Layer[]]>
export type FeastGuest = keyof typeof GUESTS
export function feastGuestArt(who: FeastGuest): string {
  // What they wear goes under the eyes and cheeks.
  const [looks, extra] = GUESTS[who], layers = person(looks)
  return sprite(`feast-${who}`, [...layers.slice(0, -2), ...extra, ...layers.slice(-2)])
}

const whole = (inside: string) => picture(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 720" width="1280" height="720"><filter id="s" x="-30%" y="-30%" width="170%" height="170%"><feDropShadow dx="2" dy="3.5" stdDeviation="2" flood-color="#2b1a10" flood-opacity=".38"/></filter>${inside}</svg>`)
const star = (x: number, y: number, size: number) => `M${Array.from({ length: 10 }, (_, i) => {
  const a = Math.PI * (i / 5 - .5), r = i % 2 ? size * .48 : size
  return `${(x + r * Math.cos(a)).toFixed(1)} ${(y + r * Math.sin(a)).toFixed(1)}`
}).join('L')}Z`

/** The room behind the people, with the three older venues across the street. Their names are laid over it as text. */
export function hallArt(): string {
  const r = rect
  let b = r(0, 0, 1280, 720, '#f3e6cb', 0, false) + r(0, 300, 1280, 344, '#2f5d49', 0, false) + r(0, 294, 1280, 9, '#dfb04e') + r(0, 640, 1280, 80, '#c98f52', 0, false) + r(0, 630, 1280, 12, '#dfb04e', 0, false)
  for (let i = 0; i < 9; i++) b += r(i * 160 - 40, 640, 3, 80, '#b57c42', 0, false)
  // Each house is moved so that its middle is in the middle of its window.
  for (const [x, house, dx] of [[250, burgerHouse(), -230], [640, bistroHouse(true), -730], [1030, sushiHouse(true), -990]] as const) {
    const arch = (g: number, f: string, shadow: boolean) => cut(`M${x - 128 - g} ${284 + g}V150A${128 + g} ${112 + g} 0 0 1 ${x + 128 + g} 150V${284 + g}Z`, f, shadow)
    b += arch(12, '#dfb04e', true) + arch(4, '#2f5d49', false) + `<clipPath id="w${x}"><path d="M${x - 124} 284V150A124 108 0 0 1 ${x + 124} 150V284Z"/></clipPath><g clip-path="url(#w${x})">`
      + r(x - 130, 30, 260, 260, '#34466b', 0, false) + r(x - 130, 150, 260, 140, '#6d5a7c', 0, false) + r(x - 130, 210, 260, 80, '#b9766a', 0, false)
      + [[-90, 100], [-60, 74], [12, 60], [74, 82], [100, 118]].map(([a, y]) => `<circle cx="${x + a}" cy="${y}" r="1.8" fill="#fff6dc"/>`).join('')
      + r(x - 130, 274, 260, 30, '#a08b7a', 0, false) + `<g transform="translate(${x} 60) scale(.62) translate(${dx} 0)">${house}</g></g>` + r(x - 142, 284, 284, 13, '#fbf3e2', 3)
  }
  // Wall lamps between the windows
  for (const x of [445, 835]) b += `<circle cx="${x}" cy="150" r="46" fill="#ffd968" opacity=".28"/>` + r(x - 3, 160, 6, 34, '#dfb04e', 2) + cut(`M${x - 20} 162L${x - 11} 130H${x + 11}L${x + 20} 162Z`, '#ffe7a0')
  for (const [from, to] of [[-10, 430], [430, 850], [850, 1290]]) b += garland(from, to, 6, 13, 9, 5, '#f0b92e')
  // The five stars of Papillote
  for (const [dx, y] of [[-104, 84], [-52, 98], [0, 106], [52, 98], [104, 84]]) b += r(639 + dx, 14, 2, y - 28, '#fff6dc', 0, false) + cut(star(640 + dx, y, dx ? 21 : 25), '#f5c234')
  return whole(b)
}
/** The long table. The thank-you is written on the front of its cloth. */
export const feastTableArt = () => whole(cut(`M36 500V690${'q37.75 34 75.5 0'.repeat(16)}V500Z`, '#f8eed8') + `<path d="M44 680${'q37.25 33 74.5 0'.repeat(16)}" fill="none" stroke="#2f5d49" stroke-width="5"/>`
  + cut('M58 452H1222Q1244 480 1248 512H32Q36 480 58 452Z', '#fffdf6'))
/** A raised arm with a glass, on the right of the person. */
export const toastArt = (sleeve: string, skin: string) => sprite(`toast${sleeve}${skin}`, [
  ['M-10 58Q-14 20-3 2L10 8Q2 24 8 58Z', sleeve], ['M-3-34H15L13-8Q6-3-1-8Z', '#f6fbfa'], ['M-1.5-25H13.5L12-9Q6-5 0-9Z', '#f3cf62', 1], [oval(4, 0, 9, 8), skin],
])
/** A candle in a brass stick. */
export const candleArt = () => sprite('candle', [
  [oval(0, 44, 16, 5), '#dfb04e'], ['M-3 20H3V44H-3Z', '#dfb04e'], ['M-5-22H5V22H-5Z', '#fbf3e2'], ['M0-44Q10-31 0-24Q-10-31 0-44Z', '#f0a92e'], ['M0-36Q5-29 0-25Q-5-29 0-36Z', '#fff0b0', 1],
])
