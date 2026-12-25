/** Paper cut-out artwork, drawn as SVG and shown as bitmaps. */
import type { ItemId, RecipeId, RecordId, StockId } from '../game/content'
import type { Look, LookPart } from '../game/save'
import { picture } from './picture'

/** Path, colour, and whether it is a flat detail (no paper shadow). Units: -50..50. */
export type Layer = [d: string, colour: string, flat?: 1]

const e = (x: number, y: number, a: number, b = a) =>
  `M${x - a} ${y}A${a} ${b} 0 1 0 ${x + a} ${y}A${a} ${b} 0 1 0 ${x - a} ${y}Z`

export { e as oval }

const plate: Layer[] = [[e(0, 28, 52, 17), '#fffaf0'], [e(0, 26, 38, 10), '#e9dfcf', 1]]
const domeTop = (y: number): Layer[] => [
  [`M-36 ${y}C-36 ${y - 40} 36 ${y - 40} 36 ${y}Z`, '#f0a94f'],
  [e(-13, y - 16, 3, 2) + e(4, y - 22, 3, 2) + e(16, y - 13, 3, 2), '#fff0c9', 1],
]
const base: Layer = ['M-34 14H34Q34 28 20 28H-20Q-34 28-34 14Z', '#d98a3a']
const leaf = (y: number): Layer =>
  [`M-39 ${y}Q-30 ${y + 10}-20 ${y + 3}Q-10 ${y + 12} 0 ${y + 3}Q10 ${y + 12} 20 ${y + 3}Q30 ${y + 10} 39 ${y}Z`, '#6fbf44']
const bottle = (body: string, label: string, mark: string): Layer[] => [
  ['M-8-34H8V-26Q22-18 22-4V36Q22 44 14 44H-14Q-22 44-22 36V-4Q-22-18-8-26Z', body],
  ['M-10-48H10V-32H-10Z', '#7a5230'], ['M-22 4H22V30H-22Z', '#fff4dc', 1], [label, mark, 1],
]
const shaker = (band: string, mark: string): Layer[] => [
  ['M-21-20H21L27 38Q27 44 21 44H-21Q-27 44-27 38Z', '#f7f3ea'],
  ['M-23-18C-23-50 23-50 23-18Z', '#8d99a6'], ['M-24 4H24L26 26H-26Z', band, 1],
  [e(-9, -30, 3) + e(0, -36, 3) + e(9, -30, 3), '#4d5661', 1], [mark, '#ffffff', 1],
]

const record = (label: string, mark: string): Layer[] => [
  [e(0, 0, 50), '#332b30'], [e(0, 0, 43), '#4a4046', 1], [e(0, 0, 41), '#332b30', 1], [e(0, 0, 34), '#4a4046', 1], [e(0, 0, 32), '#332b30', 1],
  ['M0 0L20-41A46 46 0 0 1 36-28ZM0 0L-20 41A46 46 0 0 1-36 28Z', '#6a5e64', 1],
  [e(0, 0, 24), label], [mark, '#fff4dc', 1],
]

const ring = (x: number, y: number, a: number, b: number) =>
  `${e(x, y, a, b)}M${x - a / 2} ${y}A${a / 2} ${b / 2} 0 1 1 ${x + a / 2} ${y}A${a / 2} ${b / 2} 0 1 1 ${x - a / 2} ${y}Z`
const berryLeaves: Layer = ['M0-14L-27-20L-12-29L-16-43L0-32L16-43L12-29L27-20Z', '#5cb045']

const ART = {
  bunBottom: [['M-44-10H44C44 16 32 22 20 22H-20C-32 22-44 16-44-10Z', '#d98a3a'], [e(0, -10, 44, 10), '#f8dca6']],
  bunTop: [['M-44 20C-44-36 44-36 44 20Q0 28-44 20Z', '#f0a94f'], [e(-16, -4, 4, 3) + e(4, -12, 4, 3) + e(20, 0, 4, 3) + e(0, 5, 4, 3), '#fff0c9', 1]],
  bun: [['M-42 14H42C42 36 30 38 20 38H-20C-30 38-42 36-42 14Z', '#d98a3a'], ['M-44 10C-44-42 44-42 44 10Z', '#f0a94f'], [e(-16, -12, 4, 3) + e(4, -19, 4, 3) + e(20, -8, 4, 3) + e(0, -4, 4, 3), '#fff0c9', 1]],
  patty: [[e(0, 9, 43, 24), '#5b2c20'], [e(0, -1, 43, 24), '#99523a'], ['M-26-8L-8-16L-4-12L-22-4ZM-8 4L18-10L22-6L-4 8ZM14 10L30 2L33 6L18 14Z', '#5b2c20', 1]],
  cheese: [['M-44 8L42 4V32L-44 36Z', '#f5b52c'], ['M-44 8L22-32Q42-20 42 4Z', '#ffe06a'], [e(-18, 22, 7) + e(16, 18, 8) + e(16, -8, 8, 5), '#d9921c', 1]],
  tomato: [[e(0, 5, 41, 37), '#ea463d'], ['M0-22L-24-32L-12-18L-24-6L-4-14L4 0L8-14L26-8L14-20L24-34L4-26L2-42L-5-40Z', '#4fa045'], [e(-21, 4, 6, 10), '#ff9a86', 1]],
  lettuce: [['M-40 12Q-50-8-34-16Q-32-36-14-32Q0-46 14-33Q34-36 34-16Q50-6 40 12Q42 32 22 30Q10 44-4 34Q-24 42-28 28Q-44 28-40 12Z', '#5cb045'], ['M-24 10Q-28-10-10-14Q0-28 12-14Q28-10 24 8Q20 22 4 20Q-16 26-24 10Z', '#aee06f'], ['M-2 26L-3-14H3L2 26ZM0 8L14-4L16 0L0 14ZM0 8L-14-4L-16 0L0 14Z', '#e4f7b8', 1]],
  fish: [['M18 0L46-24V24Z', '#3f86b8'], ['M-46 0Q-18-36 26 0Q-18 36-46 0Z', '#69b5dd'], ['M-14 2Q0 10 6 0Q0-8-14 2Z', '#3f86b8', 1], [e(-28, -5, 5), '#23262e', 1]],
  onion: [['M-4-44L-10-22H10L6-44L0-34Z', '#8cae4a'], ['M0-30Q44-14 40 12Q34 38 0 38Q-34 38-40 12Q-44-14 0-30Z', '#b0569c'], ['M-3-22Q-24 6-8 34L-14 34Q-34 6-3-22ZM3-22Q24 6 8 34L14 34Q34 6 3-22Z', '#e09ccf', 1]],
  sauce: [['M-26-24H26Q34-20 34-8V34Q34 44 24 44H-24Q-34 44-34 34V-8Q-34-20-26-24Z', '#fbf7e6'], ['M-30-42H30V-24H-30Z', '#6fa35a'], [e(0, 12, 24, 16), '#cfe3b4', 1], [e(-8, 8, 4) + e(6, 14, 4) + e(9, 5, 3), '#6fa35a', 1]],
  potato: [['M-42 8Q-46-20-18-28Q8-40 32-22Q50-4 38 18Q22 38-8 34Q-36 32-42 8Z', '#c99a5b'], [e(-18, -8, 4, 3) + e(8, -16, 4, 3) + e(20, 8, 4, 3) + e(-8, 16, 4, 3), '#94683a', 1]],
  oil: bottle('#f5c534', 'M0 7Q10 18 0 27Q-10 18 0 7Z', '#e0a01c'),
  vinegar: bottle('#b4503a', e(-5, 20, 5) + e(5, 20, 5) + e(0, 12, 5), '#8d3f6b'),
  salt: shaker('#5b8fc0', 'M-8 11H8V15H-8ZM-8 18H8V22H-8Z'),
  sugar: shaker('#d9799a', e(-6, 15, 5) + e(6, 15, 5)),
  mushroom: [['M-14 0H14L18 34Q0 44-18 34Z', '#f5e6cc'], ['M-44 6C-44-46 44-46 44 6Q0 20-44 6Z', '#c9684a'], [e(-18, -10, 8, 7) + e(10, -19, 8, 6) + e(24, -3, 6, 5), '#ffe9cf', 1]],
  carrot: [['M16-20Q10-44 24-46Q26-36 26-32Q36-46 46-36Q42-28 34-26Q46-24 46-14Q32-6 20-14Z', '#5cb045'], ['M-42 42Q-28-8 6-24Q26-22 26-4Q8 30-42 42Z', '#f58a2c'], ['M-12-2L0 8L-3 12L-16 3ZM4-14L14-4L10 0L0-10Z', '#c9631a', 1]],
  egg: [['M-38 8Q-50-20-20-26Q2-46 20-26Q48-22 40 4Q46 32 14 30Q-8 44-20 28Q-36 28-38 8Z', '#fffdf5'], [e(2, 0, 18), '#ffbe2e'], [e(-4, -6, 5, 4), '#fff0b0', 1]],
  garlic: [['M-5-44H5L8-22H-8Z', '#d8c9a8'], ['M0-30Q44-10 40 14Q34 38 0 38Q-34 38-40 14Q-44-10 0-30Z', '#f6ecec'], ['M-3-22Q-24 6-8 34L-12 34Q-32 6-3-22ZM3-22Q24 6 8 34L12 34Q32 6 3-22Z', '#cdaec4', 1]],
  cabbage: [[e(0, 2, 42, 38), '#6fae97'], ['M-34 8Q-30-26 2-24Q34-20 32 10Q22 34-4 32Q-28 28-34 8Z', '#a6d9c0'], ['M-2 32L-3-20H3L2 32ZM0 10L24-8L26-4L0 17ZM0 10L-24-8L-26-4L0 17Z', '#e3f5ea', 1]],
  apple: [['M0-20Q30-38 40-8Q44 30 14 42Q0 36-14 42Q-44 30-40-8Q-30-38 0-20Z', '#d8322f'], ['M-3-18Q-2-36 6-46L11-43Q4-32 3-18Z', '#6b4226'], ['M6-30Q18-48 34-38Q24-24 6-30Z', '#6fa35a'], [e(-22, 0, 6, 11), '#f58d7c', 1]],
  butter: [['M-44 6H24V36H-44Z', '#f3d36c'], ['M-44 6L-22-18H44L24 6Z', '#fdeeb0'], ['M24 6L44-18V12L24 36Z', '#dfb94c'], ['M-24 6V36H-21V6Z', '#dfb94c', 1]],
  flour: [['M-27-30H27L32 38Q0 47-32 38Z', '#f1e3c6'], ['M-30-43H30L27-25H-27Z', '#cfa873'], ['M-19-10H19V26H-19Z', '#c9604b', 1], ['M-2 22V-6H2V22Z' + e(-6, 0, 5, 3) + e(6, 0, 5, 3) + e(-6, 8, 5, 3) + e(6, 8, 5, 3) + e(-6, 16, 5, 3) + e(6, 16, 5, 3), '#fff0c9', 1]],
  milk: [['M-25-14H25V44H-25Z', '#fdfaf2'], ['M-25-14L-14-37H14L25-14Z', '#5b8fc0'], ['M-15-47H15V-35H-15Z', '#fdfaf2'], ['M-25 16Q-12 4 0 16Q12 28 25 16V44H-25Z', '#5b8fc0', 1]],
  strawberry: [['M0 45Q-46 14-35-14Q-20-32 0-20Q20-32 35-14Q46 14 0 45Z', '#e2383f'], berryLeaves, [e(-18, 0, 2.5, 3.5) + e(0, 4, 2.5, 3.5) + e(18, 0, 2.5, 3.5) + e(-9, 17, 2.5, 3.5) + e(9, 17, 2.5, 3.5) + e(0, 30, 2.5, 3.5), '#ffe08a', 1]],
  raspberry: [['M0 45Q-46 14-35-14Q-20-32 0-20Q20-32 35-14Q46 14 0 45Z', '#a82a5c'], [[[-21, -5], [0, -5], [21, -5], [-12, 10], [11, 10], [-1, 25]].map(([x, y]) => e(x, y, 10)).join(''), '#d9558a', 1], berryLeaves],
  iceCream: [[e(-16, -10, 21), '#fff3d6'], [e(16, -10, 21), '#f6a9b8'], [e(0, -25, 20), '#fffaf0'], ['M-40 0H40L30 42Q0 48-30 42Z', '#6fa5a0'], ['M-37 12H37L34 24H-34Z', '#fff4dc', 1]],
  bacon: [['M-48-24Q-32-40-16-24Q0-8 16-24Q32-40 48-24V2Q32-14 16 2Q0 18-16 2Q-32-14-48 2Z', '#b8433a'], ['M-48-15Q-32-31-16-15Q0 1 16-15Q32-31 48-15V-8Q32-24 16-8Q0 8-16-8Q-32-24-48-8Z', '#f8d3b8', 1], ['M-44 14Q-28-2-12 14Q4 30 20 14Q34 0 46 12V36Q32 24 18 38Q4 50-12 38Q-28 24-44 38Z', '#c9554a'], ['M-44 22Q-28 6-12 22Q4 38 20 22Q34 8 46 20V26Q34 14 20 29Q4 45-12 29Q-28 13-44 29Z', '#f8d3b8', 1]],
  ham: [['M-44 4Q-46-32-4-36Q42-38 44 0Q44 36 4 38Q-40 40-44 4Z', '#f8dcc6'], ['M-36 4Q-38-25-4-28Q34-30 36 0Q36 28 4 30Q-32 32-36 4Z', '#e58b86', 1], [e(-10, -4, 9, 8), '#fff4e4', 1], ['M8 14Q20 12 26 2L29 5Q22 18 9 18Z', '#f8c3b4', 1]],

  bell: [['M-44 24H44V36H-44Z', '#7a5230'], ['M-38 24C-38-32 38-32 38 24Z', '#f0b92e'], [e(0, -22, 7), '#c98f1c'], ['M-26 14Q-24-10-8-14L-6-9Q-19-4-20 14Z', '#ffe9a6', 1]],

  record_tiptoe: record('#c9604b', 'M-12 8Q-16-2-9-9Q-2-14 1-6Q3 3-3 9Q-9 13-12 8ZM5-2Q4-9 9-11Q14-10 13-3Q10 2 5-2Z'),
  record_swing: record('#dfb04e', 'M-5-13L11-17V6A5.5 4.5 0 1 1 7 2V-9L-1-7V10A5.5 4.5 0 1 1-5 6Z'),
  record_bossa: record('#6fa35a', 'M-14 11Q-16-14 14-13Q14 14-8 10L4-3L-11 13Z'),
  // An accordion
  record_valse: record('#8d4a5c', 'M-16-10H-8V10H-16ZM8-10H16V10H8ZM-6-8L-3-11V11L-6 8ZM-1-11L2-8V8L-1 11ZM4-8L6-10V10L4 8Z'),
  // A guitar and a candle
  record_manouche: record('#3f7f8c', `${e(-6, 7, 9, 8)}${e(-1, 0, 6)}M0-4L11-17L15-13L4 1Z`),
  record_tango: record('#a8452f', 'M-5-2H5V15H-5ZM0-18Q8-9 4-5Q0-2-4-5Q-8-9 0-18Z'),
  // A paper lantern, chopsticks and a train coming closer
  record_festival: record('#dd7a35', 'M-6-17H6V-13H-6ZM-9-11H9Q14-8 15-4H-15Q-14-8-9-11ZM-15-2H15V3H-15ZM-15 5H15Q14 9 9 12H-9Q-14 9-15 5ZM-6 14H6V18H-6Z'),
  record_sticks: record('#8667a8', 'M-16 6L15-13L17-10L-15 8ZM-13 14L17-2L18 1L-12 16Z'),
  record_train: record('#3d5290', 'M-13-11Q-13-17-7-17H7Q13-17 13-11V-9H-13ZM-13-7H-2V2H-13ZM2-7H13V2H2ZM-13 4H-10V9H-5V4H5V9H10V4H13V8Q13 12 9 12H-9Q-13 12-13 8ZM-10 14H-5L-8 18H-13ZM5 14H10L13 18H8Z'),
  // Plates going around, a keyhole and a moon with five stars
  record_round: record('#3f7a52', `${ring(0, -10, 7, 7)}${ring(-9.5, 7, 7, 7)}${ring(9.5, 7, 7, 7)}`),
  record_secret: record('#6b5640', `${e(0, -5, 8)}M-3.5 0H3.5L7 15H-7Z`),
  record_lanterns: record('#b5577f', `M-1-16A16 16 0 1 0 14 7A14 14 0 0 1-1-16Z${e(8, -13, 2.4)}${e(15, -5, 1.8)}${e(7, -3, 2)}${e(2, -8, 1.6)}${e(14, 2, 1.6)}`),
  gramophone: [
    ['M-40 24H34V46H-40Z', '#99523a'], ['M-46 42H40V50H-46Z', '#6b3a22'], [e(-3, 24, 34, 7), '#3a2f33'], [e(-3, 23, 11, 2.5), '#c9604b', 1],
    ['M22 24Q34 4 16-6L10 0Q22 8 14 22Z', '#c98f1c'], ['M18 2Q-2 2-16 14Q-42-6-34-44Q2-46 26-10Z', '#f0b92e'],
    ['M-16 14Q-42-6-34-44Q-22-28-16 14Z', '#c98f1c'], ['M12-4Q-8-24-30-40L-28-42Q-2-28 16-7Z', '#ffe9a6', 1],
  ],

  dish_burger: [...plate, base, ['M-37 3H37V14H-37Z', '#7a3d29'], leaf(-4), ...domeTop(-5)],
  dish_cheeseburger: [...plate, base, ['M-37 5H37V15H-37Z', '#7a3d29'], ['M-38 1H38L20 13L6 3L-12 10L-22 2Z', '#ffd34d'], ['M-35-6H35V1H-35Z', '#ea463d'], leaf(-12), ...domeTop(-13)],
  dish_fishburger: [...plate, base, leaf(8), ['M-37-3H37V9H-37Z', '#dfa24c'], ['M-34-7H34Q30 4 22-2Q14 6 4-2Q-8 7-16-2Q-28 5-34-7Z', '#fffdf2'], ['M-32-11H32V-7H-32Z', '#b0569c'], ...domeTop(-11)],
  dish_onionRings: [...plate, [ring(-20, 14, 24, 15), '#d9913a'], [ring(21, 15, 24, 15), '#e0a04a'], [ring(1, 2, 25, 16), '#d9913a'], [ring(-8, -14, 22, 14), '#eab35c'], [ring(9, -27, 19, 12), '#e0a04a']],
  dish_milkshake: [[e(0, 44, 24, 7), '#e9dfcf'], ['M10-30L21-58L27-55L17-28Z', '#5b8fc0'], ['M-25-20H25L16 43H-16Z', '#f29bb0'], ['M-29-18Q-32-38-12-38Q-2-54 12-40Q32-38 29-18Q14-8 0-15Q-14-8-29-18Z', '#fffaf0'], ['M-8-36Q-20-46-14-53Q-8-57-4-52Q2-56 6-50Q8-44-4-35Z', '#e2383f'], ['M-15-4L-10 32L-6 32L-10-4Z', '#fbd0da', 1]],
  dish_mushroomburger: [...plate, base, leaf(9), ['M-37-1H37L22 11L8 2L-10 10L-22 2Z', '#ffd34d'], ['M-36-3Q-34-14-22-13Q-12-16-6-12Q6-17 16-12Q34-15 36-3Z', '#a9785a'], [e(-20, -7, 7, 3) + e(2, -8, 7, 3) + e(22, -7, 7, 3), '#f0dcc0', 1], ...domeTop(-13)],
  dish_farmburger: [...plate, base, ['M-37 5H37V15H-37Z', '#7a3d29'], ['M-38 1H38L20 12L6 3L-12 10L-22 2Z', '#ffd34d'], ['M-42-5Q-34-12-26-5Q-18 2-10-5Q-2-12 6-5Q14 2 22-5Q30-12 42-5V1Q30-5 22 2Q14 8 6 2Q-2-5-10 2Q-18 8-26 2Q-34-5-42 1Z', '#b8433a'], ['M-38-10Q-30-20-10-17Q14-22 38-11Q34-3 20-6Q8 0-6-6Q-26-1-38-10Z', '#fffdf5'], [e(4, -13, 11, 5), '#ffbe2e', 1], ...domeTop(-17)],
  dish_fries: [...plate, ['M-24 0L-30-34L-21-36L-14 0ZM-14 0L-16-44H-7L-4 0ZM-4 0L0-40L9-39L6 0ZM6 0L14-46L23-43L16 0ZM14 0L26-32L34-28L24 0Z', '#ffd257'], ['M-30-8Q0 4 30-8L23 32H-23Z', '#d9483d'], [e(0, 14, 9), '#ffd257', 1]],
} satisfies Record<string, Layer[]>

const FACES: [body: string, skin: string, hair: string, long: boolean][] = [
  ['#4c8fd0', '#f3bf95', '#6b3a26', false], ['#d9594c', '#a86b47', '#2b2026', false],
  ['#7a5bb0', '#f7cfae', '#e0a03c', true], ['#e0a03c', '#8a5638', '#2b2026', true],
  ['#5c9c6c', '#f3bf95', '#b9b2ac', false], ['#c4688c', '#eab48c', '#a34a2a', true],
]
export function person([body, skin, hair, long]: (typeof FACES)[number]): Layer[] {
  return [
    ...(long ? [['M-29-8Q-34-40 0-38Q34-40 29-8L31 18H-31Z', hair] as Layer] : []),
    ['M-28 46Q-32 8 0 8Q32 8 28 46Z', body], [e(0, -6, 24, 22), skin],
    ['M-25-6Q-30-36 0-34Q30-36 25-6Q14-20 0-18Q-14-20-25-6Z', hair],
    [e(-8, -3, 3, 4) + e(8, -3, 3, 4), '#33202a', 1], [e(-15, 5, 4, 3) + e(15, 5, 4, 3), '#f08a78', 1],
  ]
}
/** Guests of Papillote: the six above and six more, because so many of them sit there at once. */
const GUESTS: typeof FACES = [...FACES,
  ['#3f7f8a', '#f7cfae', '#2b2026', true], ['#c98a4a', '#d99a6c', '#4a2c20', false], ['#8d4f86', '#f3bf95', '#cfc8c0', true],
  ['#5b6fa0', '#75482f', '#2b2026', false], ['#d98d9c', '#f9d9bd', '#6b3a26', true], ['#7f9a4e', '#eab48c', '#b5502c', false],
]
/** The tall white hat of a cook. */
const TOQUE: Layer[] = [['M-22-30Q-40-34-31-47Q-24-57-11-52Q0-62 11-52Q24-57 31-47Q40-34 22-30Z', '#fffdf6'], ['M-22-32H22V-16Q0-22-22-16Z', '#f1e8d6']]
/** Options for dressing the player character. */
export const LOOKS: Record<LookPart, string[]> = {
  skin: ['#f3bf95', '#f9d9bd', '#d99a6c', '#a86b47', '#75482f'],
  hair: ['#6b3a26', '#2b2026', '#e0a03c', '#b5502c', '#b9b2ac'],
  cut: ['short', 'long', 'bun'],
  scarf: ['#c9604b', '#dfb04e', '#6fa35a', '#5b8fc0', '#a96bb0'],
  shirt: ['#3f7f8a', '#c4688c', '#6f8f4e', '#4d5d8f', '#d98a3a'],
}
/** A baseball cap with a white front and a peak a shade darker than the rest. */
function baseballCap(colour: string): Layer[] {
  const dark = '#' + [1, 3, 5].map(i => Math.round(parseInt(colour.slice(i, i + 2), 16) * 0.78).toString(16).padStart(2, '0')).join('')
  return [[e(0, -42, 4, 3), dark], ['M-27-12Q-31-42 0-42Q31-42 27-12Q0-24-27-12Z', colour], ['M-14-18Q-15-39 0-40Q15-39 14-18Q0-23-14-18Z', '#fbf5e9', 1],
    ['M-25-17Q0-29 25-17Q36-9 32-5Q0-19-32-5Q-36-9-25-17Z', dark]]
}
const star = (x: number, y: number, r: number) => 'M' + Array.from({ length: 10 }, (_, i) => {
  const a = Math.PI * (i / 5 - 0.5), q = i % 2 ? r * 0.48 : r
  return `${(x + q * Math.cos(a)).toFixed(1)} ${(y + q * Math.sin(a)).toFixed(1)}`
}).join('L') + 'Z'
/** What the player wears on the head. The chosen colour goes to the scarf, baseball cap, beret or pillbox, otherwise to a neckerchief, and to the ribbon of the parcel too. */
function headwear(hat: Look['hat'], colour: string, hair: string): Layer[] {
  const neck: Layer = ['M-16 12Q0 20 16 12L18 18Q0 27-18 18Z', colour]
  switch (hat) {
    case 'baseball': return baseballCap(colour)
    case 'cap': return [neck, ['M-27-14L-21-38Q0-46 21-38L27-14Q0-23-27-14Z', '#fbf5e9'], ['M-26-16L-25-22Q0-31 25-22L26-16Q0-25-26-16Z', colour, 1]]
    case 'beret': return [['M-27-17Q-42-28-22-37Q4-48 30-32Q38-22 26-17Q0-26-27-17Z', colour], ['M1-40Q0-47 5-49L8-46Q5-44 6-39Z', colour]]
    // It is small, so the hair shows around it.
    case 'pillbox': return [['M-25-5Q-30-33 0-32Q30-33 25-5Q14-14 0-13Q-14-14-25-5Z', hair], ['M-18-45H18L20-24Q0-31-20-24Z', colour], ['M-20-30Q0-37 20-30L20-24Q0-31-20-24Z', '#f0b92e', 1]]
    case 'toque': return [neck, ...TOQUE]
    // Parchment with twisted ends like in the game's icon, tied with a ribbon.
    case 'parcel': return [neck,
      ['M-28-30L-45-45L-48-35L-43-29L-48-21L-42-14L-27-19ZM28-30L45-45L48-35L43-29L48-21L42-14L27-19Z', '#e2c791'],
      ['M-29-34L-43-40L-30-29L-45-29L-30-26L-42-18L-28-22ZM29-34L43-40L30-29L45-29L30-26L42-18L28-22Z', '#c9a566', 1],
      ['M-31-19Q-37-37-22-46Q-10-56 0-54Q10-56 22-46Q37-37 31-19Q0-31-31-19Z', '#f8e9c8'],
      ['M-22-41Q-11-49-3-49L-4-46Q-13-46-20-38ZM22-41Q11-49 3-49L4-46Q13-46 20-38Z', '#dcc190', 1],
      ['M-31-24Q0-37 31-24L31-17Q0-30-31-17Z', colour],
      ['M0-29Q-16-42-17-31Q-17-23 0-27ZM0-29Q16-42 17-31Q17-23 0-27Z', colour], [e(0, -29, 4), '#f0b92e']]
    case 'stars': return [neck, ['M-23-30Q-43-35-34-50Q-27-61-12-56Q0-67 12-56Q27-61 34-50Q43-35 23-30Z', '#fffdf6'],
      ['M-11-52Q-8-42-9-36L-12-36Q-13-44-14-51ZM11-52Q8-42 9-36L12-36Q13-44 14-51Z', '#e4dac6', 1],
      ['M-24-36Q0-42 24-36L24-15Q0-25-24-15Z', '#2f5d49'],
      [star(-17, -25, 5) + star(-9, -28.5, 5) + star(0, -30, 6) + star(9, -28.5, 5) + star(17, -25, 5), '#f5c234', 1]]
    // A dish cover worn as a helmet.
    case 'cover': return [neck, [e(0, -50, 5), '#dfb04e'], ['M-28-15Q-29-47 0-47Q29-47 28-15Q0-27-28-15Z', '#c3cdd1'],
      ['M-21-22Q-20-38-7-42L-5-38Q-15-34-16-24Z', '#f4fafa', 1], ['M12-40Q22-35 23-22L20-23Q19-33 11-37Z', '#9fadb3', 1],
      ['M-33-13Q0-30 33-13L32-7Q0-23-32-7Z', '#dfb04e']]
    default: return [['M-27-12Q-30-40 0-40Q30-40 27-12Q0-26-27-12Z', colour], [e(-12, -24, 3) + e(2, -31, 3) + e(14, -24, 3), '#fbeed6', 1]]
  }
}
function player(look: Look): Layer[] {
  const of = (k: LookPart) => LOOKS[k][look[k] % LOOKS[k].length]
  const hair = of('hair'), cut = of('cut')
  return [
    ...(cut === 'long' ? [['M-27-14Q-34 14-29 26Q0 34 29 26Q34 14 27-14Z', hair] as Layer] : []),
    ...(cut === 'bun' ? [[e(-27, 2, 9, 11) + e(27, 2, 9, 11), hair] as Layer] : []),
    [e(-12, 47, 10, 5) + e(12, 47, 10, 5), '#4a3020'],
    ['M-28 44Q-32 8 0 8Q32 8 28 44Z', of('shirt')], ['M-15 14H15L20 44H-20Z', '#fffaf0'],
    [e(0, -6, 24, 22), of('skin')], ['M-25-5Q-28-22 0-20Q28-22 25-5Q14-14 0-13Q-14-14-25-5Z', hair],
    ...headwear(look.hat, of('scarf'), hair),
    [e(-8, -2, 3, 4) + e(8, -2, 3, 4), '#33202a', 1], [e(-15, 6, 4, 3) + e(15, 6, 4, 3), '#f08a78', 1],
  ]
}

/** A hired cook: the same paper people, in a white coat and a tall hat. */
const COOK_FACES: [skin: string, hair: string, scarf: string][] = [['#f0b98f', '#a34a2a', '#c9604b'], ['#9a6240', '#2b2026', '#5b8fc0']]
function cook([skin, hair, scarf]: (typeof COOK_FACES)[number]): Layer[] {
  return [
    [e(-12, 47, 10, 5) + e(12, 47, 10, 5), '#4a3020'],
    ['M-28 44Q-32 8 0 8Q32 8 28 44Z', '#fffaf0'], [e(-8, 26, 2.5) + e(8, 26, 2.5) + e(-8, 35, 2.5) + e(8, 35, 2.5), '#a89a84', 1],
    [e(0, -4, 24, 22), skin], ['M-16 14Q0 22 16 14L18 20Q0 29-18 20Z', scarf],
    ['M-25-4Q-28-20 0-18Q28-20 25-4Q14-12 0-11Q-14-12-25-4Z', hair],
    ...TOQUE,
    [e(-8, 0, 3, 4) + e(8, 0, 3, 4), '#33202a', 1], [e(-15, 8, 4, 3) + e(15, 8, 4, 3), '#f08a78', 1],
  ]
}

/** The hired waiter, in a black waistcoat with a bow tie. */
const WAITER_ART: Layer[] = [
  [e(-12, 47, 10, 5) + e(12, 47, 10, 5), '#2f2730'],
  ['M-28 44Q-32 8 0 8Q32 8 28 44Z', '#fffaf0'], ['M-21 13L0 36L21 13Q26 24 25 45H-25Q-26 24-21 13Z', '#3b3f52'], [e(0, 41, 2), '#dfb04e', 1],
  [e(0, -6, 24, 22), '#f3c6a0'], ['M-26-2Q-32-36-4-37Q30-40 26-2Q22-14 10-20Q-4-16-16-20Q-24-14-26-2Z', '#2b2026'],
  ['M0 18L-13 11V25ZM0 18L13 11V25Z', '#c9604b'], [e(0, 18, 3.5), '#c9604b'],
  [e(-8, -2, 3, 4) + e(8, -2, 3, 4), '#33202a', 1], [e(-15, 6, 4, 3) + e(15, 6, 4, 3), '#f08a78', 1],
]

const SHADOW = `<filter id="s" x="-30%" y="-30%" width="170%" height="170%"><feDropShadow dx="2" dy="3.5" stdDeviation="2" flood-color="#2b1a10" flood-opacity=".38"/></filter>`

/** Pulls colours toward warm paper. */
function paper(hex: string): string {
  const tint = [236, 217, 186]
  return `rgb(${[1, 3, 5].map((i, n) => Math.round(parseInt(hex.slice(i, i + 2), 16) * 0.78 + tint[n] * 0.22)).join()})`
}
const cache = new Map<string, string>()
export function sprite(key: string, layers: Layer[]): string {
  let svg = cache.get(key)
  if (!svg) {
    const body = layers.map(([d, c, flat]) => `<path d="${d}" fill="${paper(c)}"${flat ? '' : ' filter="url(#s)"'}/>`).join('')
    // The size covers the biggest places where sprites are shown.
    svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-60 -60 120 120" width="200" height="200">${SHADOW}${body}</svg>`
    cache.set(key, svg)
  }
  return picture(svg)
}

export const itemArt = (id: ItemId | StockId) => sprite(id, ART[id])
export const dishArt = (id: RecipeId) => sprite(`dish_${id}`, ART[`dish_${id}`])
export const bellArt = () => sprite('bell', ART.bell)
export const recordArt = (id: RecordId) => sprite(`record_${id}`, ART[`record_${id}`])
export const gramophoneArt = () => sprite('gramophone', ART.gramophone)
/** Symbols on the sound switches, in the colour of their button. */
export const audioIcon = (channel: 'music' | 'effects') => `<svg viewBox="0 0 24 24" width="24" height="24" fill="currentColor"><path d="${channel === 'music'
  ? 'M9 4L20 2V16A3.5 3 0 1 1 18 13.4V7L11 8.3V18.5A3.5 3 0 1 1 9 15.9Z' : 'M3 9H7L13 4V20L7 15H3ZM15.5 8.5Q18 12 15.5 15.5L17 16.7Q20.5 12 17 7.3Z'}"/></svg>`
export const faceArt = (i: number) => sprite(`face${i}`, person(FACES[i % FACES.length]))
/** On a chair without shoes, on foot with them. */
export const guestArt = (i: number, onFoot: boolean) => sprite(`guest${i % GUESTS.length}${onFoot ? '-walks' : ''}`, [...(onFoot ? [[e(-12, 47, 10, 5) + e(12, 47, 10, 5), '#4a3020'] as Layer] : []), ...person(GUESTS[i % GUESTS.length])])
export const playerArt = (look: Look) => sprite(`player${Object.values(look).join('-')}`, player(look))
/** A stall with a striped awning. */
export const shopArt = () => sprite('shop', [
  ['M-36-10H-29V46H-36ZM29-10H36V46H29Z', '#8a5a3c'], ['M-40 18H40V46H-40Z', '#b98350'], [e(-20, 12, 9) + e(20, 12, 9), '#7fb54a'], [e(0, 10, 10), '#ea463d'],
  ...[-2, -1, 0, 1, 2].map((i): Layer => [`M${i * 18 - 9}-40H${i * 18 + 9}V-14A9 9 0 0 1 ${i * 18 - 9}-14Z`, i % 2 ? '#fbf3e2' : '#c9604b']),
])
/** Just the cap, for its tab in the shop. */
export const capArt = () => sprite('cap', baseballCap(LOOKS.scarf[0]))
export const cookArt = (who: number) => sprite(`cook${who}`, cook(COOK_FACES[who]))
export const waiterArt = () => sprite('waiter', WAITER_ART)

/** Room positions shared by the painted background and the clickable areas. */
const CRATES = [
  { x: 676, y: 282, w: 86, h: 74, gapX: 94, gapY: 82, columns: 3 },
  // Narrower ones when the menu needs more than twelve ingredients.
  { x: 672, y: 282, w: 64, h: 74, gapX: 70, gapY: 82, columns: 4 },
]
export function crateBox(i: number, count: number) {
  const c = CRATES[count > 12 ? 1 : 0]
  return { x: c.x + (i % c.columns) * c.gapX, y: c.y + Math.floor(i / c.columns) * c.gapY, w: c.w, h: c.h }
}
export const SEAT_X = [290, 430, 570, 710]
/** Hired cooks stand at the worktop, out of the player's way. */
export const COOK_SPOTS = [{ x: 190, y: 424 }, { x: 190, y: 552 }]

/** The static kitchen, painted once. */
export function kitchenArt(forTwo = false): string {
  const r = (x: number, y: number, w: number, h: number, f: string, rx = 0, s = true) =>
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${f}"${s ? ' filter="url(#s)"' : ''}/>`
  let b = r(0, 0, 1280, 720, '#d9b98f', 0, false)
  for (let i = 0; i < 9; i++) {
    b += r(0, 180 + i * 62, 1000, 2, '#b9966b', 0, false) + r((i * 230) % 900, 180 + i * 62, 2, 62, '#b9966b', 0, false)
  }
  // Wall and pass
  b += r(-10, -10, 1020, 190, '#55796f') + r(200, 40, 600, 130, '#f0dfbf', 10) + r(215, 55, 570, 115, '#2f4a52', 6)
  b += forTwo ? duoFurniture(r) : soloFurniture(r)
  // Pantry shelf
  b += r(670, 280, 290, 350, '#8a5a3c', 12) + r(664, 270, 290, 344, '#efdcb8', 12)
  // Notice board
  b += r(1000, -10, 300, 740, '#a9744f')
  return picture(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 720" width="1280" height="720">${SHADOW}${b}</svg>`)
}
type Rect = (x: number, y: number, w: number, h: number, f: string, rx?: number, s?: boolean) => string
const binArt = (r: Rect, x: number, y: number) =>
  `<path d="M${x + 6} ${y + 18}H${x + 62}L${x + 55} ${y + 78}H${x + 13}Z" fill="#7d8a86" filter="url(#s)"/>` + r(x, y + 8, 68, 13, '#94a19c', 6) + r(x + 24, y, 20, 9, '#94a19c', 4)
const boardArt = (r: Rect, x: number, y: number, w: number, h: number) => r(x, y, w, h, '#c08c5a', 12) + r(x + 7, y + 7, w - 14, h - 14, '#cc9c69', 8, false)

function soloFurniture(r: Rect): string {
  // Worktop: a sink with its tap on the left, and a chopping board for each hired cook, the knife pointing away from them
  let b = r(30, 250, 130, 390, '#8a5a3c', 10) + r(24, 240, 130, 380, '#efdcb8', 10)
  b += r(36, 252, 106, 108, '#c3cbc9', 14) + r(58, 264, 74, 84, '#8fa3a3', 12, false) + r(62, 272, 66, 72, '#a9cfd3', 10, false)
    + `<circle cx="100" cy="306" r="7" fill="#6f8686"/><path d="M76 330q8-7 16 0t16 0" fill="none" stroke="#e3f1f1" stroke-width="3" stroke-linecap="round"/>`
    + r(41, 301, 40, 10, '#8d9897', 5) + r(41, 280, 12, 12, '#c9604b', 6) + r(41, 320, 12, 12, '#5b8fc0', 6)
  for (const y of [384, 509]) {
    b += boardArt(r, 36, y, 106, 92) + `<path d="M50 ${y + 10}Q64 ${y + 22} 106 ${y + 21}V${y + 10}Z" fill="#dfe5e4" filter="url(#s)"/>` + r(104, y + 9, 32, 11, '#6b3a22', 5)
  }
  b += binArt(r, 55, 156)
  // Counter with chopping board
  b += r(236, 482, 402, 162, '#8a5a3c', 12) + r(230, 470, 402, 156, '#efdcb8', 12) + boardArt(r, 246, 486, 162, 124)
  for (let i = 0; i < 3; i++) b += `<ellipse cx="${456 + i * 66}" cy="545" rx="31" ry="31" fill="#dcc398"/>`
  return b
}
function duoFurniture(r: Rect): string {
  const block = (x: number, y: number, w: number, h: number) => r(x + 6, y + 10, w, h + 8, '#8a5a3c', 12) + r(x, y, w, h, '#efdcb8', 12)
  let b = binArt(r, 568, 566) + block(268, 556, 280, 98)
  for (const y of [246, 472]) b += block(24, y - 16, 182, 168) + r(40, y, 150, 136, '#c08c5a', 14)
  for (let i = 0; i < 3; i++) b += `<circle cx="${320 + i * 88}" cy="605" r="31" fill="#dcc398"/>`
  return b
}
export function awningArt(): string {
  let d = 'M10 6H630V38'
  for (let i = 0; i < 10; i++) d += 'q-31 30-62 0'
  return picture(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 70" width="640" height="70">${SHADOW}<path d="${d}Z" fill="#c9604b" filter="url(#s)"/></svg>`)
}
/** Has the bitmaps for a shift in the burger bar made ahead, during the break. */
export function prepareKitchen(forTwo = false) {
  kitchenArt(forTwo)
  awningArt()
  FACES.forEach((_, i) => faceArt(i))
  for (const [key, layers] of Object.entries(ART)) if (!key.startsWith('record_')) sprite(key, layers)
}
/** Fine paper grain laid over everything. */
export function grainArt(): string {
  return picture(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 720" width="1280" height="720"><filter id="g" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency=".75" numOctaves="3"/><feColorMatrix values="0 0 0 0 .3  0 0 0 0 .2  0 0 0 0 .1  .5 0 0 0 -.17"/></filter><rect width="1280" height="720" filter="url(#g)"/></svg>`)
}

/** The parcel from the game's icon, without its background. The same drawing is in `public/icon.svg`. */
export const parcelArt = () => picture(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="10 50 492 385" width="246" height="192">
  <filter id="s" x="-30%" y="-30%" width="160%" height="160%"><feDropShadow dx="4" dy="9" stdDeviation="7" flood-color="#2b1a10" flood-opacity=".45"/></filter>
  <g filter="url(#s)" fill="#efdcb8">
  <path d="M128 288L58 208L46 246L24 262L42 292L26 326L52 338L62 374Z"/>
  <path d="M384 288L454 208L466 246L488 262L470 292L486 326L460 338L450 374Z"/>
  </g>
  <path d="M122 284L62 240L116 290L48 296L116 298L70 342ZM390 284L450 240L396 290L464 296L396 298L442 342Z" fill="#cfb48a"/>
  <path filter="url(#s)" fill="#fbf3e2" d="M106 290Q150 172 256 172Q362 172 406 290Q362 412 256 412Q150 412 106 290Z"/>
  <path fill="#6d3f34" d="M146 278Q190 204 256 204Q322 204 366 278Q316 330 256 330Q196 330 146 278Z"/>
  <g filter="url(#s)">
  <path fill="#5cb045" d="M172 272Q160 226 206 222Q226 196 256 214Q292 194 308 224Q352 228 340 272Q300 300 256 298Q208 300 172 272Z"/>
  <path fill="#69b5dd" d="M168 276Q220 222 300 262L344 236V304L300 282Q220 324 168 276Z"/>
  </g>
  <path fill="#3f86b8" d="M226 274Q246 288 262 274Q246 258 226 274Z"/>
  <circle cx="197" cy="269" r="7" fill="#23262e"/>
  <g filter="url(#s)"><circle cx="292" cy="240" r="31" fill="#f5b52c"/></g>
  <circle cx="292" cy="240" r="24" fill="#ffe06a"/>
  <path d="M292 218V262M270 240H314M277 225L307 255M307 225L277 255" stroke="#fff4dc" stroke-width="4"/>
  <path filter="url(#s)" fill="#fbf3e2" d="M106 290Q146 268 166 292Q184 312 206 304Q230 326 256 312Q282 326 306 304Q328 312 346 292Q366 268 406 290Q362 412 256 412Q150 412 106 290Z"/>
  <path d="M150 326Q196 372 246 380M362 326Q316 372 266 380" fill="none" stroke="#dcc597" stroke-width="7" stroke-linecap="round"/>
  <path d="M206 160Q188 138 206 118T206 76M256 146Q238 124 256 104T256 62M306 160Q288 138 306 118T306 76" fill="none" stroke="#fbf3e2" stroke-width="13" stroke-linecap="round" opacity=".85"/></svg>`)
