/** Everything tunable lives here: ingredients, recipes, tiers, upgrades, shift pacing. */

/** Ingredients the player buys. Prices are per portion, in roughly real Czech crowns. */
export const STOCK_PRICE = {
  bun: 12, patty: 45, lettuce: 6, cheese: 12, tomato: 8, fish: 55,
  onion: 4, sauce: 10, potato: 10, oil: 5, salt: 1,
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
  burger: { steps: ['bunBottom', 'patty', 'lettuce', 'bunTop'], price: 189, cost: 0 },
  fries: { steps: ['potato', 'oil', 'salt'], price: 79, cost: 0 },
  cheeseburger: { steps: ['bunBottom', 'patty', 'cheese', 'tomato', 'lettuce', 'bunTop'], price: 269, cost: 2500 },
  fishburger: { steps: ['bunBottom', 'lettuce', 'fish', 'onion', 'sauce', 'bunTop'], price: 319, cost: 6500 },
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
  boots: [1200, 3200, 7000],
  clock: [1300, 3500, 7500],
  stools: [1300, 3500, 7500],
  tray: [5000],
  seat: [6000],
}
export const UPGRADE_IDS = Object.keys(UPGRADES) as UpgradeId[]

export const PACE = {
  shiftLength: 150,
  /** No new customers this close to closing time. */
  lastCall: 10,
  walkSpeed: 230,
  counterSlots: 3,
  tableSlots: 15,
  /** Time to cook: a fixed start plus a share per ingredient. */
  cookBase: 3,
  cookPerStep: 1.3,
  /** Orders served within this time pay extra; afterwards only the standard price. */
  bonusBase: 6,
  bonusPerStep: 2,
  bonusShare: 0.3,
  mistakeSeconds: 2,
  peekSeconds: 2,
  swapEvery: 3.5,
  emergencyMarkup: 3,
}
