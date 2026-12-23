/** Everything tunable lives here: ingredients, recipes, tiers, upgrades, shift pacing. */

/** Ingredients the player buys. */
export const STOCK_PRICE = {
  bun: 1, patty: 3, lettuce: 1, cheese: 2, tomato: 1, fish: 4,
  onion: 1, sauce: 2, potato: 1, oil: 1, salt: 1,
} as const
export type StockId = keyof typeof STOCK_PRICE
export const STOCK_IDS = Object.keys(STOCK_PRICE) as StockId[]

/** Things that can lie on the table. A bun is bought whole but laid out as two halves. */
export type ItemId =
  | Exclude<StockId, 'bun'> | 'bunBottom' | 'bunTop'
  | 'mushroom' | 'carrot' | 'egg'
  | 'garlic' | 'cabbage' | 'apple' | 'butter' | 'vinegar' | 'sugar'

export const LOOKALIKE: Partial<Record<ItemId, ItemId>> = {
  onion: 'garlic', lettuce: 'cabbage', tomato: 'apple',
  cheese: 'butter', oil: 'vinegar', salt: 'sugar',
}
export const PLAIN_DECOYS: ItemId[] = [
  'mushroom', 'carrot', 'egg', 'fish', 'onion', 'cheese', 'tomato', 'potato', 'patty', 'lettuce', 'sauce', 'salt',
]

export type RecipeId = 'burger' | 'fries' | 'cheeseburger' | 'fishburger'
export interface Recipe {
  /** Items in the correct order. */
  steps: ItemId[]
  /** What a customer pays at tier 1. */
  price: number
  /** Cost to learn; 0 = known from the start. */
  cost: number
}
export const RECIPES: Record<RecipeId, Recipe> = {
  burger: { steps: ['bunBottom', 'patty', 'lettuce', 'bunTop'], price: 13, cost: 0 },
  fries: { steps: ['potato', 'oil', 'salt'], price: 8, cost: 0 },
  cheeseburger: { steps: ['bunBottom', 'patty', 'cheese', 'tomato', 'lettuce', 'bunTop'], price: 22, cost: 180 },
  fishburger: { steps: ['bunBottom', 'lettuce', 'fish', 'onion', 'sauce', 'bunTop'], price: 27, cost: 480 },
}
export const RECIPE_IDS = Object.keys(RECIPES) as RecipeId[]

/** The stock one portion uses up. The top half of a bun comes with the bottom one. */
export function stockOf(item: ItemId): StockId | null {
  if (item === 'bunBottom') return 'bun'
  return item in STOCK_PRICE ? (item as StockId) : null
}
export function portionOf(recipe: RecipeId): StockId[] {
  return RECIPES[recipe].steps.map(stockOf).filter((s): s is StockId => s !== null)
}

export type Tier = 1 | 2 | 3 | 4
export const TIERS: Tier[] = [1, 2, 3, 4]
export const TIER: Record<Tier, {
  hint: boolean; ordered: boolean; pay: number; decoys: number; lookalikes: number; swaps: boolean
  /** Dishes cooked at this tier needed to unlock the next one. */
  toNext: number
}> = {
  1: { hint: true, ordered: false, pay: 1, decoys: 4, lookalikes: 0, swaps: false, toNext: 4 },
  2: { hint: true, ordered: true, pay: 1.25, decoys: 5, lookalikes: 1, swaps: false, toNext: 6 },
  3: { hint: false, ordered: false, pay: 1.5, decoys: 6, lookalikes: 2, swaps: true, toNext: 8 },
  4: { hint: false, ordered: true, pay: 2, decoys: 7, lookalikes: 3, swaps: true, toNext: Infinity },
}

export type UpgradeId = 'boots' | 'tray' | 'clock' | 'stools' | 'seat'
export const UPGRADES: Record<UpgradeId, number[]> = {
  boots: [80, 220, 480],
  clock: [90, 240, 520],
  stools: [90, 240, 520],
  tray: [350],
  seat: [420],
}
export const UPGRADE_IDS = Object.keys(UPGRADES) as UpgradeId[]

export const PACE = {
  shiftLength: 150,
  /** No new customers this close to closing time. */
  lastCall: 10,
  walkSpeed: 230,
  counterSlots: 3,
  tableSlots: 15,
  mistakeSeconds: 2,
  peekSeconds: 2,
  swapEvery: 3.5,
  emergencyMarkup: 3,
}
