/** The whole way of a simulated person through Papillote: real shifts, purse, stars and rules of building, from the empty room on. */
import { available, extend, isSound, nextRoom, place, PRICE, sell, UPGRADE_PRICE, upgrade } from '../src/papillote/build'
import { buyParts, buyPlace, missingParts, partsPrice, placePrice, savedDish, saveDish } from '../src/papillote/menu'
import type { Settled } from '../src/papillote/reputation'
import { bookShift, canCook, newPapillote, STAFF_IDS, train, trainingPrice, TRAINED, type PapilloteSave } from '../src/papillote/save'
import { suits } from '../src/papillote/tastes'
import { SEATS, type DecorKind, type ItemKind, type Parts, type ShiftResult, type Skills, type StaffId, type StationKind, type TableKind } from '../src/papillote/types'
import { playSave, type PlayerId } from './papillotePlayer'
import { seeded } from './seeded'

type At = [number, number]
/** Where the person puts things in each of the three rooms. The first of a kind goes to the first place. */
interface Layout { edge: number; things: Partial<Record<Exclude<ItemKind, TableKind>, At[]>>; /** With the biggest table that fits there. */ tables: [...At, TableKind][] }
const LAYOUTS: Layout[] = [
  { edge: 3, tables: [[4, 1, 'table2'], [4, 5, 'table2'], [4, 3, 'table2'], [7, 1, 'table2'], [7, 5, 'table2']],
    things: { stove: [[0, 1], [0, 6]], board: [[0, 4]], pass: [[3, 3], [3, 5]], flowers: [[7, 3]], picture: [[6, -1]] } },
  { edge: 4, tables: [[6, 1, 'table4'], [9, 6, 'table4'], [10, 1, 'table2'], [6, 5, 'table2'], [6, 7, 'table2']],
    things: { stove: [[0, 1], [2, 1]], board: [[0, 5]], oven: [[2, 7]], pass: [[4, 2], [4, 5]], flowers: [[5, 0]], picture: [[7, -1], [11, -1]], carpet: [[6, 5]] } },
  { edge: 5, tables: [[7, 0, 'table6'], [7, 4, 'table6'], [12, 0, 'table6'], [12, 4, 'table6'], [7, 8, 'table2'], [12, 8, 'table2']],
    things: { stove: [[1, 0], [3, 0]], board: [[2, 8], [3, 5]], oven: [[0, 3]], grill: [[0, 5]], pass: [[5, 4], [5, 2], [5, 6]], flowers: [[11, 3]], lamp: [[10, 7]], picture: [[8, -1], [13, -1]], carpet: [[7, 4], [12, 4]] } },
]
const STATIONS: StationKind[] = ['stove', 'board', 'oven', 'grill'], DECOR: DecorKind[] = ['flowers', 'picture', 'carpet', 'lamp'], TABLES: TableKind[] = ['table2', 'table4', 'table6']
const isTable = (k: ItemKind): k is TableKind => k in SEATS
const layoutOf = (s: PapilloteSave) => LAYOUTS[s.room.cols === 10 ? 0 : s.room.cols === 13 ? 1 : 2]
const count = (s: PapilloteSave, kind: ItemKind) => [...s.room.items.map(i => i.kind), ...s.boxes].filter(k => k === kind).length
const tables = (s: PapilloteSave) => s.room.items.filter(i => isTable(i.kind)).sort((a, b) => SEATS[b.kind as TableKind] - SEATS[a.kind as TableKind])

/** Puts everything where it belongs in this room. Moving is free in the game, so only the result has to follow the rules. */
function arrange(s: PapilloteSave) {
  const { edge, things, tables: places } = layoutOf(s), seen: Partial<Record<ItemKind, number>> = {}
  s.room.edge = edge
  tables(s).forEach((t, i) => { [t.x, t.y] = places[i] as unknown as At })
  for (const i of s.room.items) if (!isTable(i.kind)) {
    const n = seen[i.kind] = (seen[i.kind] ?? 0) + 1, at = things[i.kind]?.[n - 1]
    if (!at) throw new Error(`no place for ${i.kind} ${n}`)
    ;[i.x, i.y] = at
  }
  if (!isSound(s.room)) throw new Error('the room breaks the rules')
}
/** Buys a thing or takes it out of its box. It goes wherever it fits, `arrange` comes after. */
function add(s: PapilloteSave, kind: ItemKind): boolean {
  const { things, tables: places } = layoutOf(s), at = isTable(kind) ? places[tables(s).length] : things[kind]?.[s.room.items.filter(i => i.kind === kind).length]
  return !!at && !place(s, kind, { x: at[0], y: at[1] })
}

// ---- What there is to buy

/** Dishes in the order the person comes to them. A beginner starts with two that go together only a little. */
const PLAIN: Parts[] = [{ main: 'chicken', method: 'pan', side: 'salad', seasoning: 'butter' }, { main: 'zucchini', method: 'cold', side: 'potato', seasoning: 'lemon' }]
const GOOD: Parts[] = [
  { main: 'chicken', method: 'pan', side: 'potato', seasoning: 'butter' }, { main: 'zucchini', method: 'cold', side: 'salad', seasoning: 'lemon' },
  { main: 'pear', method: 'cold', side: 'salad', seasoning: 'honey' }, { main: 'mushroom', method: 'pan', side: 'cream', seasoning: 'herbs' },
  { main: 'salmon', method: 'baked', side: 'potato', seasoning: 'lemon' }, { main: 'beef', method: 'grilled', side: 'bread', seasoning: 'garlic' },
]
export interface Goal { name: string; price: number; buy: () => boolean }
/** Everything the person could buy now if the coins were there. */
export function goals(s: PapilloteSave): Goal[] {
  const { things, tables: places } = layoutOf(s), list: Goal[] = [], goal = (name: string, price: number | null, buy: () => boolean) => { if (price !== null) list.push({ name, price, buy }) }
  for (const kind of [...STATIONS, 'pass', ...DECOR] as Exclude<ItemKind, TableKind>[]) if (available(s, kind) && count(s, kind) < (things[kind]?.length ?? 0)) goal(kind, PRICE[kind], () => add(s, kind))
  const own = tables(s)
  if (own.length < places.length) goal('table2', PRICE.table2, () => add(s, 'table2'))
  // A bigger table instead of a smaller one.
  places.forEach(([, , most], i) => {
    const old = own[i], next = old && TABLES.slice(TABLES.indexOf(old.kind as TableKind) + 1, TABLES.indexOf(most) + 1).filter(k => available(s, k)).at(-1)
    if (next) goal(next, PRICE[next], () => s.coins >= PRICE[next] && !sell(s, old.id) && (old.kind = next, s.coins -= PRICE[next], s.room.items.push(old), true))
  })
  for (const d of GOOD) if (!savedDish(s, d) && canCook(s, d) && missingParts(s, d).length) goal(`dish ${d.main}`, partsPrice(missingParts(s, d)), () => buyParts(s, d) && !!saveDish(s, d))
  if (s.dishes.length >= s.menuSize) goal('menu', placePrice(s), () => buyPlace(s))
  const next = nextRoom(s)
  if (next && available(s, next.lock)) goal('room', next.price, () => !extend(s))
  for (const id of STAFF_IDS) for (const k of TRAINED[id]) goal(`${id} ${k}`, trainingPrice(s, id, k), () => train(s, id as StaffId, k as keyof Skills))
  if (available(s, 'fast')) for (const i of s.room.items) if (i.level === 1 && (i.kind === 'pass' || STATIONS.includes(i.kind as StationKind))) goal(`fast ${i.kind}`, UPGRADE_PRICE[i.kind as 'pass'], () => !upgrade(s, i.id))
  return list
}
/** What a practised person looks for first; the rest goes by the price. */
const FIRST = ['stove', 'table2', 'dish pear', 'room', 'oven', 'grill', 'dish salmon', 'dish beef', 'dish mushroom', 'menu', 'table4', 'table6']
/** The order in which a person wants things. */
const wants = (who: PlayerId, s: PapilloteSave) => {
  const rank = (g: Goal) => { const i = FIRST.indexOf(g.name); return who === 'skilled' && i >= 0 ? i : FIRST.length }
  return goals(s).sort((a, b) => rank(a) - rank(b) || a.price - b.price)
}

/** Picks the menu for those who are coming: a dish for each kind of guest first, then whatever is left. */
function compose(s: PapilloteSave, who: PlayerId) {
  const can = s.dishes.filter(d => canCook(s, d)), chosen: typeof can = []
  if (who === 'skilled') for (const kind of s.coming) { const d = can.find(d => !chosen.includes(d) && suits(kind, d)); if (d) chosen.push(d) }
  s.menu = [...chosen, ...can.filter(d => !chosen.includes(d)).reverse()].slice(0, s.menuSize).map(d => d.id)
}

// ---- The way

export interface Day { result: ShiftResult; settled: Settled; profit: number; coins: number; bought: string[]; stars: number; left: number }
/** Plays from the opened house on. After each shift the person buys what they want most, as long as the coins reach it. */
export function growPapillote(who: PlayerId, { shifts = 60, seed = 0, until = () => false as boolean }: { shifts?: number; seed?: number; until?: (s: PapilloteSave) => boolean } = {}) {
  const s = newPapillote(), days: Day[] = [], rng = seeded(seed + 1)
  s.room.edge = layoutOf(s).edge
  for (const kind of [...s.boxes]) if (!add(s, kind)) throw new Error(`cannot place ${kind}`)
  arrange(s)
  for (const d of who === 'skilled' ? GOOD.slice(0, 2) : PLAIN) saveDish(s, d)
  while (days.length < shifts && !until(s)) {
    compose(s, who)
    const { result, report: { profit } } = playSave(s, who, { seed: seed * 1000 + days.length + 1 }), settled = bookShift(s, result, rng), bought: string[] = []
    for (let [next] = wants(who, s); next && next.price <= s.coins; [next] = wants(who, s)) {
      if (!next.buy()) throw new Error(`cannot buy ${next.name}`)
      arrange(s)
      bought.push(next.name)
    }
    days.push({ result, settled, profit, coins: s.coins, bought, stars: s.reputation.stars, left: goals(s).length })
  }
  return { s, days }
}
/** The shift that brought each star, from the second one on. */
export const starsAt = (days: Day[]) => [2, 3, 4].map(n => days.findIndex(d => d.stars >= n) + 1)
