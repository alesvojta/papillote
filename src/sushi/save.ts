/**
 * What the sushi bar Kolem dokola has of its own. The player's name, look and records are not here,
 * and nothing here reaches the purse of another venue.
 */
import { int } from '../game/int'
import {
  FIRST_KINDS, KINDS, rollNeeds, START, SUSHI_STOCK_IDS, SUSHI_UPGRADE_IDS, SUSHI_UPGRADES, UPGRADE_STEP,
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
