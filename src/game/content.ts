/** Everything tunable lives here: ingredients, recipes, tiers, upgrades, shift pacing. */

/** Ingredients the player buys. Prices are in coins, kept small so they are easy to add up. */
export const STOCK_PRICE = {
  bun: 1, patty: 3, lettuce: 1, cheese: 2, tomato: 1, fish: 4,
  onion: 1, sauce: 2, potato: 1, oil: 1, salt: 1,
  flour: 1, egg: 2, milk: 2, strawberry: 2, sugar: 1, iceCream: 3,
  mushroom: 2, garlic: 1, bacon: 4,
} as const
export type StockId = keyof typeof STOCK_PRICE
export const STOCK_IDS = Object.keys(STOCK_PRICE) as StockId[]

/** Things that can lie on the table. A bun is bought whole but laid out as two halves. */
export type ItemId =
  | Exclude<StockId, 'bun'> | 'bunBottom' | 'bunTop'
  | 'carrot' | 'cabbage' | 'apple' | 'butter' | 'vinegar' | 'raspberry' | 'ham'

export const LOOKALIKE: Partial<Record<ItemId, ItemId>> = {
  onion: 'garlic', lettuce: 'cabbage', tomato: 'apple',
  cheese: 'butter', oil: 'vinegar', salt: 'sugar',
  sugar: 'salt', garlic: 'onion', strawberry: 'raspberry', bacon: 'ham',
}
export const PLAIN_DECOYS: ItemId[] = [
  'mushroom', 'carrot', 'egg', 'fish', 'onion', 'cheese', 'tomato', 'potato', 'patty', 'lettuce', 'sauce', 'salt',
  'bacon', 'milk', 'strawberry', 'garlic',
]

export type RecipeId =
  | 'burger' | 'fries' | 'cheeseburger' | 'onionRings' | 'fishburger' | 'milkshake' | 'mushroomburger' | 'farmburger'
export interface Recipe {
  /** Items in the correct order. */
  steps: ItemId[]
  /** What a customer pays at tier 1. */
  price: number
  /** Cost to learn; 0 = known from the start. */
  cost: number
}
export const RECIPES: Record<RecipeId, Recipe> = {
  burger: { steps: ['bunBottom', 'patty', 'lettuce', 'bunTop'], price: 16, cost: 0 },
  fries: { steps: ['potato', 'oil', 'salt'], price: 11, cost: 0 },
  cheeseburger: { steps: ['bunBottom', 'patty', 'cheese', 'tomato', 'lettuce', 'bunTop'], price: 27, cost: 200 },
  onionRings: { steps: ['onion', 'flour', 'egg', 'oil', 'salt'], price: 28, cost: 350 },
  fishburger: { steps: ['bunBottom', 'lettuce', 'fish', 'onion', 'sauce', 'bunTop'], price: 32, cost: 500 },
  milkshake: { steps: ['milk', 'strawberry', 'sugar', 'iceCream'], price: 30, cost: 700 },
  mushroomburger: { steps: ['bunBottom', 'mushroom', 'garlic', 'cheese', 'lettuce', 'bunTop'], price: 38, cost: 1000 },
  farmburger: { steps: ['bunBottom', 'patty', 'cheese', 'bacon', 'egg', 'onion', 'bunTop'], price: 51, cost: 1600 },
}
export const RECIPE_IDS = Object.keys(RECIPES) as RecipeId[]
/** Recipes offered in one shift at most. */
export const MENU_SIZE = 4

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
  hint: boolean; ordered: boolean; pay: number; decoys: number; lookalikes: number
  /** When two ingredients on the table swap places: never, every `swapEvery` seconds, or after each right pick. */
  swaps: 'never' | 'timer' | 'pick'
  /** Dishes cooked at this tier needed to unlock the next one. */
  toNext: number
}> = {
  1: { hint: true, ordered: false, pay: 1, decoys: 4, lookalikes: 0, swaps: 'never', toNext: 4 },
  2: { hint: true, ordered: true, pay: 1.25, decoys: 5, lookalikes: 1, swaps: 'never', toNext: 6 },
  3: { hint: false, ordered: false, pay: 1.5, decoys: 6, lookalikes: 2, swaps: 'timer', toNext: 8 },
  4: { hint: false, ordered: true, pay: 2, decoys: 7, lookalikes: 3, swaps: 'pick', toNext: Infinity },
}

export type UpgradeId = 'boots' | 'tray' | 'clock' | 'stools' | 'seat'
export const UPGRADES: Record<UpgradeId, number[]> = {
  boots: [100, 250, 500],
  clock: [100, 250, 500],
  stools: [100, 250, 500],
  tray: [400],
  seat: [500],
}
export const UPGRADE_IDS = Object.keys(UPGRADES) as UpgradeId[]

/** The house where the bistro opens: its price, and how many recipes the player knows when it appears. */
export const BISTRO_HOUSE = { price: 5000, recipes: 4 }
/** The house where the sushi bar opens. It appears once the player knows every dish of the bistro and is paid from both purses. */
export const SUSHI_HOUSE = { price: 9000 }
/** The house where Papillote opens. It appears once the player knows every kind of sushi and is paid from all three purses. */
export const PAPILLOTE_HOUSE = { price: 12000 }

/** Hired cooks, only in the game for one. They are paid once, when hired. */
export const COOKS = {
  /** The price of the first and of the second one. */
  prices: [800, 2000],
  /** Slower than a good player, and always the standard price. */
  seconds: 15,
  /** Customers come this much sooner with none, one or two at work; otherwise cooks would only take the player's orders. */
  gap: [1, 0.7, 0.55],
  /** How many times likelier a customer orders the dish of a cook who has nothing to do. */
  idleWish: 2.5,
}

export type SushiRecordId = 'festival' | 'sticks' | 'train'
export type PapilloteRecordId = 'round' | 'secret' | 'lanterns'
/** Gramophone records. They only change the music, never the rules. Those of a venue stay out of sight until it opens; the one without a price comes with it. */
export type RecordId = 'tiptoe' | 'bossa' | 'swing' | 'valse' | 'manouche' | 'tango' | SushiRecordId | PapilloteRecordId
export const RECORDS: Record<RecordId, { price: number | null; venue?: 'bistro' | 'sushi' | 'papillote' }> = {
  tiptoe: { price: 0 },
  swing: { price: 100 },
  bossa: { price: 200 },
  valse: { price: null, venue: 'bistro' },
  manouche: { price: 300, venue: 'bistro' },
  tango: { price: 400, venue: 'bistro' },
  festival: { price: null, venue: 'sushi' },
  sticks: { price: 500, venue: 'sushi' },
  train: { price: 600, venue: 'sushi' },
  round: { price: null, venue: 'papillote' },
  secret: { price: 700, venue: 'papillote' },
  lanterns: { price: 800, venue: 'papillote' },
}
export const RECORD_IDS = Object.keys(RECORDS) as RecordId[]
/** Everybody has this one from the start. */
export const FIRST_RECORD: RecordId = 'tiptoe'
export const BISTRO_RECORD: RecordId = 'valse'
export const SUSHI_RECORD: RecordId = 'festival'
export const PAPILLOTE_RECORD: RecordId = 'round'

/** Headwear for the player character. It changes nothing but the look. The dotted scarf everybody starts with is not here. */
export const HATS = {
  baseball: 300, cap: 800, beret: 1200, pillbox: 1800, toque: 2500,
  // Without a price: never for sale, earned in the finale of Papillote.
  parcel: null, stars: null, cover: null,
} satisfies Record<string, number | null>
export type HatId = keyof typeof HATS
export const HAT_IDS = Object.keys(HATS) as HatId[]
export const FINAL_HATS = HAT_IDS.filter(h => HATS[h] === null)

export const PACE = {
  shiftLength: 150,
  /** Seconds before the end when the player is warned. */
  closingSoon: 20,
  /**
   * How long an unhurried player takes over one order: all the walking, a part of it from the counter to the pass,
   * and each ingredient. A customer comes only when there is time left for them after everybody already waiting.
   */
  orderBase: 6, orderCarry: 3, orderPerStep: 1.3,
  walkSpeed: 230,
  counterSlots: 3,
  tableSlots: 15,
  /** Time to cook: a fixed start plus a share per ingredient. */
  cookBase: 3,
  cookPerStep: 1.3,
  /** Orders served within this time pay extra; afterwards only the standard price. The full share holds for the `bonusSteady` part of it, then fades to nothing. */
  bonusBase: 6,
  bonusPerStep: 2,
  bonusShare: 0.3,
  bonusSteady: 0.6,
  mistakeSeconds: 2,
  peekSeconds: 2,
  /** Short enough that even a quick player meets it, long enough for the move itself (0.55 s) to settle. */
  swapEvery: 1.5,
  emergencyMarkup: 3,
  /** Two players get customers this much sooner, which keeps each about as busy as one player alone. */
  duoGap: 0.5,
}
