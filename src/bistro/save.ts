/**
 * What the bistro U Reného has of its own. The player's name, look and records are not here,
 * and nothing here reaches the burger bar's purse.
 */
import { int } from '../game/int'
import {
  BISTRO_STOCK_IDS, BISTRO_UPGRADE_IDS, BISTRO_UPGRADES, DESSERT, DISH_IDS, DISHES, FIRST_DISHES, START,
  type BistroStockId, type BistroUpgradeId, type DishId, type Setup,
} from './content'

export interface BistroSave {
  coins: number
  shifts: number
  stock: Record<BistroStockId, number>
  /** Dishes learned. */
  recipes: DishId[]
  upgrades: Record<BistroUpgradeId, number>
}

export function newBistro(): BistroSave {
  const stock = Object.fromEntries(BISTRO_STOCK_IDS.map(i => [i, 0])) as BistroSave['stock']
  for (const d of FIRST_DISHES) for (const i of DISHES[d].steps) stock[i] += 5
  return { coins: 30, shifts: 0, stock, recipes: [...FIRST_DISHES], upgrades: { table: 0, oven: 0, pass: 0, tray: 0 } }
}

/** With everything learned and bought, for trying out and for tests. */
export function grownBistro(): BistroSave {
  const b = newBistro()
  b.recipes = [...DISH_IDS]
  for (const u of BISTRO_UPGRADE_IDS) b.upgrades[u] = BISTRO_UPGRADES[u].levels
  return b
}

/** How the bistro looks and works after everything bought so far. */
export function setupOf({ recipes, upgrades }: BistroSave): Setup {
  return {
    tables: START.tables + upgrades.table, oven: START.oven + upgrades.oven, pass: START.pass + upgrades.pass, hands: START.hands + upgrades.tray,
    mains: recipes.filter(d => d !== DESSERT), dessert: recipes.includes(DESSERT) ? DESSERT : null,
  }
}

/** Anything that is not a bistro at all counts as one not bought yet; a damaged one is repaired field by field. */
export function readBistro(raw: any): BistroSave | null {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return null
  const b = newBistro()
  b.coins = int(raw.coins, 0)
  b.shifts = int(raw.shifts, 0)
  for (const i of BISTRO_STOCK_IDS) b.stock[i] = int(raw.stock?.[i], 0)
  if (Array.isArray(raw.recipes)) b.recipes = DISH_IDS.filter(d => b.recipes.includes(d) || raw.recipes.includes(d))
  for (const u of BISTRO_UPGRADE_IDS) b.upgrades[u] = int(raw.upgrades?.[u], 0, BISTRO_UPGRADES[u].levels)
  return b
}
