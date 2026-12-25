/** Building Papillote: where things may stand and what buying, moving, selling and extending does to the saved game. No drawing. */
import { cutOff, isSolid, isTable, squaresOf, type Square } from './room'
import type { PapilloteSave } from './save'
import { doorOf, FOOTPRINT, type ItemKind, type Placed, type Room, type StationKind } from './types'

// ---- What there is. An ordinary shift earns 600 to 1,300 in the small room, 1,300 to 1,800 in the middle one and up to 3,500 in the big one.

/** From the empty room through two extensions. */
export const ROOM_SIZES = [{ cols: 10, rows: 7 }, { cols: 13, rows: 8 }, { cols: 16, rows: 9 }] as const
/** What the first and the second extension cost. */
export const ROOM_PRICE = [2500, 10000]
export const PRICE: Record<ItemKind, number> = {
  stove: 240, oven: 700, grill: 1000, board: 180, pass: 150, table2: 180, table4: 500, table6: 1300, flowers: 80, lamp: 250, picture: 120, carpet: 400,
}
/** The faster version, on top of the price. */
export const UPGRADE_PRICE: Record<StationKind | 'pass', number> = { stove: 2000, oven: 2200, grill: 2200, board: 1600, pass: 1200 }
/** The share of the price paid back. What was bought since the last shift sells for all of it. */
export const RESALE = 0.75

/** The kitchen edge needs a column of kitchen on its left, and room for a table and the door on its right. */
export const edgeRange = (cols: number) => ({ min: 1, max: cols - 4 })
const isOf = <T extends string>(list: readonly T[], x: string): x is T => list.includes(x as T)
export const isStation = (k: ItemKind): k is StationKind => isOf(['stove', 'oven', 'grill', 'board'], k)
/** Whether there is a faster version of it. */
export const hasFast = (k: ItemKind): k is StationKind | 'pass' => isStation(k) || k === 'pass'

/** The lowest free id, for a new item or dish. Whoever removes one also takes its id out of `fresh` or `menu`. */
export function nextId(list: readonly { id: number }[]): number {
  let id = 1
  while (list.some(x => x.id === id)) id++
  return id
}

// ---- What the reputation unlocks

/** Things on the shelf, faster versions, and the first and the second extension. */
export type Lockable = ItemKind | 'fast' | 'room1' | 'room2'
/** Stars of reputation needed, in the order worth showing; whatever is not here is there from the start. The first dishes need only a stove and a board. */
export const LOCKS: Partial<Record<Lockable, number>> = {
  room1: 2, table4: 2, oven: 2, carpet: 2,
  room2: 3, table6: 3, grill: 3, lamp: 3,
  fast: 4,
}
export const starsFor = (what: Lockable) => LOCKS[what] ?? 0
export const available = (s: Pick<PapilloteSave, 'reputation'>, what: Lockable) => s.reputation.stars >= starsFor(what)

// ---- Where things may stand

type Spot = Pick<Placed, 'kind' | 'x' | 'y'>
/** Why something cannot be done. `thing` is what is in the way, or what would suffer. */
export type Refusal =
  | { why: 'outside' | 'kitchen' | 'edge' | 'dining' | 'wall' | 'door' | 'unreachable' | 'narrow' }
  | { why: 'taken' | 'row' | 'blocks' | 'way'; thing: Placed }
  | { why: 'edgeLimit' | 'biggest' | 'fastest' | 'gone' }
  | { why: 'coins'; short: number } | { why: 'locked'; stars: number } | { why: 'last'; need: Need }

/** The part of the room a thing belongs to. Decoration is for the guests, so it stays with them. */
export const zoneOf = (k: ItemKind) => (isStation(k) ? 'kitchen' : k === 'pass' ? 'edge' : k === 'picture' ? 'wall' : 'dining')
/** Things only get in each other's way on the same layer: on the wall, under other things, or on the floor. */
const layerOf = (k: ItemKind) => (k === 'picture' || k === 'carpet' ? k : 'floor')
const covers = (o: Spot, s: Square) => s.x >= o.x && s.x < o.x + FOOTPRINT[o.kind].w && s.y >= o.y && s.y < o.y + FOOTPRINT[o.kind].h
/** The table reaches into the row above the other one. */
const over = (table: Spot, below: Spot) => squaresOf(below).some(s => s.y === below.y && covers(table, { x: s.x, y: s.y - 1 }))
const without = ({ items }: Room, id?: number) => items.filter(i => i.id !== id)

/** Why this kind of thing cannot take this one square. */
function squareRefusal(room: Room, others: readonly Placed[], kind: ItemKind, s: Square): Refusal | null {
  const zone = zoneOf(kind), door = doorOf(room)
  if (s.x < 0 || s.x >= room.cols || s.y < -1 || s.y >= room.rows) return { why: 'outside' }
  if ((s.y === -1) !== (zone === 'wall') || (zone === 'wall' && s.x <= room.edge)) return { why: zone === 'wall' ? 'wall' : 'outside' }
  if (zone === 'kitchen' ? s.x >= room.edge : zone === 'edge' ? s.x !== room.edge : zone === 'dining' && s.x <= room.edge) return { why: zone }
  if (isSolid(kind) && s.x === door.x && s.y === door.y) return { why: 'door' }
  const thing = others.find(o => layerOf(o.kind) === layerOf(kind) && covers(o, s))
  return thing ? { why: 'taken', thing } : null
}
/**
 * The one set of rules for building and for reading a save: whether a thing can stand here among the others. `id` is the
 * thing itself when it is only being moved.
 *
 * The row right above a table is where its order bubble shows, so no other table may stand there. Flowers, lamps, carpets
 * and pictures may: nobody taps those during a shift, so nothing is lost behind the bubble. Stations and passes never can,
 * as they stand in other columns. A table right under the wall is fine.
 */
export function refusal(room: Room, thing: Spot, id?: number): Refusal | null {
  const others = without(room, id)
  for (const s of squaresOf(thing)) {
    const why = squareRefusal(room, others, thing.kind, s)
    if (why) return why
  }
  if (isTable(thing.kind)) {
    const close = others.find(o => isTable(o.kind) && (over(o, thing) || over(thing, o)))
    if (close) return { why: 'row', thing: close }
  }
  if (!isSolid(thing.kind)) return null
  const own: Placed = { id: -1, level: 1, ...thing }, cut = cutOff({ ...room, items: [...others, own] })
  return !cut.length ? null : cut.includes(own) ? { why: 'unreachable' } : { why: 'blocks', thing: cut[0] }
}
/** Whether everything in the room stands where it may. */
export const isSound = (room: Room) => room.items.every(i => !refusal(room, i, i.id))

/** Everywhere the thing can stand, as its top left squares. */
export function spotsFor(room: Room, kind: ItemKind, id?: number): Square[] {
  const { w, h } = FOOTPRINT[kind], spots: Square[] = []
  for (let y = kind === 'picture' ? -1 : 0; y <= (kind === 'picture' ? -1 : room.rows - h); y++) for (let x = 0; x <= room.cols - w; x++) if (!refusal(room, { kind, x, y }, id)) spots.push({ x, y })
  return spots
}
const far = (a: Square, b: Square) => Math.hypot(a.x - b.x, a.y - b.y)
/** Which of the spots a tap on a square means: the nearest one that covers it. `grab` is the square of the thing the player holds it by. */
export const aim = (spots: readonly Square[], kind: ItemKind, at: Square, grab: Square): Square | null =>
  spots.filter(s => covers({ kind, ...s }, at)).sort((a, b) => far(a, { x: at.x - grab.x, y: at.y - grab.y }) - far(b, { x: at.x - grab.x, y: at.y - grab.y }))[0] ?? null
/** Why nothing of this kind can cover the square: what is wrong with the square itself, or else with the nearest try. */
export function whyNot(room: Room, kind: ItemKind, at: Square, grab: Square, id?: number): Refusal {
  const own = squareRefusal(room, without(room, id), kind, at)
  if (own) return own
  const { w, h } = FOOTPRINT[kind], tries = Array.from({ length: w * h }, (_, i) => ({ x: at.x - i % w, y: at.y - Math.floor(i / w) }))
    .sort((a, b) => far(a, { x: at.x - grab.x, y: at.y - grab.y }) - far(b, { x: at.x - grab.x, y: at.y - grab.y }))
    .flatMap(s => refusal(room, { kind, ...s }, id) ?? [])
  return tries.find(r => r.why === 'row' || r.why === 'unreachable' || r.why === 'blocks') ?? tries.find(r => r.why === 'taken') ?? { why: 'narrow' }
}

// ---- What a shift cannot do without

export type Need = 'station' | 'pass' | 'table'
export const needOf = (k: ItemKind): Need | null => (isStation(k) ? 'station' : k === 'pass' ? 'pass' : isTable(k) ? 'table' : null)

// ---- Changes. Each returns why it was refused, or null once it is done; a refused one changes nothing.

const pay = (s: PapilloteSave, price: number): Refusal | null => (s.coins < price ? { why: 'coins', short: price - s.coins } : ((s.coins -= price), null))
const find = (s: PapilloteSave, id: number) => s.room.items.find(i => i.id === id)

/** What the next one costs; those that came with the house go first. */
export const priceOf = (s: PapilloteSave, kind: ItemKind) => (s.boxes.includes(kind) ? 0 : PRICE[kind])
/** Puts in a thing from a box, or buys it. */
export function place(s: PapilloteSave, kind: ItemKind, { x, y }: Square): Refusal | null {
  const box = s.boxes.indexOf(kind)
  if (box < 0 && !available(s, kind)) return { why: 'locked', stars: starsFor(kind) }
  const why = refusal(s.room, { kind, x, y }) ?? (box < 0 ? pay(s, PRICE[kind]) : null)
  if (why) return why
  const id = nextId(s.room.items)
  if (box < 0) s.fresh.push(id)
  else s.boxes.splice(box, 1)
  s.room.items.push({ id, kind, x, y, level: 1 })
  return null
}
export function move(s: PapilloteSave, id: number, { x, y }: Square): Refusal | null {
  const item = find(s, id)
  if (!item) return { why: 'gone' }
  const why = refusal(s.room, { kind: item.kind, x, y }, id)
  if (!why) Object.assign(item, { x, y })
  return why
}
/** What selling it pays. */
export function resale(s: PapilloteSave, { id, kind, level }: Placed): number {
  const value = PRICE[kind] + (level === 2 && hasFast(kind) ? UPGRADE_PRICE[kind] : 0)
  return s.fresh.includes(id) ? value : Math.floor(value * RESALE)
}
/** The last station, pass and table stay. Without them, and with the coins spent on something else, no shift could ever start again. */
export function sell(s: PapilloteSave, id: number): Refusal | null {
  const item = find(s, id)
  if (!item) return { why: 'gone' }
  const need = needOf(item.kind)
  if (need && ![...without(s.room, id).map(i => i.kind), ...s.boxes].some(k => needOf(k) === need)) return { why: 'last', need }
  s.coins += resale(s, item)
  s.room.items = without(s.room, id)
  s.fresh = s.fresh.filter(i => i !== id)
  return null
}
export function upgrade(s: PapilloteSave, id: number): Refusal | null {
  const item = find(s, id)
  if (!item) return { why: 'gone' }
  if (!hasFast(item.kind) || item.level === 2) return { why: 'fastest' }
  if (!available(s, 'fast')) return { why: 'locked', stars: starsFor('fast') }
  const why = pay(s, UPGRADE_PRICE[item.kind])
  if (!why) item.level = 2
  return why
}
/** Moves the kitchen edge by one column, and the passes with it. Nothing else may be in the way. */
export function moveEdge(s: PapilloteSave, by: 1 | -1): Refusal | null {
  const { room } = s, edge = room.edge + by, { min, max } = edgeRange(room.cols)
  if (edge < min || edge > max) return { why: 'edgeLimit' }
  const thing = room.items.find(i => i.kind !== 'pass' && edge >= i.x && edge < i.x + FOOTPRINT[i.kind].w)
  if (thing) return { why: 'way', thing }
  const next: Room = { ...room, edge, items: room.items.map(i => (i.kind === 'pass' ? { ...i, x: edge } : i)) }, [cut] = cutOff(next)
  if (cut) return { why: 'blocks', thing: cut }
  s.room = next
  return null
}
/** The next bigger room, null when there is none. */
export function nextRoom({ room }: Pick<PapilloteSave, 'room'>) {
  const i = ROOM_SIZES.findIndex(r => r.cols === room.cols)
  return i < ROOM_SIZES.length - 1 ? { ...ROOM_SIZES[i + 1], price: ROOM_PRICE[i], lock: (['room1', 'room2'] as const)[i] } : null
}
/**
 * Adds columns on the right and a row at the bottom. Everything stays on its square. The door moves along with the right
 * wall, always into one of the new columns, where nothing can stand yet, and the old doorway leads to it over free floor.
 */
export function extend(s: PapilloteSave): Refusal | null {
  const next = nextRoom(s)
  if (!next) return { why: 'biggest' }
  if (!available(s, next.lock)) return { why: 'locked', stars: starsFor(next.lock) }
  const why = pay(s, next.price)
  if (!why) s.room = { ...s.room, cols: next.cols, rows: next.rows }
  return why
}

// ---- Taking a change back

/** What the room was like before a change, and what the change cost. */
export interface Step { before: Pick<PapilloteSave, 'room' | 'boxes' | 'fresh'>; cost: number }
/** Makes a change and remembers how to take it back. */
export function attempt(s: PapilloteSave, steps: Step[], change: () => Refusal | null): Refusal | null {
  const before = structuredClone({ room: s.room, boxes: s.boxes, fresh: s.fresh }), { coins } = s, why = change()
  if (!why) steps.push({ before, cost: coins - s.coins })
  return why
}
/** Takes the last change back for exactly what it cost, however old the thing was. Coins from a sale may be spent by now. */
export function undo(s: PapilloteSave, steps: Step[]): Refusal | null {
  const step = steps.at(-1)
  if (!step) return { why: 'gone' }
  if (s.coins + step.cost < 0) return { why: 'coins', short: -s.coins - step.cost }
  steps.pop()
  s.coins += step.cost
  Object.assign(s, step.before)
  return null
}
