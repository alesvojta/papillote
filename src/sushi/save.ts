/**
 * What the sushi bar Kolem dokola has of its own. The player's name, look and records are not here,
 * and nothing here reaches the purse of another venue.
 */
import { int } from '../game/int'
import {
  FIRST_KINDS, KINDS, PACE, rollNeeds, START, SUSHI_STOCK_IDS, SUSHI_STOCK_PRICE, SUSHI_UPGRADE_IDS, SUSHI_UPGRADES, UPGRADE_STEP,
  type Kind, type Setup, type SushiStockId, type SushiUpgradeId,
} from './content'

export interface SushiSave {
  coins: number
  shifts: number
  stock: Record<SushiStockId, number>
  /** Rolls learned. */
  kinds: Kind[]
  upgrades: Record<SushiUpgradeId, number>
}

export function newSushi(): SushiSave {
  const stock = Object.fromEntries(SUSHI_STOCK_IDS.map(i => [i, 0])) as SushiSave['stock']
  for (const k of FIRST_KINDS) for (const i of rollNeeds(k)) stock[i] += 10
  return { coins: 30, shifts: 0, stock, kinds: [...FIRST_KINDS], upgrades: { belt: 0, stools: 0, covers: 0, knife: 0 } }
}

/** With everything learned and bought, for trying out and for tests. */
export function grownSushi(): SushiSave {
  const s = newSushi()
  s.kinds = [...KINDS]
  for (const i of SUSHI_STOCK_IDS) s.stock[i] = KINDS.includes(i as Kind) ? 10 : 10 * KINDS.length
  for (const u of SUSHI_UPGRADE_IDS) s.upgrades[u] = SUSHI_UPGRADES[u].length
  return s
}

/** How the sushi bar works after everything bought so far. */
export function setupOf({ kinds, upgrades }: SushiSave): Setup {
  const more = (u: SushiUpgradeId) => upgrades[u] * UPGRADE_STEP[u]
  return {
    kinds: [...kinds], seats: START.seats + more('stools'), places: START.places + more('belt'),
    laps: START.laps + more('covers'), tolerance: START.tolerance + more('knife'),
  }
}

// ---- Derived numbers

const costOf = (items: SushiStockId[]) => items.reduce((sum, i) => sum + SUSHI_STOCK_PRICE[i], 0)
/** How many rolls of this kind there are ingredients for. */
export const rollsLeft = (stock: SushiSave['stock'], k: Kind) => Math.min(...rollNeeds(k).map(i => stock[i]))
export const rollCost = (k: Kind) => costOf(rollNeeds(k))
export const missingFor = (stock: SushiSave['stock'], k: Kind) => rollNeeds(k).filter(i => !stock[i])
/** What buying the missing ingredients in the middle of a shift costs. */
export const emergencyCost = (items: SushiStockId[]) => costOf(items) * PACE.emergencyMarkup

// ---- What can be done between shifts

export function buyRolls(s: SushiSave, k: Kind, count: number): boolean {
  const price = rollCost(k) * count
  if (!s.kinds.includes(k) || s.coins < price) return false
  s.coins -= price
  for (const i of rollNeeds(k)) s.stock[i] += count
  return true
}
/** Tops the coins up to a few rolls of both first kinds, so nobody gets stuck. Returns the gift. */
export function rescueSushi(s: SushiSave): number {
  const few = 4, need = FIRST_KINDS.reduce((sum, k) => sum + rollCost(k), 0) * few
  // Rice and seaweed are shared, so the rolls of single kinds cannot be simply added up.
  const rolls = Math.min(s.stock.rice, s.stock.nori, s.kinds.reduce((n, k) => n + s.stock[k], 0))
  if (s.coins >= need || rolls >= few) return 0
  const gift = need - s.coins
  s.coins = need
  return gift
}

/** Anything that is not a sushi bar at all counts as one not bought yet; a damaged one is repaired field by field. */
export function readSushi(raw: any): SushiSave | null {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return null
  const s = newSushi()
  s.coins = int(raw.coins, 0)
  s.shifts = int(raw.shifts, 0)
  for (const i of SUSHI_STOCK_IDS) s.stock[i] = int(raw.stock?.[i], 0)
  if (Array.isArray(raw.kinds)) s.kinds = KINDS.filter(k => s.kinds.includes(k) || raw.kinds.includes(k))
  for (const u of SUSHI_UPGRADE_IDS) s.upgrades[u] = int(raw.upgrades?.[u], 0, SUSHI_UPGRADES[u].length)
  return s
}
