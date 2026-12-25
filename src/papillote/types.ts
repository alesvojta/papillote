/** The shapes the parts of Papillote, the fourth venue, hand over to each other. No rules and no numbers to tune here. */

// ---- The room

/**
 * Columns go from the left, rows from the top, both from 0. The kitchen is left of the column `edge`, the dining room right of it.
 * The column `edge` itself is the kitchen edge: passes stand there and people walk through where there is none.
 */
export interface Room { cols: number; rows: number; edge: number; items: Placed[] }
/** `x` and `y` are the top left square of the footprint. Pictures hang on the wall above the first row, at `y` -1. */
export interface Placed { id: number; kind: ItemKind; x: number; y: number; /** 2 = the faster version. */ level: 1 | 2 }

export type StationKind = 'stove' | 'oven' | 'grill' | 'board'
export type TableKind = 'table2' | 'table4' | 'table6'
export type DecorKind = 'flowers' | 'lamp' | 'picture' | 'carpet'
export type ItemKind = StationKind | 'pass' | TableKind | DecorKind

/** Squares taken up. A table counts with its chairs, which stand in the first and the last column. Carpets lie under other things. */
export const FOOTPRINT: Record<ItemKind, { w: number; h: number }> = {
  stove: { w: 1, h: 1 }, oven: { w: 1, h: 1 }, grill: { w: 1, h: 1 }, board: { w: 1, h: 1 }, pass: { w: 1, h: 1 },
  table2: { w: 3, h: 1 }, table4: { w: 3, h: 2 }, table6: { w: 3, h: 3 },
  flowers: { w: 1, h: 1 }, lamp: { w: 1, h: 1 }, picture: { w: 1, h: 1 }, carpet: { w: 3, h: 3 },
}
export const SEATS: Record<TableKind, number> = { table2: 2, table4: 4, table6: 6 }
/** The square inside the room by the door, which is in the right wall and cannot be moved. Nothing may stand on it. */
export const doorOf = ({ cols, rows }: Pick<Room, 'cols' | 'rows'>) => ({ x: cols - 1, y: Math.floor(rows / 2) })

// ---- Dishes

export type MainId = 'beef' | 'chicken' | 'salmon' | 'zucchini' | 'mushroom' | 'pear'
export type MethodId = 'pan' | 'baked' | 'grilled' | 'cold'
export type SideId = 'potato' | 'rice' | 'bread' | 'salad' | 'cream'
export type SeasoningId = 'butter' | 'lemon' | 'garlic' | 'herbs' | 'honey'
/** The four dish parts. */
export interface Parts { main: MainId; method: MethodId; side: SideId; seasoning: SeasoningId }
/** A dish the player has composed. `name` only when the player renamed it. */
export interface Dish extends Parts { id: number; name?: string }
export type Harmony = 1 | 2 | 3
/** What follows from the parts of a dish. */
export interface DishFacts {
  station: StationKind
  /** What a guest pays, what the ingredients cost and how many seconds the cooking takes on an ordinary station. */
  price: number; cost: number; seconds: number
  harmony: Harmony
  /** The named combination it makes, if any. */
  special: string | null
}

// ---- People

export type StaffId = 'rene' | 'vendy' | 'sasha'
/** Speeds are multiples of the ordinary pace, 1 = untrained; `hands` = plates carried at once. */
export interface Skills { walk: number; cook: number; table: number; hands: number }

/** What a guest likes; the rules are in `tastes.ts`. */
export type GuestKind = 'meat' | 'veggie' | 'sweet' | 'hurry' | 'gourmet'

// ---- A shift

/** A dish on the menu as the shift needs it. */
export interface MenuDish extends Pick<DishFacts, 'station' | 'price' | 'cost' | 'seconds'> {
  id: number; parts: Parts
  /** The named combination, once the player has found it; it only changes the picture. */
  special?: string | null
}
/** Everything a shift starts from. */
export interface Setup {
  room: Room; menu: MenuDish[]; staff: { id: StaffId; skills: Skills }[]; player: Skills
  /** Guests a minute on average; `PACE.crowd` when left out. */
  crowd?: number
  /** How often parties of one, two and more come, in any units; `SIZES` when left out. */
  sizes?: readonly number[]
  /** Multiplies how long guests put up with waiting; 1 when left out. */
  patience?: number
  /** How often each kind of guest comes, in any units. Without it guests have no tastes and order anything. */
  guests?: Partial<Record<GuestKind, number>>
  /** The critic comes too. */
  critic?: boolean
}
/** What a finished shift hands back to be saved. */
export interface ShiftResult {
  /** Paid by guests, and spent on ingredients. */
  earned: number; spent: number
  /** The part of `earned` that guests added for not waiting long. */
  tips?: number
  served: number; lost: number
  /** What the player did in person, for practice: squares walked, dishes cooked, and orders, cleared tables and calmed tables. */
  practice: { walk: number; cook: number; table: number }
  /**
   * How content the guests were, all of it added up: parties that got everything, the patience (0 to 1) those had left, guests
   * fed with something they like, and the hearts of all dishes served.
   */
  content?: { parties: number; mood: number; pleased: number; hearts: number }
  /** The guests who were served, by kind, and how many of them found something they like. */
  kinds?: Partial<Record<GuestKind, { served: number; pleased: number }>>
  /** Every party that has left, in the order of leaving; the reputation is made of them. */
  visits?: Visit[]
  /** How the critic fared, if they were invited; `judge` in `critic.ts` makes a verdict of it. They are in none of the numbers about guests. */
  critic?: CriticVisit
}
export interface CriticVisit {
  seated: boolean
  /** What they ordered, by the id on the menu, and how many of these dishes they got. */
  dishes: { id: number; hearts: Harmony }[]; fed: number
  /** The share of patience left, and kinds of decoration by their table. */
  wait: number; decor: number
}
/** How one party fared. Without a table they left already from the street. */
export interface Visit {
  party: number; table: number | null
  /** Guests who got their dish, and those who left without it. */
  fed: number; hungry: number
  /** All from 0 to 1: the patience left, the harmony of their dishes, how many of them found something they like, and decoration near the table. */
  grades: Record<'wait' | 'harmony' | 'taste' | 'decor', number>
}
