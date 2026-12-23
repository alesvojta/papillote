/** Everything tunable in the bistro U Reného, the second venue. No way leads there from the game yet, only from bistro.html. */
import type { ItemId } from '../game/content'

export type BistroItem = ItemId | 'salmon' | 'lemon' | 'dill' | 'chicken' | 'zucchini' | 'pear' | 'honey'
export type DishId = 'salmon' | 'vegetables' | 'chicken' | 'pear'
/** `bake` = seconds in the oven; the differences are what makes serving a whole table at once a puzzle. */
export const DISHES = {
  salmon: { steps: ['salmon', 'lemon', 'dill', 'butter'], price: 30, bake: 11 },
  vegetables: { steps: ['zucchini', 'tomato', 'onion', 'garlic', 'oil'], price: 30, bake: 8 },
  chicken: { steps: ['chicken', 'mushroom', 'potato', 'garlic', 'salt'], price: 40, bake: 16 },
  pear: { steps: ['pear', 'honey', 'butter', 'sugar'], price: 24, bake: 7 },
} as const satisfies Record<DishId, { steps: readonly BistroItem[]; price: number; bake: number }>
/** Whether the item belongs to the dish. */
export const uses = (d: DishId, item: BistroItem) => (DISHES[d].steps as readonly BistroItem[]).includes(item)
export const DISH_IDS = Object.keys(DISHES) as DishId[]
/** Known from the start. */
export const FIRST_DISHES: DishId[] = ['salmon', 'vegetables']
/** Ordered only after the main course. */
export const DESSERT: DishId = 'pear'

/** Ingredients the bistro uses up. It never shares them with the burger bar, not even those both have. */
export type BistroStockId = (typeof DISHES)[DishId]['steps'][number]
export const BISTRO_STOCK_IDS = [...new Set(DISH_IDS.flatMap((d): readonly BistroStockId[] => DISHES[d].steps))]
export const DECOYS: BistroItem[] = ['carrot', 'egg', 'apple', 'cheese', 'cabbage', 'strawberry', 'bacon', 'milk', 'vinegar', 'flour', 'lemon', 'tomato', 'mushroom', 'dill']

/** How far the bistro has grown. */
export interface Setup {
  tables: number; oven: number; pass: number
  /** Plates René carries at once. Parties are never bigger, so a whole table always fits in one trip. */
  hands: number
  mains: DishId[]; dessert: DishId | null
}
export const START = { tables: 2, oven: 3, pass: 3, hands: 2 }

/** Each level adds one table, one place in the oven, one on the pass or one plate for René. */
export type BistroUpgradeId = 'table' | 'oven' | 'pass' | 'tray'
export const BISTRO_UPGRADES: Record<BistroUpgradeId, { levels: number }> = {
  table: { levels: 1 },
  oven: { levels: 1 },
  pass: { levels: 1 },
  tray: { levels: 1 },
}
export const BISTRO_UPGRADE_IDS = Object.keys(BISTRO_UPGRADES) as BistroUpgradeId[]

export const PACE = {
  shiftLength: 180,
  /** No new guests this close to closing time. */
  lastCall: 25,
  /** Between two arrivals, when a table is free. */
  gap: 7,
  packBase: 5, packPerStep: 1.5, mistakeSeconds: 2, decoys: 5,
  /** How long a parcel stays just right before it dries out. */
  juicy: 8,
  dryPay: 0.6,
  patience: 48, patiencePerGuest: 12,
  /** The ticket is golden this long, unless the table is served in parts. */
  gold: 24, goldPerGuest: 8,
  goldShare: 0.3,
  /** Share of full patience given back when only some of the table get their food. */
  calm: 0.4,
  eat: 7,
  dessertChance: 0.6,
  walkSpeed: 170,
  queue: 5,
}
