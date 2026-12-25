/** The sign of each kind of guest, the same one on the menu, on dishes and beside the guests. */
import { picture } from '../ui/picture'
import type { GuestKind } from './types'

const SIGN: Record<GuestKind, [colour: string, drawing: string]> = {
  meat: ['#b9503d', '<path d="M27 27L36 36" stroke="#fffaf0" stroke-width="5" stroke-linecap="round"/><circle cx="34" cy="38.500" r="3.400" fill="#fffaf0"/><circle cx="38.500" cy="34" r="3.400" fill="#fffaf0"/><path d="M12 24C8 15 15 8 24 11C32 14 34 23 30 28C25 34 16 32 12 24Z" fill="#e9a15c"/><path d="M15 21C14 16 18 13 22 14" stroke="#ffd9a3" stroke-width="3" fill="none" stroke-linecap="round"/>'],
  veggie: ['#5d8543', '<path d="M12 34C9 20 18 9 38 10C39 28 28 38 15 34Z" fill="#cfe6a4"/><path d="M10 39C15 29 22 22 31 17M19 27V20M22.500 24.500L30 25" stroke="#5d8543" stroke-width="2.600" fill="none" stroke-linecap="round"/>'],
  sweet: ['#d97f92', '<path d="M14 25H34L31 39H17Z" fill="#fff1d6"/><path d="M20 26L21 38M28 26L27 38" stroke="#d9b98a" stroke-width="2"/><path d="M12 25C9 19 15 17 16 17C16 11 22 9 25 11C31 10 33 14 32 17C38 18 38 25 34 26H14Z" fill="#fff8f2"/><circle cx="25" cy="10" r="3.700" fill="#b9372c"/>'],
  hurry: ['#4a7fb0', '<path d="M21 8H27M24 9V14M34 14L37 17" stroke="#fffaf0" stroke-width="3.400" stroke-linecap="round"/><circle cx="24" cy="26.500" r="12.500" fill="#fffaf0"/><path d="M24 26.500V18A8.500 8.500 0 0 1 32.500 26.500Z" fill="#f0b92e"/><path d="M24 19V26.500H29" stroke="#4a3020" stroke-width="2.600" fill="none" stroke-linecap="round" stroke-linejoin="round"/>'],
  gourmet: ['#7c5c9c', '<circle cx="24" cy="12.500" r="2.900" fill="#f0b92e"/><path d="M11 31A13 15.500 0 0 1 37 31Z" fill="#fffaf0"/><path d="M15.500 27C16 22 19 19.500 21.500 19" stroke="#d6cbe0" stroke-width="2.600" fill="none" stroke-linecap="round"/><path d="M8.500 33.500H39.500" stroke="#f0b92e" stroke-width="3.800" stroke-linecap="round"/>'],
}
export const tasteArt = (kind: GuestKind) => picture(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" width="64" height="64"><circle cx="24" cy="24" r="23" fill="${SIGN[kind][0]}"/>${SIGN[kind][1]}</svg>`)
