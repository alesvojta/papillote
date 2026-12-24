/**
 * What the bistro U Reného has of its own. The player's name, look and records are not here,
 * and nothing here reaches the burger bar's purse.
 */
import type { Tier } from '../game/content'
import { int } from '../game/int'
import { choose, masteryOf, readMastery, type Mastery } from '../game/mastery'
import {
  BISTRO_STOCK_IDS, BISTRO_STOCK_PRICE, BISTRO_TIER, BISTRO_UPGRADE_IDS, BISTRO_UPGRADES, DESSERT, DISH_IDS, DISHES, FIRST_DISHES, PACE, START,
  type BistroStockId, type BistroUpgradeId, type DishId, type Setup,
} from './content'

export interface BistroSave {
  coins: number
  shifts: number
  stock: Record<BistroStockId, number>
  /** Dishes learned. */
  recipes: DishId[]
  stars: Record<DishId, Mastery>
  upgrades: Record<BistroUpgradeId, number>
}

export function newBistro(): BistroSave {
  const stock = Object.fromEntries(BISTRO_STOCK_IDS.map(i => [i, 0])) as BistroSave['stock']
  for (const d of FIRST_DISHES) for (const i of DISHES[d].steps) stock[i] += 10
  return { coins: 30, shifts: 0, stock, recipes: [...FIRST_DISHES], stars: masteryOf(DISH_IDS), upgrades: { table: 0, oven: 0, pass: 0, tray: 0 } }
}

/** With everything learned and bought, for trying out and for tests. */
export function grownBistro(): BistroSave {
  const b = newBistro()
  b.recipes = [...DISH_IDS]
  for (const u of BISTRO_UPGRADE_IDS) b.upgrades[u] = BISTRO_UPGRADES[u].length
  return b
}

/** How the bistro looks and works after everything bought so far. */
export function setupOf({ recipes, upgrades }: BistroSave): Setup {
  return {
    tables: START.tables + upgrades.table, oven: START.oven + upgrades.oven, pass: START.pass + upgrades.pass, hands: START.hands + upgrades.tray,
    mains: recipes.filter(d => d !== DESSERT), dessert: recipes.includes(DESSERT) ? DESSERT : null,
  }
}

// ---- Derived numbers

export const dishPortions = (stock: BistroSave['stock'], d: DishId) => Math.min(...DISHES[d].steps.map(i => stock[i]))
export const dishCost = (d: DishId) => DISHES[d].steps.reduce((sum, i) => sum + BISTRO_STOCK_PRICE[i], 0)
/** What a guest pays for the dish made at this tier, before any bonus. */
export const dishPrice = (d: DishId, tier: Tier) => Math.round(DISHES[d].price * BISTRO_TIER[tier].pay)
export const bistroUpgradePrice = (b: BistroSave, u: BistroUpgradeId): number | null => BISTRO_UPGRADES[u][b.upgrades[u]] ?? null
/** What buying the missing ingredients in the middle of a shift costs. */
export const emergencyCost = (items: BistroStockId[]) => items.reduce((sum, i) => sum + BISTRO_STOCK_PRICE[i], 0) * PACE.emergencyMarkup
/** There is something to pack. */
export const canOpenBistro = (b: BistroSave) => b.recipes.some(d => dishPortions(b.stock, d) > 0)

// ---- What can be done during the break. Each returns whether it happened.

function pay(b: BistroSave, price: number): boolean {
  if (b.coins < price) return false
  b.coins -= price
  return true
}
export function buyItem(b: BistroSave, item: BistroStockId, count: number): boolean {
  if (!pay(b, BISTRO_STOCK_PRICE[item] * count)) return false
  b.stock[item] += count
  return true
}
export function buyDishPortions(b: BistroSave, d: DishId, count: number): boolean {
  if (!b.recipes.includes(d) || !pay(b, dishCost(d) * count)) return false
  for (const i of DISHES[d].steps) b.stock[i] += count
  return true
}
/** Whatever the player can make is always offered; the bistro has no menu to choose from. */
export function learnDish(b: BistroSave, d: DishId): boolean {
  if (b.recipes.includes(d) || !pay(b, DISHES[d].cost)) return false
  b.recipes = DISH_IDS.filter(x => x === d || b.recipes.includes(x))
  return true
}
export const chooseDishTier = (b: BistroSave, d: DishId, tier: Tier) => b.recipes.includes(d) && choose(b.stars[d], tier)
export function buyBistroUpgrade(b: BistroSave, u: BistroUpgradeId): boolean {
  const price = bistroUpgradePrice(b, u)
  if (price === null || !pay(b, price)) return false
  b.upgrades[u]++
  return true
}
/** Tops the coins up to five portions of both first dishes, so nobody gets stuck. Returns the gift. */
export function rescueBistro(b: BistroSave): number {
  const need = FIRST_DISHES.reduce((sum, d) => sum + dishCost(d), 0) * 5
  if (b.coins >= need || b.recipes.reduce((n, d) => n + dishPortions(b.stock, d), 0) >= 5) return 0
  const gift = need - b.coins
  b.coins = need
  return gift
}

/** Anything that is not a bistro at all counts as one not bought yet; a damaged one is repaired field by field. */
export function readBistro(raw: any): BistroSave | null {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return null
  const b = newBistro()
  b.coins = int(raw.coins, 0)
  b.shifts = int(raw.shifts, 0)
  for (const i of BISTRO_STOCK_IDS) b.stock[i] = int(raw.stock?.[i], 0)
  if (Array.isArray(raw.recipes)) b.recipes = DISH_IDS.filter(d => b.recipes.includes(d) || raw.recipes.includes(d))
  for (const d of DISH_IDS) b.stars[d] = readMastery(raw.stars?.[d])
  for (const u of BISTRO_UPGRADE_IDS) b.upgrades[u] = int(raw.upgrades?.[u], 0, BISTRO_UPGRADES[u].length)
  return b
}
