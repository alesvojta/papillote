/**
 * Pictures of the composed dishes in Papillote, in the same paper style as the rest of the game. Each part has its own
 * layers: the method decides what the dish is served in and how the main ingredient is cut, the side lies behind it,
 * the seasoning beside it and on top. Named combinations get a picture of their own once found.
 */
import { bistroItemArt } from '../bistro/art'
import { itemArt, sprite, type Layer } from '../ui/art'
import type { PartId, SpecialId } from './dishes'
import type { MainId, MethodId, Parts, SeasoningId, SideId } from './types'

// ---- Shapes

type Point = [x: number, y: number]
const n = (v: number) => Math.round(v * 10) / 10
/** An ellipse, turned clockwise by `turn` degrees. */
const oval = (x: number, y: number, a: number, b = a, turn = 0) => {
  const c = Math.cos(turn * Math.PI / 180) * a, s = Math.sin(turn * Math.PI / 180) * a
  return `M${n(x - c)} ${n(y - s)}A${a} ${b} ${turn} 1 0 ${n(x + c)} ${n(y + s)}A${a} ${b} ${turn} 1 0 ${n(x - c)} ${n(y - s)}Z`
}
/** A strip `long` and `wide`, turned clockwise. */
const strip = (x: number, y: number, long: number, wide: number, turn: number) => {
  const a = turn * Math.PI / 180, u = [Math.cos(a) * long / 2, Math.sin(a) * long / 2], v = [-Math.sin(a) * wide / 2, Math.cos(a) * wide / 2]
  return `M${n(x - u[0] - v[0])} ${n(y - u[1] - v[1])}L${n(x + u[0] - v[0])} ${n(y + u[1] - v[1])}L${n(x + u[0] + v[0])} ${n(y + u[1] + v[1])}L${n(x - u[0] + v[0])} ${n(y - u[1] + v[1])}Z`
}
/** A soft closed shape between the points. */
const blob = (points: Point[], dx = 0, dy = 0) => {
  const mid = (a: Point, b: Point) => `${n((a[0] + b[0]) / 2 + dx)} ${n((a[1] + b[1]) / 2 + dy)}`
  return `M${mid(points.at(-1)!, points[0])}${points.map((p, i) => `Q${n(p[0] + dx)} ${n(p[1] + dy)} ${mid(p, points[(i + 1) % points.length])}`).join('')}Z`
}
/** Points drawn around 0, 0 moved to their place, turned and scaled. */
const put = (points: Point[], x: number, y: number, turn = 0, scale = 1): Point[] => {
  const a = turn * Math.PI / 180, c = Math.cos(a) * scale, s = Math.sin(a) * scale
  return points.map(([px, py]) => [x + px * c - py * s, y + px * s + py * c])
}
/** Something thick lying flat: the top and the side below it. */
const slab = (points: Point[], depth: number, top: string, side: string): Layer[] => [[blob(points, 0, depth), side], [blob(points), top, 1]]
const marks = (list: [x: number, y: number, long: number][], turn: number, colour = '#5a2a1a', wide = 3.4): Layer => [list.map(([x, y, long]) => strip(x, y, long, wide, turn)).join(''), colour, 1]

// ---- What it is served in

const SERVED: Record<MethodId, Layer[]> = {
  // A steel pan, a clay dish from the oven, a wooden board with paper and a blue plate
  pan: [['M30-24L49-54Q55-59 58-54Q60-51 57-47L42-16Z', '#33383f'], [oval(0, 13, 51, 40), '#4a525b'], [oval(0, 10, 51, 39), '#6a737c', 1], [oval(0, 11, 45, 33), '#ccd2d0', 1], [oval(0, 13, 42, 30), '#dfe3df', 1]],
  baked: [[`${oval(-52, 6, 8, 10)}${oval(52, 6, 8, 10)}`, '#a34a30'], [oval(0, 16, 53, 38), '#8a3c27'], [oval(0, 10, 53, 38), '#c4623f', 1], [oval(0, 10, 46, 31.5), '#a34a30', 1], [oval(0, 12, 45, 30), '#f7ecd6', 1]],
  grilled: [['M-52-28H46Q56-28 56-18V40Q56 50 46 50H-46Q-56 50-56 40V-18Q-56-28-46-28Z', '#9a6234'], ['M-46-28H46Q56-28 56-18V35Q56 45 46 45H-46Q-56 45-56 35V-18Q-56-28-46-28Z', '#c98f55', 1],
    ['M-46-21L44-23L48 36L-43 39Z', '#fffaf0'], ['M-46-21L44-23L44.5-17L-45.6-15ZM-43.5 33L47.6 30L48 36L-43 39Z', '#e59a88', 1]],
  cold: [[oval(0, 15, 56, 41), '#2c5f80'], [oval(0, 11, 56, 41), '#4a8bb5', 1], [oval(0, 11, 46, 32), '#3a769d', 1], [oval(0, 12, 45, 31), '#eaf3f3', 1]],
}

// ---- Main ingredients, one drawing for each way of cooking

const STEAK: Point[] = [[-32, -4], [-22, -17], [-2, -14], [14, -18], [32, -8], [30, 8], [12, 14], [-6, 11], [-26, 14]]
const FILLET: Point[] = [[-34, -6], [-20, -14], [6, -15], [30, -9], [38, 0], [30, 9], [4, 13], [-24, 12], [-36, 6]]
/** A drumstick with the bone to the left. */
const drumstick = (x: number, y: number, turn: number, top: string, side: string): Layer[] => [
  [`${blob(put([[-32, -5], [-26, -3], [-14, -3], [-14, 3], [-26, 3], [-32, 6], [-35, 1]], x, y, turn))}`, '#fbf3e2'],
  ...slab(put([[-18, -3], [-6, -10], [8, -14], [22, -8], [24, 4], [12, 12], [-4, 9], [-18, 4]], x, y, turn), 3, top, side),
]
const slice = (x: number, y: number, a: number, b: number, turn: number, edge: string, inside: string): Layer[] => [[oval(x, y, a, b, turn), edge], [oval(x + 1, y, a - 3, b - 3, turn), inside, 1]]
const PEAR: Point[] = [[-27, 0], [-25, -6], [-12, -6], [2, -17], [20, -16], [27, 0], [20, 16], [2, 17], [-12, 6], [-25, 6]]
const halfPear = (x: number, y: number, turn: number, skin: string, flesh: string, core: string, stem = true): Layer[] => [
  ...(stem ? [[strip(...(put([[-27, 0]], x, y, turn)[0]), 12, 3.4, turn + 14), '#6b4226'] as Layer] : []),
  [blob(put(PEAR, x, y, turn), 0, 2), skin], [blob(put(PEAR, x, y, turn, 0.86)), flesh, 1], [blob(put([[-4, 0], [6, -5], [13, 0], [6, 5]], x, y, turn)), core, 1],
]
const cap = (x: number, y: number, a: number, top: string, stem = '#f5e6cc', light = '#ffe9cf'): Layer[] => [
  [`M${x - a * .3} ${y}H${x + a * .3}L${x + a * .38} ${y + a * .85}Q${x} ${y + a * 1.1} ${x - a * .38} ${y + a * .85}Z`, stem],
  [`M${x - a} ${y + a * .2}C${x - a} ${y - a * 1.05} ${x + a} ${y - a * 1.05} ${x + a} ${y + a * .2}Q${x} ${y + a * .6} ${x - a} ${y + a * .2}Z`, top], [oval(x - a * .35, y - a * .25, a * .24, a * .16), light, 1],
]
/** A mushroom cut in half lengthwise. */
const cut = (x: number, y: number, s: number, turn: number, edge: string, flesh: string): Layer[] => {
  const shape: Point[] = [[-15, 2], [-13, -11], [0, -17], [13, -11], [15, 2], [5, 3], [5, 15], [-5, 15], [-5, 3]]
  return [[blob(put(shape, x, y, turn, s)), edge], [blob(put(shape, x, y, turn, s * .74)), flesh, 1]]
}
const fold = (x: number, y: number, turn: number, s: number, dark: string, light: string, line: string): Layer[] => [
  [blob(put([[-17, -6], [-6, -11], [9, -9], [18, 0], [10, 9], [-6, 10], [-16, 5]], x, y, turn, s)), dark], [blob(put([[-12, -5], [0, -8], [12, -2], [4, 3], [-8, 2]], x, y, turn, s)), light, 1],
  [blob(put([[-13, 3], [0, 6], [12, 2], [12, 4], [0, 8.5], [-13, 5.5]], x, y, turn, s)) + blob(put([[-10, -4], [0, -5.5], [10, -2], [10, 0], [0, -3], [-10, -1.5]], x, y, turn, s)), line, 1],
]
const MAIN: Record<MainId, Record<MethodId, Layer[]>> = {
  beef: {
    pan: [...slab(put(STEAK, -2, 13), 6, '#94492f', '#5b2c20'), [blob(put([[-31, -4], [-22, -16], [-3, -14], [-3, -10], [-20, -11], [-27, -2]], -2, 13)), '#f3d9b4', 1],
      ['M8-1L20-3L21 0L9 2ZM10 6L22 4L23 7L11 9ZM-14 8L-2 6L-1 9L-13 11ZM-12 15L0 13L1 16L-11 18Z', '#6b3120', 1], ...slice(25, 23, 8, 14, 18, '#5b2c20', '#e8857a'), ...slice(38, 20, 7, 13, 18, '#5b2c20', '#e8857a')],
    baked: [...slab(put([[-26, 0], [-20, -16], [0, -20], [18, -14], [20, 4], [0, 14], [-20, 12]], -14, 8), 4, '#7a3a26', '#4c2216'), ['M-32 0L-14-8L-13-5L-31 3ZM-30 9L-14 2L-13 5L-29 12Z', '#a8583a', 1],
      ...slice(2, 14, 13, 18, 14, '#6b3120', '#d9766a'), ...slice(17, 17, 13, 18, 14, '#6b3120', '#e08578'), ...slice(32, 19, 12, 17, 14, '#6b3120', '#eb978a')],
    grilled: [...slab(put(STEAK, 2, 14, 4, 1.05), 5, '#8a432c', '#55281b'), ['M-28 6Q-6 4 8 18L4 26L-1 24Q0 16-28 12Z', '#fbf0dc', 1], marks([[-16, 4, 18], [-2, 4, 22], [12, 6, 26], [25, 10, 24], [-18, 20, 14], [16, 22, 12]], 112, '#401a12', 3.6)],
    cold: [0, 60, 120, 180, 240, 300].flatMap(a => fold(2 + Math.cos(a * Math.PI / 180) * 21, 14 + Math.sin(a * Math.PI / 180) * 12, a + 90, .92, '#b52a3a', '#d8505a', '#f5b5b0')).concat([['M-6 8L6 6L4 13ZM2 15L14 14L9 21ZM-12 17L-2 18L-8 23Z', '#fdf0c0']]),
  },
  chicken: {
    pan: [...slab(put(FILLET, -14, 6, -8, .74), 6, '#e8ab4c', '#b87428'), ['M-32 2L-22-3L-21 0L-31 5ZM-16 2L-6-3L-5 0L-15 5Z', '#b87428', 1], ...[2, 14, 26, 38].flatMap((x, i) => slice(x, 18 + i, 8, 14, 20, '#d08c34', '#fff1d8'))],
    baked: [...slab([[-30, 18], [-28, -4], [-10, -18], [14, -18], [30, -4], [32, 18], [18, 28], [-16, 28]], 4, '#dd9436', '#a8622a'), [blob([[-14, -10], [2, -16], [18, -10], [14, -5], [2, -9], [-10, -4]]), '#f3bd66', 1],
      ['M-19 28L-10 38L-5 43L0 38L-4 34L-12 22ZM21 28L13 38L8 43L3 38L7 34L14 22Z', '#fbf3e2'],
      ...slab([[-38, 10], [-28, -2], [-14, 6], [-6, 24], [-14, 34], [-30, 26]], 2, '#eba845', '#9c5a24'), ...slab([[40, 10], [30, -2], [16, 6], [8, 24], [16, 34], [32, 26]], 2, '#eba845', '#9c5a24'),
      [oval(-25, 10, 6, 3.4, 40) + oval(27, 10, 6, 3.4, -40), '#fbd58a', 1], ['M0-4L3-4L2 16L1 16Z', '#a8622a', 1]],
    grilled: [...drumstick(-4, 6, 172, '#dc9238', '#9c5a24'), marks([[-20, 8, 17], [-11, 8, 21], [-2, 6, 18]], 70), ...drumstick(4, 26, 184, '#e8a548', '#9c5a24'), marks([[-13, 26, 17], [-4, 26, 21], [5, 26, 18]], 70)],
    cold: [0, 1, 2, 3].flatMap((i): Layer[] => { const x = -18 + i * 16, y = 15 - (i % 3 ? 3 : 0), turn = -14 + i * 9, shape: Point[] = [[-9, -14], [2, -19], [11, -10], [11, 6], [5, 18], [-6, 17], [-11, 2]]
      return [[blob(put(shape, x, y, turn, 1.12)), '#d59a52'], [blob(put(shape, x + 1, y, turn, .94)), '#fff3e0', 1], [strip(x - 1, y - 6, 9, 1.6, turn + 60) + strip(x + 2, y + 2, 11, 1.6, turn + 60) + strip(x, y + 9, 8, 1.6, turn + 60), '#ecd3b0', 1]] }),
  },
  salmon: {
    pan: [...slab(put(FILLET, 0, 12, -6), 9, '#e8a050', '#f27e4c'), ['M-28 24L-24 14L-20 14L-24 26ZM-8 27L-5 17L-1 17L-4 28ZM12 25L14 15L18 15L16 26Z', '#fbc7a8', 1], ['M-22 6L-6 3L-5 6L-21 9ZM2 4L18 1L19 4L3 7ZM-14 14L2 11L3 14L-13 17ZM14 10L28 7L29 10L15 13Z', '#b86a28', 1]],
    baked: [['M4-14C32-16 42 4 34 22C30 33 18 35 16 26C15 18 10 14 4 14C-2 14-7 18-8 26C-10 35-22 33-26 22C-34 4-24-16 4-14Z', '#8d99a6'], ['M4-10C28-12 37 5 30 20C27 28 20 30 19 24C18 14 11 10 4 10C-3 10-10 14-11 24C-12 30-19 28-22 20C-29 5-20-12 4-10Z', '#f58a5c', 1],
      ['M-20 14Q-20-2-4-6L-3-3Q-16 1-16 15ZM28 14Q28-2 12-6L11-3Q24 1 24 15ZM3-9H5V9H3Z', '#fdd0b4', 1], [oval(4, 13, 5, 4), '#fdf3e2', 1]],
    grilled: [...slab(put(FILLET, 0, 14, 6), 7, '#f58a5c', '#d8603a'), ['M-20 2Q-16 12-22 22L-18 22Q-12 12-16 3ZM-2 2Q2 14-4 25L0 26Q6 14 2 2ZM17 6Q21 16 15 26L19 26Q25 16 21 7Z', '#fdd0b4', 1], marks([[-20, 14, 24], [-7, 15, 28], [7, 16, 28], [21, 17, 22]], 122, '#7a3018', 3.6)],
    cold: [...fold(-14, 6, -20, 1.05, '#f0703c', '#ff9a62', '#ffe0cc'), ...fold(18, 6, 24, 1.05, '#f0703c', '#ff9a62', '#ffe0cc'), ...fold(-18, 24, 10, 1.05, '#f0703c', '#ff9a62', '#ffe0cc'), ...fold(22, 25, -16, 1.05, '#f0703c', '#ff9a62', '#ffe0cc'), ...fold(2, 15, 4, 1.1, '#f57a44', '#ffa870', '#ffe9da')],
  },
  zucchini: {
    pan: ([[-18, 4], [2, 0], [22, 5], [-24, 21], [-3, 19], [18, 23], [36, 18]] as Point[]).flatMap(([x, y], i): Layer[] => [[oval(x, y + 3, 12, 10), '#3f7a2c'], [oval(x, y, 12, 10), '#5c9440', 1], [oval(x, y, 9.5, 7.8), i % 2 ? '#f0e29a' : '#e6eda6', 1], [oval(x - 3, y - 1, 1.6, 2.4) + oval(x + 3, y, 1.6, 2.4) + oval(x, y + 3, 2, 1.4), '#c08a3c', 1]]),
    baked: ([[-2, 3, -8], [6, 23, -8]] as const).flatMap(([x, y, turn]): Layer[] => [...slab(put([[-36, 0], [-28, -9], [0, -10], [28, -8], [37, 0], [28, 8], [0, 9], [-28, 8]], x, y, turn), 5, '#5c9440', '#3f7a2c'), [blob(put([[-31, 0], [-24, -6], [0, -7], [24, -5], [31, 0], [24, 5], [0, 6], [-24, 5]], x, y, turn)), '#f3d67a', 1],
      [([[-18, -1], [-4, 1], [10, -2], [21, 1]] as Point[]).map(p => { const [a, b] = put([p], x, y, turn)[0]; return oval(a, b, 4.5, 2.6, turn) }).join(''), '#c8853a', 1]]),
    grilled: ([[-2, -3, -12], [3, 11, -8], [6, 26, -4]] as const).flatMap(([x, y, turn]): Layer[] => [[blob(put([[-35, 0], [-29, -8], [0, -7], [29, -7], [36, 0], [29, 7], [0, 7], [-29, 7]], x, y, turn)), '#4f8a36'], [blob(put([[-31, 0], [-26, -5], [0, -4.6], [26, -5], [31, 0], [26, 4.6], [0, 4.4], [-26, 5]], x, y, turn)), '#dfe89a', 1],
      marks([-20, -7, 6, 19].map(d => { const [a, b] = put([[d, 0]], x, y, turn)[0]; return [a, b, 12] }), turn + 112, '#54401f', 3.4)]),
    cold: ([[-18, 3, -18], [16, 0, 16], [-20, 21, 14], [22, 20, -20], [1, 12, 0], [2, 27, 6]] as const).flatMap(([x, y, turn]): Layer[] => [[blob(put([[-20, -7], [-4, -11], [14, -9], [20, 0], [12, 9], [-6, 9], [-20, 5]], x, y, turn)), '#6ea548'], [blob(put([[-17, -5], [-4, -8], [12, -6], [16, 0], [10, 6], [-6, 6], [-17, 3]], x, y, turn)), '#dcf0a8', 1], [blob(put([[-10, -2], [2, -5], [11, 0], [2, 3], [-8, 2]], x, y, turn)), '#b4d878', 1]]),
  },
  mushroom: {
    pan: [...cut(-18, 5, 1, -24, '#8a5230', '#eec48c'), ...cut(6, 0, 1, 12, '#8a5230', '#e6b87c'), ...cut(28, 8, 1, 40, '#8a5230', '#eec48c'), ...cut(-12, 25, 1, 160, '#8a5230', '#e6b87c'), ...cut(12, 22, 1.05, -12, '#8a5230', '#f2cd98')],
    baked: [...cap(-14, 1, 17, '#a85a3a'), ...cap(20, 0, 17, '#b5643f'), ...cap(2, 17, 19, '#c06a44'), ...cap(33, 22, 13, '#a85a3a')],
    grilled: [...([[-6, 2, -8], [6, 24, -8]] as const).flatMap(([x, y, turn]): Layer[] => [[strip(x, y, 82, 3, turn), '#8a6238'], ...[-22, 0, 22].flatMap((d): Layer[] => {
      const [a, b] = put([[d, 0]], x, y, turn)[0]
      return [[oval(a, b + 2, 11.5, 10.5), '#6b3a24'], [oval(a, b, 11.5, 10), '#b9714a', 1], marks([[a - 4, b, 13], [a + 3.5, b, 14]], 115, '#4a2214', 2.8)]
    })])],
    cold: [...cap(-20, 3, 13, '#f3e3c4', '#e6d2ae', '#fffdf5'), ...cap(6, -2, 13, '#f7ead0', '#e6d2ae', '#fffdf5'), ...cap(28, 6, 13, '#f3e3c4', '#e6d2ae', '#fffdf5'), ...cap(-10, 20, 14, '#f7ead0', '#e6d2ae', '#fffdf5'), ...cap(17, 21, 14, '#fbf0da', '#e6d2ae', '#fffdf5'), [oval(-24, 27, 2.6) + oval(3, 13, 2.6) + oval(34, 26, 2.6) + oval(4, 35, 2.6), '#c8402f']],
  },
  pear: {
    pan: [[blob([[-36, 10], [-16, -12], [18, -12], [42, 8], [34, 34], [0, 40], [-32, 32]]), '#d98a24'], [blob([[-31, 12], [-14, -5], [16, -6], [35, 10], [28, 27], [0, 32], [-26, 26]]), '#eca83a', 1], ...halfPear(-16, 12, 72, '#a8581a', '#f9cf72', '#c47a26'), ...halfPear(5, 14, 88, '#a8581a', '#fbd988', '#c47a26'), ...halfPear(26, 13, 106, '#a8581a', '#f9cf72', '#c47a26')],
    baked: [...halfPear(-14, 10, 74, '#a8862c', '#f6dc8e', '#9c6426'), ...halfPear(19, 12, 104, '#a8862c', '#f9e6a0', '#9c6426'), [blob(put([[-20, -3], [-8, -3], [-2, 0], [-8, 3], [-20, 3]], -14, 10, 74)) + blob(put([[-20, -3], [-8, -3], [-2, 0], [-8, 3], [-20, 3]], 19, 12, 104)), '#e8b04a', 1]],
    grilled: [...halfPear(-14, 10, 78, '#a8a02c', '#fbeeb0', '#d9a850'), marks([[-13, -4, 10], [-14, 7, 22], [-13, 17, 28], [-13, 26, 20]], -12), ...halfPear(20, 12, 100, '#a8a02c', '#fbeeb0', '#d9a850'), marks([[19, -2, 10], [20, 9, 22], [20, 19, 28], [20, 28, 20]], -12)],
    cold: [...halfPear(-18, 11, 80, '#8cb43c', '#fdfbe0', '#c9b878'), ...[0, 1, 2].flatMap((i): Layer[] => { const x = 6 + i * 13, y = 12 + i * 3, turn = 88 + i * 13; return [[blob(put(PEAR, x, y, turn, .9), 0, 1.5), '#8cb43c'], [blob(put(PEAR, x - 1, y, turn, .78)), '#fffde8', 1]] })],
  },
}

// ---- Sides, behind the main ingredient on the left

const wedge = (x: number, y: number, turn: number, s = 1): Layer[] => [
  [blob(put([[-17, 3], [-10, -7], [6, -8], [17, 1], [8, 8], [-8, 8]], x, y, turn, s)), '#c07f2c'], [blob(put([[-13, 1], [-7, -6], [6, -6.5], [13, 0], [5, 3], [-7, 3]], x, y, turn, s)), '#fbdc72', 1],
]
const LEAF: Point[] = [[0, -16], [9, -14], [8, -7], [15, -3], [10, 3], [14, 10], [4, 11], [0, 17], [-6, 11], [-14, 9], [-10, 2], [-15, -4], [-8, -8], [-9, -14]]
const leaf = (x: number, y: number, turn: number, s: number, dark: string, light: string): Layer[] => [
  [blob(put(LEAF, x, y, turn, s)), dark], [blob(put(LEAF, x, y, turn, s * .68)), light, 1], [strip(x, y, 22 * s, 1.8, turn + 90), '#eefbc8', 1],
]
const SIDE: Record<Exclude<SideId, 'cream'>, Layer[]> = {
  potato: [...wedge(-24, -14, -28), ...wedge(-4, -20, 8), ...wedge(-32, 2, -50), ...wedge(-12, -4, -12)],
  rice: [['M-47 4C-46-34-4-40 4-6Q4 12-22 14Q-46 14-47 4Z', '#e3d7b8'], ['M-46 0C-44-34-6-39 2-8Q0 6-22 8Q-44 8-46 0Z', '#fffdf5', 1],
    [([[-36, -6, 20], [-28, -16, -30], [-18, -24, 40], [-10, -14, -20], [-22, -6, 70], [-34, 3, -10], [-12, 0, 30], [-5, -7, -60], [-20, 4, 0], [-27, -23, 80], [-9, -23, 10], [-39, -13, 60]] as const).map(([x, y, turn]) => oval(x, y, 3.4, 1.4, turn)).join(''), '#cfc09a', 1]],
  bread: ([[-26, -10, -16], [-6, -14, 8]] as const).flatMap(([x, y, turn]): Layer[] => {
    const loaf: Point[] = [[-15, 19], [-14, 0], [-19, -8], [-13, -19], [0, -17], [13, -19], [19, -8], [14, 0], [15, 19], [0, 18]]
    return [[blob(put(loaf, x, y, turn)), '#a5642a'], [blob(put(loaf, x, y, turn, .8)), '#f8dfa8', 1], [oval(x - 5, y - 6, 2, 1.4) + oval(x + 5, y - 9, 1.6, 1.2) + oval(x + 2, y + 2, 2, 1.4) + oval(x - 5, y + 6, 1.6, 1.2), '#dcb271', 1]]
  }),
  salad: [...leaf(-32, -4, -50, 1.05, '#4c9c3c', '#8fd05a'), ...leaf(-6, -20, 20, 1.05, '#4c9c3c', '#a5dc6c'), ...leaf(-22, -14, -14, 1.15, '#64b548', '#bdea84'), ...leaf(-8, -4, 40, .85, '#7a3f6a', '#b0658f'),
    [oval(-34, -16, 7.5), '#e0432f'], [oval(-36, -18, 2.4, 1.8), '#ffb09c', 1], [oval(6, -10, 6.5), '#e0432f'], [oval(4, -12, 2, 1.6), '#ffb09c', 1]],
}
/** Cooked into a sauce, in a little bowl, or whipped for the pear. */
const CREAM: Record<'sauce' | 'bowl' | 'whipped', Layer[]> = {
  sauce: [[blob([[-42, 4], [-32, -14], [-8, -20], [18, -19], [38, -8], [44, 12], [34, 32], [6, 40], [-22, 37], [-40, 24]]), '#eab968'], [blob([[-40, 3], [-30, -14], [-8, -19], [18, -18], [37, -8], [41, 11], [32, 29], [6, 37], [-22, 34], [-38, 22]]), '#fbdf9f', 1],
    ['M-36 8Q-28-10-8-13L-7-10Q-25-7-33 9ZM-30 20Q-20 31-2 33L-2 30Q-18 28-27 18ZM-26-2Q-18-7-10-7L-10-5Q-18-4-24 0Z', '#fffaf0', 1]],
  bowl: [['M-42-10H2Q1 10-10 14H-30Q-41 10-42-10Z', '#c9604b'], [oval(-20, -10, 22, 10), '#d97b64', 1], [oval(-20, -10, 18.5, 7.8), '#fffdf6', 1], ['M-32-11Q-24-18-14-14Q-6-11-14-8Q-20-6-22-10Q-19-8-15-10Q-14-13-22-12Q-28-11-31-9Z', '#e2d6bf', 1]],
  whipped: [[blob([[-44, 4], [-42, -8], [-30, -12], [-14, -13], [0, -8], [2, 4], [-8, 12], [-34, 12]]), '#fffdf8'], [blob([[-37, -9], [-32, -20], [-18, -22], [-6, -17], [-5, -7], [-20, -3]]), '#fffdf8'], ['M-31-20Q-29-32-18-40Q-19-32-12-27Q-6-20-14-15Q-28-13-31-20Z', '#fffdf8'],
    ['M-41 4Q-22 11-1 2L-2 5Q-22 14-40 7ZM-34-9Q-20-3-7-10L-8-7Q-20 0-33-6ZM-28-20Q-20-16-13-20L-14-17Q-21-14-27-17Z', '#d9ccb6', 1]],
}

// ---- Seasoning, some of it beside and some on top

const lemonSlice = (x: number, y: number, r: number): Layer[] => [[oval(x, y, r, r * .92), '#f0b818'], [oval(x, y, r * .8, r * .73), '#fff6c8', 1],
  [[0, 60, 120, 180, 240, 300].map(a => blob(put([[r * .16, 0], [r * .62, -r * .24], [r * .72, 0], [r * .62, r * .24]], x, y, a + 12))).join(''), '#fbd93c', 1]]
const sprig = (x: number, y: number, turn: number, s = 1): Layer[] => [
  [strip(x, y, 42 * s, 2.2, turn), '#3f7a2c'],
  [[-18, -10, -2, 6, 14].map(d => [-1, 1].map(side => blob(put([[0, 0], [2, -3], [9, -5], [13, 0], [9, 3.5]], ...put([[d * s, 0]], x, y, turn)[0], turn + side * 52, s))).join('')).join('') + blob(put([[18, 0], [22, -4], [30, 0], [22, 4]], x, y, turn, s)), '#4fa53c'],
]
const clove = (x: number, y: number, turn: number, s = 1): Layer[] => [[blob(put([[-9, 0], [-4, -5.5], [6, -5], [11, 1], [5, 5], [-5, 4.5]], x, y, turn, s)), '#fffaf2'], [blob(put([[-6, 1.5], [0, 2.6], [7, 1.6], [4, 4], [-4, 4]], x, y, turn, s)), '#c9a2bd', 1]]
const SEASONING: Record<SeasoningId, { beside: Layer[]; top: Layer[] }> = {
  butter: { beside: [], top: [[blob([[-14, 12], [-8, 3], [4, 6], [16, 1], [24, 8], [20, 16], [25, 24], [15, 22], [8, 28], [0, 20], [-10, 22]]), '#ffd94a', 1], [blob([[-8, 12], [-4, 7], [4, 9], [10, 7], [8, 11], [-2, 13]]), '#fff2a8', 1],
    ['M-5 2L13 0V9L-3 12Z', '#e8b41e'], ['M-5 2L3-6L20-7L13 1Z', '#fff09a', 1], ['M13 1L20-7V1L13 9Z', '#f5cb3a', 1]] },
  lemon: { beside: [...lemonSlice(35, -14, 14), ...lemonSlice(19, -21, 13)], top: lemonSlice(6, 9, 11) },
  garlic: { beside: [['M22-36L26-20H34L31-38L27-34Z', '#d9c69c'], ['M29-28Q48-20 47-6Q44 4 29 4Q14 4 11-6Q10-20 29-28Z', '#fffaf4'], ['M27-23Q16-12 23 3L19 2Q11-12 27-23ZM31-23Q42-12 35 3L39 2Q47-12 31-23ZM28-22H30V3H28Z', '#c08fb2', 1]], top: [...clove(-2, 9, -20), ...clove(16, 15, 24), ...clove(-30, 30, 10, 1.1)] },
  herbs: { beside: [...sprig(28, -14, 62), ...sprig(40, -5, 82, .8)], top: [...sprig(4, 11, -24, .72), [([[-14, 18], [-6, 25], [20, 6], [22, 20], [10, 24], [30, 14], [-20, 8], [-30, 30], [34, 28]] as Point[]).map(([x, y], i) => oval(x, y, 2.7, 1.5, i * 50)).join(''), '#3f8f2e', 1]] },
  honey: { beside: [[strip(40, -32, 34, 4, -52), '#a8703c'], [oval(27, -15, 11, 8.5, -52), '#c98a3c'], [strip(23.5, -10.5, 14, 2.4, 38) + strip(27, -15, 17, 2.4, 38) + strip(30.5, -19.5, 14, 2.4, 38), '#8a5426', 1], ['M20-10Q30-2 35-9Q34 2 29 5Q27 12 24 5Q16 0 20-10Z', '#e8960c', 1]],
    top: [['M-19 13Q-15-1-8 1Q-5 4-9 16Q-10 21-7 18Q-2-1 5 0Q9 2 5 16Q3 23 7 19Q12 0 18 1Q22 3 18 16Q16 23 20 20Q24 6 30 6Q34 9 30 20Q30 25 27 25Q26 22 28 12Q26 12 23 22Q20 28 15 26Q12 22 16 8Q14 8 10 21Q7 28 2 25Q-1 21 3 6Q1 8-3 19Q-7 26-12 22Q-15 18-11 7Q-14 7-16 15Q-18 18-19 13Z', '#e8960c'], ['M-15 7Q-12 2-10 4L-13 9ZM-1 6Q2 2 4 3L1 8ZM12 7Q15 3 17 4L14 9Z', '#ffd976', 1], [blob([[-34, 28], [-28, 24], [-20, 28], [-22, 34], [-31, 34]]), '#e8960c', 1]] },
}

// ---- Putting it together

/** Moves and scales finished layers. The paths above use absolute commands only. */
const move = (layers: Layer[], x: number, y: number, s: number): Layer[] => layers.map(([d, ...rest]) => [d.replace(/([MLHVQCAZ])([^MLHVQCAZ]*)/g, (_, c: string, list: string) => {
  const v = (list.match(/-?\d*\.?\d+/g) ?? []).map(Number)
  return c + v.map((a, i) => n(c === 'H' ? a * s + x : c === 'V' ? a * s + y : c !== 'A' ? a * s + (i % 2 ? y : x) : i % 7 < 2 ? a * s : i % 7 < 5 ? a : a * s + (i % 7 === 5 ? x : y))).join(' ')
}), ...rest] as Layer)

const layersOf = ({ main, method, side, seasoning }: Parts): Layer[] => {
  const cream = main === 'pear' ? 'whipped' : method === 'pan' || method === 'baked' ? 'sauce' : 'bowl'
  // A little smaller, so that the handle and the shadows are not cut off at the edge.
  return move([...SERVED[method], ...(side === 'cream' ? CREAM[cream] : SIDE[side]), ...SEASONING[seasoning].beside, ...move(MAIN[main][method], 3, 6, .95), ...move(SEASONING[seasoning].top, 2, 6, .9)], -1, 0, .95)
}
/** `special` only when the player has found it, so that the picture gives nothing away. */
export const dishArt = (p: Parts, special: SpecialId | null = null) => special
  ? sprite(`papillote_${special}`, move(SPECIAL[special], -1, 0, .97)) : sprite(`papillote_${p.main}_${p.method}_${p.side}_${p.seasoning}`, layersOf(p))

// ---- Named combinations

/** The best plate of the house, with a golden line, so that they stand out from the rest. */
const FINE: Layer[] = [[oval(0, 16, 57, 41), '#c9b384'], [oval(0, 11, 57, 41), '#fffdf6', 1], [oval(0, 11, 53.5, 38), '#dfa52e', 1], [oval(0, 11, 51, 36), '#fffdf6', 1], [oval(0, 13, 43, 29), '#efe7d6', 1]]
const BOWL = (inside: string, light: string): Layer[] => [['M-54 0Q-52 50-16 56H16Q52 50 54 0Z', '#e9dcc0'], ['M-50 14Q-44 24 0 26Q44 24 50 14L48.5 19Q42 29 0 31Q-42 29-48.5 19Z', '#dfa52e', 1], [oval(0, 2, 54, 27), '#fffdf6', 1], [oval(0, 3, 47, 22), inside, 1], [oval(-2, 1, 41, 17.5), light, 1]]
/** Chopped herbs. */
const flecks = (list: Point[], colour = '#3f8f2e'): Layer => [list.map(([x, y], i) => oval(x, y, 2.6, 1.5, i * 50)).join(''), colour, 1]
const toast = (x: number, y: number, turn: number, s = 1, crust = '#a5642a', crumb = '#f8dfa8'): Layer[] => {
  const loaf: Point[] = [[-15, 17], [-15, 0], [-20, -8], [-13, -18], [0, -16], [13, -18], [20, -8], [15, 0], [15, 17], [0, 16]]
  return [[blob(put(loaf, x, y, turn, s), 0, 2.5), '#7d4a1e'], [blob(put(loaf, x, y, turn, s)), crust, 1], [blob(put(loaf, x, y, turn, s * .8)), crumb, 1]]
}
const DUMPLING = (x: number, y: number, turn: number): Layer[] => [[oval(x, y + 2, 13, 15, turn), '#d9c295'], [oval(x, y, 13, 15, turn), '#fff6dc', 1], [oval(x - 4, y - 5, 1.8, 1.3) + oval(x + 4, y - 2, 1.8, 1.3) + oval(x - 2, y + 4, 1.8, 1.3) + oval(x + 5, y + 6, 1.5, 1.1), '#e6d2a4', 1]]
const nigiri = (x: number, y: number): Layer[] => [[blob(put([[-19, 2], [-17, -6], [0, -8], [17, -6], [19, 2], [16, 9], [0, 11], [-16, 9]], x, y + 5, -18)), '#fffdf5'], ...slab(put([[-23, 0], [-17, -9], [0, -11], [17, -9], [23, 0], [16, 4], [0, 3], [-16, 5]], x, y, -18), 2.5, '#ff8a4c', '#e0602c'),
  [strip(x - 11, y + 1, 12, 2.2, 50) + strip(x, y - 3, 13, 2.2, 50) + strip(x + 11, y - 7, 12, 2.2, 50), '#ffd9c0', 1]]
const walnut = (x: number, y: number, turn: number): Layer[] => [[blob(put([[-9, 0], [-8, -6], [-2, -7], [0, -4], [3, -7], [9, -5], [9, 1], [7, 6], [1, 5], [-1, 7], [-7, 6]], x, y, turn)), '#a86c38'],
  [blob(put([[-8, -1], [0, -1.6], [8, -1], [8, 1], [0, 1.6], [-8, 1]], x, y, turn)), '#6b4020', 1], [put([[-4, -4], [4, -4], [-4, 4], [4, 4]], x, y, turn).map(([a, b]) => oval(a, b, 2.4, 1.2, turn + 30)).join(''), '#c98f55', 1]]
const potatoes = (list: [x: number, y: number, turn: number][]) => list.flatMap(([x, y, turn]) => wedge(x, y, turn, .8))

const SPECIAL: Record<SpecialId, Layer[]> = {
  // Beef in the sauce, bread dumplings, and a lemon slice with whipped cream and cranberries
  svickova: [...FINE, [blob([[-44, 12], [-34, -8], [-6, -16], [26, -14], [44, 2], [42, 26], [16, 40], [-22, 38], [-42, 28]]), '#e8a34a', 1], ['M-34 22Q-20 33 4 34L4 31Q-18 30-31 20Z', '#ffd08a', 1],
    ...DUMPLING(-34, -8, -24), ...DUMPLING(-21, -13, -16), ...DUMPLING(-8, -17, -8), ...slice(-15, 17, 14, 17, 20, '#6b3120', '#c98472'), ...slice(1, 19, 14, 17, 20, '#6b3120', '#d18e7b'), ...slice(17, 21, 14, 17, 20, '#6b3120', '#d99886'),
    ['M-24 14Q-10 10 2 16Q16 14 30 24Q28 34 18 32Q8 24-4 28Q-18 22-24 14Z', '#f2b861', 1], ...lemonSlice(27, -7, 13), [oval(27, -10, 8.5, 6), '#fffdf8'], [oval(23, -13, 3.2) + oval(30, -14, 3.2) + oval(27, -9, 3.2), '#c2182f']],
  tartare: [...FINE, ...toast(-28, -12, -22), ...toast(-6, -20, -2), ...toast(18, -17, 16), [strip(-30, -13, 12, 2, 60) + strip(-6, -21, 12, 2, 70) + strip(20, -18, 12, 2, 110), '#b5702c', 1],
    ...slab([[-28, 14], [-22, 0], [0, -5], [22, 0], [28, 14], [20, 26], [0, 30], [-20, 26]], 5, '#c8363f', '#8f1c2a'), [([[-18, 8], [-8, 22], [16, 20], [20, 8], [-20, 18], [4, 25], [-6, 0], [10, 0]] as Point[]).map(([x, y], i) => oval(x, y, 3, 1.6, i * 40)).join(''), '#e87a78', 1],
    [oval(0, 9, 11, 9.5), '#fffaf0'], [oval(0, 8, 8.5, 7.5), '#ffb41e'], [oval(-3, 5, 2.8, 1.8), '#fff0b0', 1], ...clove(-37, 22, 20), ...clove(37, 20, -30), flecks([[-14, 31], [20, 31], [30, 28]])],
  stroganoff: [...FINE, ...move(SIDE.rice, 6, -4, .9), [blob([[-30, 14], [-14, -4], [16, -12], [40, 0], [42, 22], [18, 38], [-14, 38]]), '#dca566'], [blob([[-26, 14], [-12, 0], [16, -8], [36, 2], [38, 20], [16, 33], [-12, 33]]), '#efc388', 1],
    [([[-8, 10, 30], [10, 0, -30], [28, 6, 50], [6, 20, -10], [26, 22, -40], [-10, 26, -25], [12, 32, 8]] as const).map(([x, y, turn]) => blob(put([[-12, -3], [0, -5.5], [12, -3], [12, 3], [0, 5], [-12, 4]], x, y, turn))).join(''), '#7a3a26'],
    [([[-8, 9, 30], [10, -1, -30], [28, 5, 50], [6, 19, -10], [26, 21, -40]] as const).map(([x, y, turn]) => strip(x, y, 13, 2, turn)).join(''), '#b06a4a', 1], ['M-2 14Q10 6 22 13Q32 20 22 28L21 25Q27 20 20 16Q10 10 0 17Z', '#fffaf0', 1], ...move(cut(17, 12, .7, 20, '#8a5230', '#f2dcb8'), 0, 0, 1), ...cut(-6, 18, .62, -30, '#8a5230', '#f2dcb8'), flecks([[-18, 20], [2, 6], [34, 14], [14, 26], [-2, 32]])],
  barbecue: [['M-52-28H46Q56-28 56-18V40Q56 50 46 50H-46Q-56 50-56 40V-18Q-56-28-46-28Z', '#7d4a22'], ['M-46-28H46Q56-28 56-18V35Q56 45 46 45H-46Q-56 45-56 35V-18Q-56-28-46-28Z', '#b57a42', 1], ['M-50-22H50V-20H-50ZM-50 37H50V39H-50Z', '#dfa52e', 1],
    ...toast(-34, -14, -14, .95), ...toast(-14, -18, 6, .95), marks([[-38, -15, 18], [-30, -13, 18], [-18, -19, 18], [-10, -17, 18]], 64, '#8a4f22', 2.6),
    ['M10-22H46Q45-4 34 0H22Q11-4 10-22Z', '#fffaf0'], [oval(28, -22, 18, 7), '#e9dcc0', 1], [oval(28, -22, 15, 5), '#b5301f', 1],
    ...([[0, 13, -6], [2, 33, 3]] as const).flatMap(([x, y, turn]): Layer[] => [[strip(x, y, 104, 3, turn), '#e6c78f'], ...[-32, -11, 11, 32].flatMap((d, i): Layer[] => {
      const [a, b] = put([[d, 0]], x, y, turn)[0]
      return i === 2 ? [[blob(put([[-6, -10], [6, -10], [7, 10], [-6, 10]], a, b, turn)), '#d8402f'], [strip(a - 2, b, 10, 2, turn + 90), '#ff9a80', 1]] : [...slab(put([[-10, -9], [10, -9], [11, 8], [-10, 8]], a, b - 1, turn), 3, '#8a432c', '#4c2216'), marks([[a - 3, b, 13], [a + 4, b, 13]], 112, '#3a1810', 2.6)]
    })])],
  sundayChicken: [...FINE, ...potatoes([[-40, 4, -70], [-34, -10, -40], [38, -10, 40], [42, 6, 70], [-34, 24, 30], [34, 26, -30]]), ...move(MAIN.chicken.baked, -1, 0, 1.08), ...sprig(0, 2, -14, .55), ...move(SEASONING.butter.top.slice(2), -6, -20, .8)],
  caesar: [...BOWL('#4c8f3c', '#5fae48'), ...leaf(-34, -8, -60, 1, '#4c9c3c', '#a5dc6c'), ...leaf(-14, -18, -10, 1.15, '#4c9c3c', '#bdea84'), ...leaf(12, -20, 24, 1.15, '#4c9c3c', '#a5dc6c'), ...leaf(34, -8, 60, 1, '#4c9c3c', '#bdea84'), ...leaf(-18, 4, 30, 1, '#64b548', '#bdea84'), ...leaf(20, 6, -20, 1, '#64b548', '#c9f090'),
    ...[-16, -4, 8, 20].flatMap((x, i) => slice(x, 0 + i % 2, 7.5, 14, 22, '#c9803a', '#fff1d8')), marks([[-17, -2, 9], [-5, -1, 9], [7, -2, 9], [19, -1, 9]], 60, '#8a4f22', 2.2),
    ['M-36 4L-27 1L-24 9L-33 12ZM30 8L39 5L42 13L33 16ZM-6 14L3 12L5 20L-4 22ZM0-26L9-28L11-20L2-18Z', '#e0a04a'], ['M-22 14L-10 13L-14 18ZM12 16L25 13L20 19ZM-28-12L-16-15L-20-9ZM22-14L34-16L29-10Z', '#fff3c4']],
  lemonChicken: [...FINE, ...move(SIDE.rice, 0, 2, 1), [blob([[-22, 16], [-8, 0], [18, -10], [42, 0], [44, 22], [20, 38], [-12, 36]]), '#f2b92a', 1], [blob([[-17, 16], [-6, 5], [18, -5], [37, 3], [38, 19], [18, 32], [-10, 31]]), '#ffd85e', 1],
    ...([[-8, 14, 10], [10, 2, -20], [30, 6, 15], [6, 26, -8], [26, 24, 25]] as const).flatMap(([x, y, turn]): Layer[] => [...slab(put([[-11, -3], [-5, -10], [7, -9], [12, 0], [6, 8], [-7, 7]], x, y, turn), 3, '#e8a23c', '#b06a22'), [blob(put([[-6, -3], [-2, -7], [5, -6], [2, -3]], x, y, turn)), '#ffdf96', 1]]),
    ...lemonSlice(34, -16, 13), ...lemonSlice(16, -23, 12), ...lemonSlice(16, 14, 8), flecks([[-4, 4], [20, -4], [38, 16], [14, 34], [-14, 26]])],
  // The dish the restaurant is called after
  papillote: [...FINE, ['M-56 4L-40-22Q-24-34-4-30L4-34Q28-32 42-20L57 2L44 34Q22 46 0 42Q-26 46-44 34Z', '#d9b878'], ['M-46 5L-34-16Q-18-26 0-24Q24-26 36-14L47 4L36 26Q20 36 0 34Q-22 36-36 26Z', '#f6e3b8', 1], ['M-56 4L-46 5L-36 26L-44 34ZM57 2L47 4L36 26L44 34ZM-40-22L-34-16L-20-23L-24-30Z', '#e8cb92', 1],
    ...([[-32, -6], [-20, -14], [-4, -17], [12, -17], [27, -12]] as Point[]).flatMap(([x, y]): Layer[] => [[oval(x, y, 10, 8), '#d9a53c'], [oval(x, y - 1, 8, 6), '#fbdc72', 1]]), ...move(slab(put(FILLET, 0, 14, -4), 8, '#f58a5c', '#d8603a'), 0, 0, 1),
    ['M-24 3Q-18 12-23 23L-19 23Q-14 12-20 3ZM24 2Q28 11 23 22L27 22Q32 11 28 3Z', '#fdd0b4', 1], ...lemonSlice(-10, 11, 10), ...lemonSlice(6, 10, 10), ...sprig(18, 17, -30, .75)],
  gravlax: [...FINE, ...([[-20, 2, -10], [20, 12, 8]] as const).flatMap(([x, y, turn]): Layer[] => [...slab(put([[-23, -20], [23, -20], [24, 20], [-23, 20]], x, y, turn), 5, '#8a5a34', '#5a3820'), [blob(put([[-18, -16], [18, -16], [19, 16], [-18, 16]], x, y, turn)), '#fff6dc', 1],
    ...fold(...(put([[-4, -8]], x, y, turn)[0]), turn + 8, .95, '#f0703c', '#ff9a62', '#ffe0cc'), ...fold(...(put([[4, 7]], x, y, turn)[0]), turn - 8, .95, '#f57a44', '#ffa870', '#ffe9da'), ...sprig(...(put([[2, 0]], x, y, turn)[0]), turn - 34, .6)]), ...lemonSlice(30, -20, 11), [oval(-34, 30, 4) + oval(-24, 35, 3) + oval(-42, 22, 2.6), '#e0a01c']],
  sushi: [['M-52-14H52L56 26H-56Z', '#b57a42'], ['M-52-14H52L55 20H-55Z', '#dcae72', 1], ['M-53-4H53V-2H-53ZM-54 9H54V11H-54Z', '#c99455', 1], ['M-44 26H-30V38H-44ZM30 26H44V38H30Z', '#8f5c2e'], ...nigiri(-29, -1), ...nigiri(3, -1), ...nigiri(34, -1), ...lemonSlice(-37, 20, 9), [blob([[-10, 17], [-2, 12], [6, 17], [4, 24], [-8, 24]]), '#8fbf4a'], ['M14 24Q18 12 30 14Q42 14 42 24Z', '#f6b0a4'], ['M20 22Q24 16 32 18L31 20Q25 19 23 23Z', '#fde0d8', 1]],
  bruschetta: [...FINE, ...([[-26, -6, -18], [22, -8, 12], [-2, 20, -4]] as const).flatMap(([x, y, turn]): Layer[] => [[blob(put([[-25, 0], [-20, -13], [0, -15], [20, -13], [25, 0], [20, 13], [0, 15], [-20, 13]], x, y, turn), 0, 4), '#7d4a1e'], [blob(put([[-25, 0], [-20, -13], [0, -15], [20, -13], [25, 0], [20, 13], [0, 15], [-20, 13]], x, y, turn)), '#c98a42', 1], [blob(put([[-21, 0], [-17, -10], [0, -12], [17, -10], [21, 0], [17, 10], [0, 12], [-17, 10]], x, y, turn)), '#f8dfa8', 1],
    ...[-9, 9].flatMap((d): Layer[] => { const [a, b] = put([[d, 1]], x, y, turn)[0]; return [[oval(a, b, 9.5, 8.5), '#4f8a36'], [oval(a, b, 7.2, 6.2), '#e6eda6', 1], marks([[a - 2.5, b, 10], [a + 2.5, b, 10]], 115, '#6b4a24', 2)] }),
    ...((): Layer[] => { const [a, b] = put([[0, -7]], x, y, turn)[0]; return [[oval(a, b, 5), '#e0432f'], [oval(a - 1.5, b - 1.5, 1.6), '#ffb09c', 1], [blob(put([[-5, 0], [0, -3], [6, 0], [0, 3]], a + 7, b - 1, 30)), '#4fa53c', 1]] })()]), ...clove(38, 24, -20), ...clove(-40, 22, 30)],
  stuffed: [...FINE, ...([[-2, -4, -10], [4, 22, -6]] as const).flatMap(([x, y, turn]): Layer[] => [...slab(put([[-44, 0], [-34, -11], [0, -12], [34, -10], [45, 0], [34, 10], [0, 11], [-34, 10]], x, y, turn), 6, '#5c9440', '#3f7a2c'), [blob(put([[-37, -1], [-28, -13], [0, -17], [28, -12], [37, -1], [28, 6], [0, 7], [-28, 6]], x, y, turn)), '#fff3d2'],
    [([[-24, -5, 20], [-14, -10, -30], [-4, -5, 50], [6, -11, 0], [16, -6, -50], [25, -3, 20], [-10, 1, 0], [10, 1, 30]] as const).map(([a, b, t]) => oval(...(put([[a, b]], x, y, turn)[0]), 3.2, 1.4, t)).join(''), '#d3bf8e', 1], [([[-18, -3], [0, -11], [12, -3]] as Point[]).map(q => oval(...(put([q], x, y, turn)[0]), 3.4)).join(''), '#e0432f', 1], flecks(put([[-28, -2], [-8, -6], [6, -2], [20, -8], [29, 1], [-2, 3]], x, y, turn))]), ...sprig(34, -20, 40, .8)],
  pancakes: [...FINE, ...([[2, 24], [-3, 15], [3, 6], [-1, -3]] as Point[]).flatMap(([x, y], i): Layer[] => [[oval(x, y + 5, 37, 19), '#9c5a20'], [oval(x, y, 37, 19), '#c98432', 1], [oval(x, y - 1, 32, 15), i === 3 ? '#eab650' : '#dca040', 1]]),
    [([[-20, -6, 20], [-8, -13, 60], [10, -14, 100], [22, -5, 40], [14, 5, 10], [-10, 6, 150]] as const).map(([x, y, turn]) => strip(x, y, 9, 2.4, turn)).join(''), '#5c9440', 1], [oval(-14, 1, 4, 2) + oval(18, -10, 4, 2) + oval(4, 7, 4, 2), '#a8661f', 1], [blob([[-12, -4], [-8, -13], [4, -15], [13, -9], [12, -1], [0, 3]]), '#fffdf8'], ['M-6-7Q0-13 7-9L6-7Q0-10-4-5Z', '#ddd0b8', 1], flecks([[0, -10], [6, -5], [-4, -3]]), ...clove(38, 28, -20), ...clove(-40, 26, 24)],
  scramble: [...FINE, ...toast(-28, -12, -18, 1.05), ...toast(-6, -19, 4, 1.05), [blob([[-28, 18], [-20, 2], [-4, 4], [6, -8], [22, -2], [38, 4], [42, 20], [26, 34], [4, 32], [-14, 36]]), '#e9a81c'], [blob([[-23, 16], [-16, 5], [-3, 8], [8, -4], [20, 2], [33, 6], [36, 18], [22, 28], [4, 26], [-12, 31]]), '#ffd957', 1], ['M-14 14Q-4 8 4 15L2 18Q-4 13-12 18ZM12 6Q22 4 26 12L23 13Q19 8 13 10ZM8 25Q18 18 28 24L26 26Q18 22 11 28Z', '#fff2ae', 1],
    ...cut(-10, 20, .72, -30, '#8a5230', '#f2dcb8'), ...cut(8, 8, .72, 14, '#8a5230', '#f2dcb8'), ...cut(27, 14, .72, 44, '#8a5230', '#f2dcb8'), ...cut(12, 26, .66, 160, '#8a5230', '#f2dcb8'), flecks([[-18, 12], [0, 14], [18, 4], [34, 22], [2, 30], [20, 20]])],
  risotto: [...BOWL('#e2c078', '#f6dfa6'), [([[-34, 2, 20], [-24, -8, -30], [-12, 10, 40], [0, -10, -20], [-20, 14, 70], [12, 12, -10], [24, -6, 30], [34, 4, -60], [4, 2, 0], [-8, -2, 80], [20, 6, 10], [28, 12, 60], [-30, 10, 0], [10, -4, 45]] as const).map(([x, y, turn]) => oval(x, y, 4, 1.7, turn)).join(''), '#fffaf0', 1],
    ...cut(-20, -4, .85, -24, '#8a5230', '#f0d8b0'), ...cut(2, -10, .9, 8, '#8a5230', '#f0d8b0'), ...cut(24, -3, .85, 34, '#8a5230', '#f0d8b0'), ...cut(-4, 8, .72, 160, '#8a5230', '#f0d8b0'), ['M-34-2L-24-4L-28 2ZM12 12L25 9L20 16ZM12-16L24-18L19-12Z', '#fff3c4'], ...move(SEASONING.butter.top.slice(2), 6, 4, .7), flecks([[-14, 6], [14, 2], [32, -4], [-28, 8], [8, -16]])],
  // The Czech soup with an egg and dill
  kulajda: [...BOWL('#e6d9b8', '#fff8e6'), ['M-34 4Q-20 14 4 14L4 12Q-18 11-32 2Z', '#e8dcbc', 1], ['M-30-4L-20-7L-16 0L-26 3ZM-6 10L4 8L7 15L-3 17ZM28 2L37 0L39 7L31 9Z', '#f2cc62'], ...cut(-14, -10, .75, -20, '#8a5230', '#e6c496'), ...cut(28, -9, .75, 28, '#8a5230', '#e6c496'),
    [oval(8, 0, 14, 10.5, -10), '#fffefa'], [oval(9, -1, 7, 5.6), '#ffb41e', 1], [oval(7, -3, 2.2, 1.4), '#fff0b0', 1], ...sprig(-20, 6, 12, .62), flecks([[24, 10], [0, -12], [14, 13], [-36, -2], [38, -4], [-6, 4]])],
  pearCloud: [...FINE, [`${oval(-28, 18, 17, 14)}${oval(-10, 26, 18, 13)}${oval(12, 27, 18, 13)}${oval(30, 18, 17, 14)}${oval(-22, 4, 16, 13)}${oval(24, 4, 16, 13)}${oval(0, 12, 26, 18)}`, '#fffefa'], ['M-40 24Q-28 34-14 28L-12 31Q-28 39-42 27ZM-4 33Q8 40 20 32L22 35Q8 44-6 36ZM26 28Q38 30 43 20L46 22Q40 34 27 31Z', '#ddd0b8', 1],
    ...move(halfPear(0, 0, 90, '#b98a2c', '#f8df94', '#b5742a'), 0, -4, 1.15), ['M-16 2Q-10 12-2 6Q4 0 10 8Q14 14 18 4L20 12Q18 22 13 18Q8 10 2 14Q-2 20-4 28Q-8 32-9 26Q-8 18-13 14Q-17 10-16 2Z', '#e8960c'], ['M-11 8Q-7 11-2 9L-3 11Q-8 13-12 10Z', '#ffd976', 1], ...walnut(-32, 10, 20), ...walnut(32, 9, -30)],
  breadPudding: [...FINE, ['M-38 6L8 18V40L-38 27Z', '#d99a44'], ['M8 18L42 2V22L8 40Z', '#b5702c'], ['M-38 6L-4-10L42 2L8 18Z', '#f0b95a', 1], ['M-38 13L8 25V29L-38 17ZM8 25L42 8V12L8 29Z', '#fbeab8', 1], ['M-38 20L8 32V35L-38 23ZM8 32L42 14V17L8 35Z', '#8a5426', 1],
    ...([[-16, 2, 24], [0, 4, 24], [16, 5, 24]] as const).flatMap(([x, y, turn]): Layer[] => [[blob(put(PEAR, x, y, turn + 66, .62), 0, 1.5), '#b5641c'], [blob(put(PEAR, x, y, turn + 66, .52)), '#fbe39a', 1]]), [([[-26, 4], [-8, -6], [8, -4], [28, 2], [10, 13], [-14, 11], [24, 6]] as Point[]).map(([x, y]) => oval(x, y, 1.5)).join(''), '#fffdf8', 1], [blob([[-46, 22], [-38, 18], [-30, 26], [-34, 36], [-44, 34]]), '#fffdf8']],
  ricePudding: [...FINE, ['M-34 4V24Q-30 40 0 40Q30 40 34 24V4Z', '#e6bf6c'], ['M-34 10Q-28 25 0 25Q28 25 34 10V14Q28 30 0 30Q-28 30-34 14Z', '#fff6dc', 1], [oval(0, 4, 34, 17), '#fff3d2', 1], [([[-24, 6, 20], [-8, 16, -30], [10, 16, 40], [25, 6, -20], [-16, -6, 70], [18, -6, -10], [0, -10, 30], [-26, 22, 10], [-12, 34, 0], [8, 34, 0], [24, 26, -20]] as const).map(([x, y, turn]) => oval(x, y, 3.4, 1.4, turn)).join(''), '#cfae6c', 1],
    ...[-26, -9, 9, 26].flatMap((turn, i): Layer[] => { const x = -15 + i * 10; return [[blob(put(PEAR, x, 0, turn + 90, .68), 0, 1.5), '#b98a2c'], [blob(put(PEAR, x, 0, turn + 90, .56)), '#fbe9a4', 1]] }), ['M-24 9Q-14 16-4 11Q6 7 16 13Q22 16 26 10L28 16Q27 28 23 26Q20 18 14 18Q8 16 6 20Q5 32 1 31Q-3 28-2 17Q-10 18-15 17Q-17 26-20 25Q-24 22-24 9Z', '#e8960c'], ['M-18 13Q-12 16-6 14L-7 16Q-13 17-18 15Z', '#ffd976', 1]],
  pearSalad: [...FINE, ...leaf(-32, 4, -70, 1.2, '#4c9c3c', '#a5dc6c'), ...leaf(-14, -14, -16, 1.2, '#4c9c3c', '#bdea84'), ...leaf(14, -16, 20, 1.2, '#7a3f6a', '#b0658f'), ...leaf(33, 2, 70, 1.2, '#4c9c3c', '#a5dc6c'), ...leaf(-18, 24, 200, 1.1, '#7a3f6a', '#b0658f'), ...leaf(18, 26, 160, 1.2, '#64b548', '#bdea84'),
    ...[-34, -12, 12, 34].flatMap((turn, i): Layer[] => { const x = -21 + i * 14, y = 8 + (i % 3 ? -3 : 2); return [[blob(put(PEAR, x, y, turn + 90, .86), 0, 1.5), '#c9a02c'], [blob(put(PEAR, x, y, turn + 90, .74)), '#fffbe0', 1]] }), ...walnut(-32, 24, 20), ...walnut(2, 30, -30), ...walnut(34, 22, 50), ...walnut(0, -20, 0),
    ['M-28 12Q-16 20-6 12Q4 6 14 14Q24 20 32 10L31 15Q23 25 13 18Q4 11-5 17Q-16 25-29 17Z', '#e8960c']],
}

// ---- The parts themselves, for choosing

const ICON: Partial<Record<PartId, Layer[]>> = {
  beef: [...slab([[-46, -2], [-34, -26], [-8, -20], [20, -30], [46, -14], [44, 12], [18, 22], [-8, 16], [-36, 24]], 9, '#fbe3cf', '#d9a98c'), [blob([[-39, -2], [-30, -20], [-8, -14], [20, -23], [39, -11], [37, 8], [17, 15], [-8, 9], [-32, 17]]), '#d4414a', 1],
    ['M-26-8Q-14-2-4-8L-3-5Q-14 2-27-5ZM6-10Q18-4 30-9L31-6Q18 0 6-7ZM-22 5Q-14 8-8 3L-7 6Q-14 12-23 8Z', '#f5a9a4', 1], [oval(16, 4, 6, 4.5), '#fbf0dc', 1]],
  pan: [['M14-8L46-44Q53-50 57-45Q61-40 55-34L26 6Z', '#33383f'], [oval(-10, 16, 42, 30), '#4a525b'], [oval(-10, 12, 42, 30), '#6a737c', 1], [oval(-10, 13, 36, 24.5), '#ccd2d0', 1], [oval(-10, 15, 33, 21.5), '#dfe3df', 1], ['M-34 12Q-28 0-14-3L-13 0Q-26 3-31 13Z', '#ffffff', 1]],
  baked: [['M-46-42H46Q50-42 50-38V42Q50 46 46 46H-46Q-50 46-50 42V-38Q-50-42-46-42Z', '#6a7480'], ['M-50-24V-38Q-50-42-46-42H46Q50-42 50-38V-24Z', '#4d5661', 1], [oval(-32, -33, 4.5) + oval(-16, -33, 4.5) + oval(16, -33, 4.5) + oval(32, -33, 4.5), '#fbf3e2', 1], ['M-38-8H38V34H-38Z', '#2f343b', 1], ['M-34-4H34V30H-34Z', '#e08a3c', 1], ['M-34 14H34V17H-34Z', '#7a4222', 1], [blob([[-20, 14], [-18, 4], [0, 0], [18, 4], [20, 14]]), '#ffd98a', 1], ['M-36-17H36V-12H-36Z', '#c3cbc9']],
  grilled: [['M-26 18L-38 50H-32L-16 20ZM26 18L38 50H32L16 20Z', '#33383f'], ['M-46-4H46Q44 28 14 30H-14Q-44 28-46-4Z', '#c9503c'], ['M-46-4H46L45 4H-45Z', '#8f3324', 1], [oval(0, -5, 46, 13), '#3a3f46'], [oval(0, -5, 41, 10), '#f08a3c', 1], [[-30, -18, -6, 6, 18, 30].map(x => strip(x, -5, 20 - Math.abs(x) * .25, 3, 90)).join('') + strip(0, -5, 82, 2.6, 0), '#3a3f46', 1], ['M-18-20Q-26-30-18-38Q-12-45-17-52Q-6-45-11-35Q-17-28-13-20ZM8-20Q0-30 8-38Q14-45 9-52Q20-45 15-35Q9-28 13-20Z', '#d9ccb6', 1]],
  cold: [['M-44-20H34Q40-20 40-14V26Q40 32 34 32H-44Q-50 32-50 26V-14Q-50-20-44-20Z', '#a8703c'], ['M-44-20H34Q40-20 40-14V20Q40 26 34 26H-44Q-50 26-50 20V-14Q-50-20-44-20Z', '#dcae72', 1], ['M-46-8H36V-6H-46ZM-46 8H36V10H-46Z', '#c99455', 1], [oval(-41, 3, 4), '#8f5c2e', 1], ['M-16 14L30-32Q40-30 36-20L-2 22Z', '#e4eaea'], ['M-16 14L30-32L32-29L-13 16Z', '#aebcc0', 1], ['M30-32L46-50Q53-54 57-49Q59-45 55-41L36-20Z', '#4a3a34']],
  rice: [['M-38 4C-40-34-14-42 0-40C16-44 40-32 38 4Z', '#fffdf5'], [([[-22, -14, 20], [-8, -28, -30], [8, -20, 35], [22, -10, -25], [-6, -10, 10], [16, -30, 60], [-20, -26, -50]] as const).map(([x, y, turn]) => oval(x, y, 4.6, 2, turn)).join(''), '#d6cbb0', 1], ['M-48 0H48Q46 34 20 40H-20Q-46 34-48 0Z', '#4a8bb5'], ['M-46 9H46L44 16H-44Z', '#fffaf0', 1]],
  bread: [...move(toast(-12, 2, -12, 1.9), 0, 0, 1), ...move(toast(16, 6, 10, 1.9), 0, 0, 1)],
  herbs: [...sprig(-20, 8, -112, 1.5), ...sprig(20, 8, -66, 1.5), ...sprig(0, 0, -90, 1.8), ['M-12 34H14V43H-12Z', '#c9604b']],
  cream: [['M22-14Q48-20 46 6Q44 26 20 26L21 18Q36 18 37 4Q38-8 22-5Z', '#4a8bb5'], ['M-34-28L-46-36Q-30-44-20-38H26Q30-10 32 12Q34 40 18 44H-20Q-36 40-34 12Z', '#5f9cc4'], [oval(-2, -35, 26, 7), '#fffdf6', 1], ['M-30-2Q-14 8 0-2Q14-10 29-2L31 10Q14 2 0 11Q-14 20-32 10Z', '#fffaf0', 1]],
}
/** One dish part in the lists. The ingredients are the same as in the bistro and the burger bar. */
export const partArt = (id: PartId): string => {
  const own = ICON[id]
  if (own) return sprite(`papillote_part_${id}`, own)
  if (id === 'mushroom' || id === 'potato' || id === 'butter' || id === 'garlic') return itemArt(id)
  return id === 'salad' ? itemArt('lettuce') : bistroItemArt(id as 'salmon' | 'chicken' | 'zucchini' | 'pear' | 'lemon' | 'honey')
}
