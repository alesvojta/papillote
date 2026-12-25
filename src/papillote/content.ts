/** Everything tunable in a shift of Papillote, the fourth venue. */
import type { DishFacts, ItemKind, MainId, MenuDish, Parts, Placed, Room, SeasoningId, Setup, SideId, Skills, StaffId, StationKind } from './types'

/** Times are in seconds, distances in squares. */
export const PACE = {
  shiftLength: 180, closingSoon: 30,
  /** No new guests this close to the closing time. Those already seated finish their meal. */
  lastGuests: 12,
  /** Squares per second. */
  walk: 3, guestWalk: 2.8,
  /** Work at a table: taking an order, clearing the table and calming guests. */
  order: 2, clear: 3, calm: 2,
  eat: 7,
  /** How long guests put up with waiting, all of it together from the door to the last plate. */
  patience: 36, patiencePerGuest: 7,
  /** Guests can be calmed once their patience is below this share, and get this share back. */
  impatient: 0.55, calmed: 0.45,
  /** Parties waiting outside for a table; nobody joins a longer queue. */
  outside: 2,
  /** What the player can plan ahead, besides what they are doing. */
  plans: 5,
  /** Guests a minute, unless the setup says otherwise. */
  crowd: 10,
}
/** How the guests come, as shares of the shift: it starts slowly and there are two rushes. `rate` multiplies the crowd. */
export const WAVES: { until: number; rate: number }[] = [
  { until: 0.2, rate: 0.75 }, { until: 0.45, rate: 1.7 }, { until: 0.62, rate: 0.6 }, { until: 0.9, rate: 1.7 }, { until: 1, rate: 0.6 },
]
/** From this rate on it is a rush. */
export const RUSH = 1.5
/** How often parties of one, two and more come, as far as there is a table for them. */
export const SIZES = [2, 6, 2, 3, 1, 1]

/** How much faster the better version of a station is. */
export const STATION_SPEED: Record<Placed['level'], number> = { 1: 1, 2: 1.4 }
/** Plates that fit on one pass. */
export const PASS_ROOM: Record<Placed['level'], number> = { 1: 2, 2: 4 }

/** What each of the staff does. Only the player calms guests. */
export const DUTIES: Record<StaffId, readonly ('order' | 'cook' | 'carry' | 'clear')[]> = {
  rene: ['order', 'carry', 'clear'], vendy: ['cook'], sasha: ['cook'],
}
export const SKILLS: Record<StaffId | 'player', Skills> = {
  rene: { walk: 1, cook: 1, table: 1, hands: 2 }, vendy: { walk: 1, cook: 1, table: 1, hands: 1 },
  sasha: { walk: 1, cook: 1, table: 1, hands: 1 }, player: { walk: 1, cook: 1, table: 1, hands: 2 },
}

// ---- The menu and what guests like.

export const TASTE = {
  /** Coins a guest adds for a dish they like. The same for every dish, or only the dearest one would be worth offering. */
  extra: 18,
  /** The share of patience such an order gives back to the table, if all its guests found theirs. */
  cheers: 0.2,
  /** A guest in a hurry likes what cooks in this many seconds. */
  quick: 8,
  /** How many of all guests are of the kind that mostly comes, and of the second one. The others share the rest evenly. */
  shares: { most: 0.45, many: 0.25 },
}
/**
 * What each guest adds when the table leaves well served: nothing if only the `from` share of its patience is left, `most` from `full` on.
 * Late in the game everybody gets fed whoever plays, so this is what makes a quick player earn more.
 */
export const TIP = { most: 34, from: 0.55, full: 0.75 }
/** Dish parts that are not owned from the start. */
export const PART_PRICE: Partial<Record<MainId | SideId | SeasoningId, number>> = {
  pear: 120, mushroom: 250, beef: 700, salmon: 600, rice: 90, bread: 90, cream: 150, garlic: 90, herbs: 110, honey: 100,
}
/** The fourth, fifth and sixth place on the menu. */
export const PLACE_PRICE = [500, 1200, 2500]

// ---- Rooms and menus for the tests

const room = (cols: number, rows: number, edge: number, items: [ItemKind, number, number, (1 | 2)?][]): Room =>
  ({ cols, rows, edge, items: items.map(([kind, x, y, level = 1], i) => ({ id: i + 1, kind, x, y, level })) })
const dish = (id: number, parts: Parts, facts: Omit<DishFacts, 'harmony' | 'special' | 'station'> & { station: StationKind }): MenuDish => ({ id, parts, ...facts })
const STEAK = dish(1, { main: 'beef', method: 'pan', side: 'potato', seasoning: 'butter' }, { station: 'stove', price: 24, cost: 8, seconds: 10 })
const PEAR = dish(2, { main: 'pear', method: 'cold', side: 'salad', seasoning: 'honey' }, { station: 'board', price: 15, cost: 4, seconds: 6 })
const SALMON = dish(3, { main: 'salmon', method: 'baked', side: 'rice', seasoning: 'lemon' }, { station: 'oven', price: 30, cost: 11, seconds: 13 })
const ZUCCHINI = dish(4, { main: 'zucchini', method: 'grilled', side: 'bread', seasoning: 'herbs' }, { station: 'grill', price: 19, cost: 5, seconds: 8 })
const CHICKEN = dish(5, { main: 'chicken', method: 'pan', side: 'cream', seasoning: 'garlic' }, { station: 'stove', price: 25, cost: 8, seconds: 11 })

export type TrialId = 'start' | 'grown'
export const TRIALS: Record<TrialId, Setup> = {
  /** What the player begins with. */
  start: {
    room: room(10, 7, 3, [['stove', 0, 1], ['board', 0, 4], ['pass', 3, 3], ['table2', 5, 1], ['table2', 5, 5], ['table2', 5, 3]]),
    menu: [STEAK, PEAR],
    staff: [{ id: 'rene', skills: SKILLS.rene }, { id: 'vendy', skills: SKILLS.vendy }],
    player: SKILLS.player,
  },
  /** The biggest room with most of what can be bought. */
  grown: {
    room: room(16, 9, 5, [
      ['stove', 1, 0], ['stove', 3, 0, 2], ['oven', 0, 3], ['grill', 0, 5], ['board', 2, 8], ['pass', 5, 3], ['pass', 5, 5, 2],
      ['table6', 7, 0], ['table4', 12, 0], ['table2', 7, 4], ['table2', 11, 4], ['table4', 7, 7], ['table4', 12, 7],
      ['carpet', 11, 3], ['flowers', 15, 2], ['flowers', 6, 8], ['lamp', 11, 6], ['picture', 8, -1], ['picture', 13, -1],
    ]),
    menu: [STEAK, PEAR, SALMON, ZUCCHINI, CHICKEN],
    staff: [{ id: 'rene', skills: SKILLS.rene }, { id: 'vendy', skills: SKILLS.vendy }, { id: 'sasha', skills: SKILLS.sasha }],
    player: SKILLS.player,
    crowd: 18,
  },
}
