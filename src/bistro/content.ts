/** PROTOTYPE of the second venue, on its own page (bistro.html). Everything tunable is here. */
import type { ItemId } from '../game/content'

export type BistroItem = ItemId | 'salmon' | 'lemon' | 'dill' | 'chicken' | 'zucchini' | 'pear' | 'honey'
export type DishId = 'salmon' | 'vegetables' | 'chicken' | 'pear'
/** `bake` = seconds in the oven; the differences are what makes serving a whole table at once a puzzle. */
export const DISHES: Record<DishId, { steps: BistroItem[]; price: number; bake: number }> = {
  salmon: { steps: ['salmon', 'lemon', 'dill', 'butter'], price: 30, bake: 11 },
  vegetables: { steps: ['zucchini', 'tomato', 'onion', 'garlic', 'oil'], price: 30, bake: 8 },
  chicken: { steps: ['chicken', 'mushroom', 'potato', 'garlic', 'salt'], price: 40, bake: 16 },
  pear: { steps: ['pear', 'honey', 'butter', 'sugar'], price: 24, bake: 7 },
}
export const DECOYS: BistroItem[] = ['carrot', 'egg', 'apple', 'cheese', 'cabbage', 'strawberry', 'bacon', 'milk', 'vinegar', 'flour', 'lemon', 'tomato', 'mushroom', 'dill']

/** How far the bistro has grown. */
export interface Setup {
  tables: number; oven: number; pass: number
  /** Plates René carries at once. Parties are never bigger, so a whole table always fits in one trip. */
  hands: number
  mains: DishId[]; dessert: DishId | null
}
export const SETUPS = {
  start: { tables: 2, oven: 3, pass: 3, hands: 2, mains: ['salmon', 'vegetables'], dessert: null },
  grown: { tables: 3, oven: 4, pass: 4, hands: 3, mains: ['salmon', 'vegetables', 'chicken'], dessert: 'pear' },
} satisfies Record<string, Setup>
export type SetupId = keyof typeof SETUPS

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
