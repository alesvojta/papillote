/** Everything tunable in the bistro U Reného, the second venue. */
import { TIER, type ItemId, type Tier } from '../game/content'

export type BistroItem = ItemId | 'salmon' | 'lemon' | 'dill' | 'chicken' | 'zucchini' | 'pear' | 'honey'
export type DishId = 'salmon' | 'vegetables' | 'chicken' | 'pear'
/** Ingredients the bistro buys, in its own purse and stock. Those the burger bar has too cost the same there. */
export const BISTRO_STOCK_PRICE = {
  salmon: 5, lemon: 1, dill: 1, butter: 2,
  zucchini: 2, tomato: 1, onion: 1, garlic: 1, oil: 1,
  chicken: 5, mushroom: 2, potato: 1, salt: 1,
  pear: 2, honey: 3, sugar: 1,
} as const satisfies Partial<Record<BistroItem, number>>
export type BistroStockId = keyof typeof BISTRO_STOCK_PRICE
export const BISTRO_STOCK_IDS = Object.keys(BISTRO_STOCK_PRICE) as BistroStockId[]

/**
 * `bake` = seconds in the oven; the differences are what makes serving a whole table at once a puzzle.
 * `cost` = coins to learn it; 0 = known from the start.
 */
export const DISHES: Record<DishId, { steps: BistroStockId[]; price: number; bake: number; cost: number }> = {
  salmon: { steps: ['salmon', 'lemon', 'dill', 'butter'], price: 34, bake: 8, cost: 0 },
  vegetables: { steps: ['zucchini', 'tomato', 'onion', 'garlic', 'oil'], price: 34, bake: 6, cost: 0 },
  chicken: { steps: ['chicken', 'mushroom', 'potato', 'garlic', 'salt'], price: 70, bake: 12, cost: 800 },
  pear: { steps: ['pear', 'honey', 'butter', 'sugar'], price: 52, bake: 5, cost: 1600 },
}
/** Whether the item belongs to the dish. */
export const uses = (d: DishId, item: BistroItem) => (DISHES[d].steps as BistroItem[]).includes(item)
export const DISH_IDS = Object.keys(DISHES) as DishId[]
export const FIRST_DISHES = DISH_IDS.filter(d => DISHES[d].cost === 0)
/** Ordered only after the main course. */
export const DESSERT: DishId = 'pear'

export const DECOYS: BistroItem[] = ['carrot', 'egg', 'apple', 'cheese', 'cabbage', 'strawberry', 'bacon', 'milk', 'vinegar', 'flour', 'lemon', 'tomato', 'mushroom', 'dill']

/** What a guest could mistake for an ingredient; from the second star on some of these lie on the table for sure. */
export const LOOKALIKE: Partial<Record<BistroItem, BistroItem>> = {
  salmon: 'fish', butter: 'cheese', tomato: 'apple', onion: 'garlic', garlic: 'onion', oil: 'vinegar', salt: 'sugar', sugar: 'salt', pear: 'apple',
}
/**
 * The stars work as in the burger bar, but pay less on top, because the bistro is dearer.
 */
export const BISTRO_TIER: Record<Tier, (typeof TIER)[Tier]> = {
  1: { ...TIER[1], decoys: 5 },
  2: { ...TIER[2], decoys: 5, pay: 1.2 },
  3: { ...TIER[3], decoys: 6, pay: 1.35 },
  4: { ...TIER[4], decoys: 7, pay: 1.6 },
}

/** How far the bistro has grown. */
export interface Setup {
  tables: number; oven: number; pass: number
  /** Plates René carries at once. Parties are never bigger, so a whole table always fits in one trip. */
  hands: number
  mains: DishId[]; dessert: DishId | null
}
export const START = { tables: 2, oven: 3, pass: 3, hands: 2 }

/** Prices of the levels; each adds one place on the pass, one in the oven, one table or one plate for René. */
export type BistroUpgradeId = 'pass' | 'oven' | 'table' | 'tray'
export const BISTRO_UPGRADES: Record<BistroUpgradeId, number[]> = {
  pass: [250],
  oven: [500],
  table: [1200],
  tray: [2200],
}
export const BISTRO_UPGRADE_IDS = Object.keys(BISTRO_UPGRADES) as BistroUpgradeId[]

export const PACE = {
  shiftLength: 180,
  /** Seconds before the end when the player is warned. */
  closingSoon: 30,
  /**
   * How long an unhurried player takes to pack a dish, and to get baked ones from the oven to the table.
   * Guests order only what there is time for after everybody already waiting.
   */
  orderBase: 1.5, orderPerStep: 1.3, orderServe: 6,
  /** Between two arrivals, when a table is free. */
  gap: 7,
  packBase: 5, packPerStep: 1.5, mistakeSeconds: 2, swapEvery: 1.5, peekSeconds: 2,
  /** How long a parcel stays just right before it dries out. */
  juicy: 8,
  dryPay: 0.6,
  patience: 48, patiencePerGuest: 12,
  /** The ticket is golden this long, unless the table is served in parts. */
  gold: 24, goldPerGuest: 8,
  /** The full share holds for the `goldSteady` part of that time, then fades to nothing. */
  goldShare: 0.3, goldSteady: 0.6,
  /** Paid on top for each guest beyond the first when the whole table is served at once, golden or not. Bigger tables would not pay off without it. */
  wholeShare: 0.2,
  /** Share of full patience given back when only some of the table get their food. */
  calm: 0.4,
  eat: 7,
  dessertChance: 0.6,
  walkSpeed: 170,
  queue: 5,
  emergencyMarkup: 3,
}
