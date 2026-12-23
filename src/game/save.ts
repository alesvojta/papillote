import {
  PACE, portionOf, RECIPE_IDS, RECIPES, STOCK_IDS, STOCK_PRICE, TIER, UPGRADES,
  type RecipeId, type StockId, type Tier, type UpgradeId,
} from './content'

export interface RecipeProgress {
  owned: boolean
  onMenu: boolean
  /** Tier chosen for the next shift. */
  tier: Tier
  /** Highest unlocked tier. */
  unlocked: Tier
  /** Dishes cooked at the highest unlocked tier. */
  progress: number
}
export interface Save {
  version: 2
  coins: number
  shifts: number
  stock: Record<StockId, number>
  recipes: Record<RecipeId, RecipeProgress>
  upgrades: Record<UpgradeId, number>
}

export function newSave(): Save {
  const stock = Object.fromEntries(STOCK_IDS.map(s => [s, 0])) as Save['stock']
  for (const r of ['burger', 'fries'] as const) for (const s of portionOf(r)) stock[s] += 5
  return {
    version: 2, coins: 400, shifts: 0, stock,
    recipes: Object.fromEntries(RECIPE_IDS.map(r => {
      const owned = RECIPES[r].cost === 0
      return [r, { owned, onMenu: owned, tier: 1, unlocked: 1, progress: 0 }]
    })) as Save['recipes'],
    upgrades: { boots: 0, tray: 0, clock: 0, stools: 0, seat: 0 },
  }
}

// ---- Derived numbers

export const menuOf = (s: Save) => RECIPE_IDS.filter(r => s.recipes[r].owned && s.recipes[r].onMenu)
export const portions = (s: Save, r: RecipeId) => Math.min(...portionOf(r).map(i => s.stock[i]))
export const portionCost = (r: RecipeId) => portionOf(r).reduce((sum, i) => sum + STOCK_PRICE[i], 0)
export const emergencyPrice = (i: StockId) => STOCK_PRICE[i] * PACE.emergencyMarkup
export const upgradePrice = (s: Save, u: UpgradeId): number | null => UPGRADES[u][s.upgrades[u]] ?? null

// ---- Break actions. Each returns whether it happened.

function pay(s: Save, price: number): boolean {
  if (s.coins < price) return false
  s.coins -= price
  return true
}
export function buyStock(s: Save, item: StockId, count: number): boolean {
  if (!pay(s, STOCK_PRICE[item] * count)) return false
  s.stock[item] += count
  return true
}
export function buyPortions(s: Save, r: RecipeId, count: number): boolean {
  if (!pay(s, portionCost(r) * count)) return false
  for (const i of portionOf(r)) s.stock[i] += count
  return true
}
export function buyRecipe(s: Save, r: RecipeId): boolean {
  const p = s.recipes[r]
  if (p.owned || !pay(s, RECIPES[r].cost)) return false
  p.owned = p.onMenu = true
  return true
}
export function buyUpgrade(s: Save, u: UpgradeId): boolean {
  const price = upgradePrice(s, u)
  if (price === null || !pay(s, price)) return false
  s.upgrades[u]++
  return true
}
export function toggleMenu(s: Save, r: RecipeId): boolean {
  const p = s.recipes[r]
  if (!p.owned || (p.onMenu && menuOf(s).length === 1)) return false
  p.onMenu = !p.onMenu
  return true
}
export function chooseTier(s: Save, r: RecipeId, tier: Tier): boolean {
  const p = s.recipes[r]
  if (!p.owned || tier > p.unlocked) return false
  p.tier = tier
  return true
}

/** Counts a cooked dish toward the next star. Returns true when a tier unlocks. */
export function addMastery(s: Save, r: RecipeId, tier: Tier): boolean {
  const p = s.recipes[r]
  if (tier !== p.unlocked || p.unlocked === 4) return false
  if (++p.progress < TIER[tier].toNext) return false
  p.unlocked = (p.unlocked + 1) as Tier
  p.progress = 0
  return true
}

/** The game never ends in bankruptcy: tops coins up to a handful of burgers. Returns the gift. */
export function rescue(s: Save): number {
  const need = portionCost('burger') * 5
  const cookable = RECIPE_IDS.filter(r => s.recipes[r].owned).reduce((n, r) => n + portions(s, r), 0)
  if (cookable >= 5 || s.coins >= need) return 0
  const gift = need - s.coins
  s.coins = need
  return gift
}

/** Version 1 counted abstract coins; a burger went from 13 to 189 when prices became realistic. */
const V1_COIN = 14

/** Accepts only a save this version understands. */
export function parseSave(json: string | null): Save | null {
  if (!json) return null
  try {
    const raw = JSON.parse(json) as Omit<Partial<Save>, 'version'> & { version?: number }
    if ((raw.version !== 1 && raw.version !== 2) || typeof raw.coins !== 'number') return null
    const coins = raw.version === 1 ? raw.coins * V1_COIN : raw.coins
    // Fill in content added since the save was written.
    const base = newSave()
    const recipes = { ...base.recipes }
    for (const r of RECIPE_IDS) recipes[r] = { ...recipes[r], ...raw.recipes?.[r] }
    const stock = { ...base.stock }
    for (const i of STOCK_IDS) stock[i] = raw.stock?.[i] ?? 0
    return { ...base, ...raw, version: 2, coins, recipes, stock, upgrades: { ...base.upgrades, ...raw.upgrades } }
  } catch {
    return null
  }
}
