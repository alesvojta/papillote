/** Different rooms a sensible person could build in Papillote with about the same coins, at three stages of the game, for comparing them. */
import { isSound, PRICE, UPGRADE_PRICE } from '../src/papillote/build'
import { settledBy, grownPapillote, newPapillote, PRACTICE, PRACTICE_KINDS, ROOM_SIZES, STAFF_IDS, TRAINED, type PapilloteSave } from '../src/papillote/save'
import { GUEST_KINDS, type Coming } from '../src/papillote/tastes'
import type { ItemKind, Parts } from '../src/papillote/types'
import { averageOf, playSave, type Average, type PlayerId } from './papillotePlayer'

export type Stage = 'early' | 'middle' | 'full'
type Things = [ItemKind, number, number, (1 | 2)?][]
export interface Layout { edge: number; things: Things; /** Used instead of the usual dishes, when the stations are different. */ dishes?: Parts[] }

const dish = (main: Parts['main'], method: Parts['method'], side: Parts['side'], seasoning: Parts['seasoning']): Parts => ({ main, method, side, seasoning })
const CHICKEN = dish('chicken', 'pan', 'potato', 'butter'), ZUCCHINI = dish('zucchini', 'cold', 'salad', 'lemon')
// Mostly the same main ingredients for the stove and the board alone, and for all stations. With another menu the menus would be compared, not the rooms.
const PLAIN = [dish('mushroom', 'pan', 'cream', 'herbs'), dish('salmon', 'cold', 'rice', 'lemon'), dish('pear', 'cold', 'salad', 'honey'), dish('beef', 'pan', 'cream', 'butter'), dish('zucchini', 'pan', 'potato', 'garlic'), dish('chicken', 'pan', 'rice', 'lemon')]
const ALL = [PLAIN[0], PLAIN[1], dish('pear', 'baked', 'rice', 'honey'), dish('beef', 'grilled', 'bread', 'garlic'), dish('zucchini', 'grilled', 'bread', 'garlic'), PLAIN[5]]
const DISHES: Record<Stage, Parts[]> = { early: [CHICKEN, ZUCCHINI], middle: [CHICKEN, ...ALL.slice(0, 3)], full: ALL }

// ---- The big room, put together from a kitchen, tables and decoration

const NEAR: Things = [['stove', 3, 1, 2], ['stove', 3, 7, 2], ['board', 3, 2, 2], ['board', 3, 6, 2], ['oven', 3, 3, 2], ['grill', 3, 5, 2], ['pass', 5, 2, 2], ['pass', 5, 4, 2], ['pass', 5, 6, 2]]
const SPREAD: Things = [['stove', 0, 0, 2], ['stove', 0, 8, 2], ['board', 2, 0, 2], ['board', 2, 8, 2], ['oven', 0, 3, 2], ['grill', 0, 5, 2], ['pass', 5, 2, 2], ['pass', 5, 4, 2], ['pass', 5, 6, 2]]
const COLD: Things = [['stove', 3, 1, 2], ['stove', 3, 7, 2], ['stove', 3, 3, 2], ['board', 3, 2, 2], ['board', 3, 6, 2], ['board', 3, 5, 2], ['pass', 5, 2, 2], ['pass', 5, 4, 2], ['pass', 5, 6, 2]]
const BIG: Things = [['table6', 7, 0], ['table6', 7, 4], ['table6', 12, 0], ['table6', 12, 5], ['table2', 7, 8]]
const SMALL: Things = [7, 12].flatMap((x): Things => [0, 2, 4, 6, 8].map(y => ['table2', x, y] as Things[number]))
const FOURS: Things = [7, 12].flatMap((x): Things => [0, 3, 6].map(y => ['table4', x, y] as Things[number]))
const MIXED: Things = [['table6', 7, 0], ['table6', 12, 5], ['table4', 7, 4], ['table4', 12, 0], ['table2', 7, 7], ['table2', 12, 3]]
const DECOR: Things = [['picture', 8, -1], ['picture', 13, -1], ['flowers', 10, 8], ['flowers', 15, 7], ['lamp', 10, 0], ['lamp', 15, 1], ['carpet', 7, 4], ['carpet', 12, 5]]

export const LAYOUTS: Record<Stage, Record<string, Layout>> = {
  // About 420 coins on top of what comes with the house.
  early: {
    'kitchen by the pass': { edge: 3, things: [['stove', 2, 2], ['stove', 2, 4], ['board', 2, 0], ['pass', 3, 3], ['table2', 4, 1], ['table2', 4, 3], ['table2', 4, 5], ['table2', 7, 1]] },
    'kitchen by the wall': { edge: 3, things: [['stove', 0, 0], ['stove', 0, 6], ['board', 0, 3], ['pass', 3, 3], ['table2', 7, 0], ['table2', 7, 5], ['table2', 5, 2], ['table2', 4, 6]] },
    'more tables': { edge: 3, things: [['stove', 2, 2], ['board', 2, 4], ['pass', 3, 3], ['table2', 4, 1], ['table2', 4, 3], ['table2', 4, 5], ['table2', 7, 1], ['table2', 7, 5]] },
    'more kitchen': { edge: 3, things: [['stove', 2, 2], ['stove', 2, 4], ['board', 2, 0], ['board', 2, 6], ['pass', 3, 3], ['table2', 4, 1], ['table2', 4, 3], ['table2', 4, 5]] },
    decorated: { edge: 3, things: [['stove', 2, 2], ['stove', 2, 4], ['board', 2, 0], ['pass', 3, 3], ['table2', 5, 1], ['table2', 5, 3], ['table2', 5, 5], ['picture', 6, -1], ['flowers', 8, 2]] },
  },
  // Things for about 2,300 to 2,700 coins.
  middle: {
    'tables for four': { edge: 4, things: [['stove', 3, 1], ['stove', 3, 6], ['board', 3, 4], ['oven', 2, 0], ['pass', 4, 2], ['pass', 4, 5], ['table4', 6, 0], ['table4', 9, 6], ['table4', 6, 3], ['table2', 10, 1], ['table2', 6, 6]] },
    'tables for two': { edge: 4, things: [['stove', 3, 1], ['stove', 3, 6], ['board', 3, 4], ['oven', 2, 0], ['pass', 4, 2], ['pass', 4, 5], ...[0, 2, 4, 6].map(y => ['table2', 5, y] as Things[number]), ...[0, 2, 6].map(y => ['table2', 9, y] as Things[number])] },
    'kitchen by the wall': { edge: 4, things: [['stove', 0, 0], ['stove', 0, 7], ['board', 0, 5], ['oven', 0, 2], ['pass', 4, 2], ['pass', 4, 5], ['table4', 6, 0], ['table4', 9, 6], ['table4', 6, 3], ['table2', 10, 1], ['table2', 6, 6]] },
    'no oven': { edge: 4, dishes: [CHICKEN, ...PLAIN.slice(0, 3)], things: [['stove', 3, 1], ['stove', 3, 6], ['board', 3, 4], ['board', 2, 0], ['pass', 4, 2], ['pass', 4, 5], ['table4', 6, 0], ['table4', 9, 6], ['table4', 6, 3], ['table2', 10, 1], ['table2', 6, 6]] },
    decorated: { edge: 4, things: [['stove', 3, 1], ['stove', 3, 6], ['board', 3, 4], ['oven', 2, 0], ['pass', 4, 2], ['pass', 4, 5], ['table4', 6, 0], ['table4', 9, 6], ['table4', 6, 3], ['picture', 7, -1], ['picture', 11, -1], ['flowers', 9, 2], ['flowers', 8, 6], ['carpet', 6, 2]] },
  },
  full: {
    'big tables': { edge: 5, things: [...NEAR, ...BIG, ...DECOR] },
    'tables for two': { edge: 5, things: [...NEAR, ...SMALL, ...DECOR] },
    'tables for four': { edge: 5, things: [...NEAR, ...FOURS, ...DECOR] },
    'mixed tables': { edge: 5, things: [...NEAR, ...MIXED, ...DECOR] },
    'kitchen by the wall': { edge: 5, things: [...SPREAD, ...MIXED, ...DECOR] },
    'only stoves and boards': { edge: 5, things: [...COLD, ...MIXED, ...DECOR], dishes: PLAIN },
    'no decoration': { edge: 5, things: [...NEAR, ...MIXED] },
  },
}

/** What everything in the room costs, besides the room itself. */
export const worth = ({ things }: Layout) => things.reduce((n, [kind, , , level]) => n + PRICE[kind] + (level === 2 ? UPGRADE_PRICE[kind as 'pass'] : 0), 0)

/** A saved game at that stage with this room. */
export function layoutSave(stage: Stage, { edge, things, dishes = DISHES[stage] }: Layout): PapilloteSave {
  const s = stage === 'full' ? grownPapillote() : newPapillote()
  s.room = { ...ROOM_SIZES[stage === 'early' ? 0 : stage === 'middle' ? 1 : 2], edge, items: things.map(([kind, x, y, level = 1], i) => ({ id: i + 1, kind, x, y, level })) }
  s.boxes = []
  s.dishes = dishes.map((d, i) => ({ id: i + 1, ...d }))
  s.menu = s.dishes.map(d => d.id)
  s.menuSize = Math.max(3, s.menu.length)
  s.reputation = { early: { stars: 1, points: 70 }, middle: { stars: 2, points: 150 }, full: { stars: 4, points: 300 } }[stage]
  if (stage === 'middle') {
    for (const id of STAFF_IDS.slice(0, 2)) for (const k of TRAINED[id]) s.training[id][k] = 1
    for (const k of PRACTICE_KINDS) s.practice[k] = PRACTICE.goals[k][0]
  }
  if (!isSound(s.room)) throw new Error('the room breaks the rules')
  return s
}

/** Plays shifts with every mix of guests that can come. `points` is what one shift does to the reputation. */
export function tryLayout(stage: Stage, layout: Layout, who: PlayerId, rounds = 1): Average & { points: number } {
  const save = layoutSave(stage, layout), comings = GUEST_KINDS.flatMap(a => GUEST_KINDS.filter(b => b !== a).map((b): Coming => [a, b]))
  const shifts = Array.from({ length: comings.length * rounds }, (_, i) => {
    save.coming = comings[i % comings.length]
    const { report, result } = playSave(save, who, { seed: i + 1 })
    return { report, points: settledBy(save, result).change }
  })
  return { ...averageOf(shifts.map(s => s.report)), points: shifts.reduce((n, s) => n + s.points, 0) / shifts.length }
}
