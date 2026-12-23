import {
  PACE, portionOf, POWER, POWERUP_IDS, POWERUPS, RECIPE_IDS, RECIPES, STOCK_IDS, STOCK_PRICE, TIER, UPGRADE_IDS, UPGRADES,
  type PowerupId, type RecipeId, type StockId, type Tier, type UpgradeId,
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
/** How the player character looks: an index into each list of options. */
export interface Look { skin: number; hair: number; cut: number; scarf: number; shirt: number }
export interface Save {
  version: 3
  name: string
  look: Look
  coins: number
  shifts: number
  stock: Record<StockId, number>
  recipes: Record<RecipeId, RecipeProgress>
  upgrades: Record<UpgradeId, number>
  powerups: Record<PowerupId, number>
  /** Kinds taken to the next shift; the position is the key that uses it. */
  loadout: PowerupId[]
}

export function newSave(): Save {
  const stock = Object.fromEntries(STOCK_IDS.map(s => [s, 0])) as Save['stock']
  for (const r of ['burger', 'fries'] as const) for (const s of portionOf(r)) stock[s] += 5
  return {
    version: 3, name: '', look: { skin: 0, hair: 0, cut: 0, scarf: 0, shirt: 0 }, coins: 30, shifts: 0, stock,
    recipes: Object.fromEntries(RECIPE_IDS.map(r => {
      const owned = RECIPES[r].cost === 0
      return [r, { owned, onMenu: owned, tier: 1, unlocked: 1, progress: 0 }]
    })) as Save['recipes'],
    upgrades: { boots: 0, tray: 0, clock: 0, stools: 0, seat: 0 },
    // One of each to try out.
    powerups: { espresso: 1, pretzels: 1, broom: 0, bell: 0 },
    loadout: ['espresso', 'pretzels'],
  }
}

// ---- Derived numbers

export const menuOf = (s: Save) => RECIPE_IDS.filter(r => s.recipes[r].owned && s.recipes[r].onMenu)
export const portions = (s: Save, r: RecipeId) => Math.min(...portionOf(r).map(i => s.stock[i]))
/** Stars earned across all known recipes. */
export const starCount = (s: Save) => RECIPE_IDS.reduce((n, r) => n + (s.recipes[r].owned ? s.recipes[r].unlocked : 0), 0)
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
export function buyPowerup(s: Save, p: PowerupId): boolean {
  if (s.powerups[p] >= POWER.pieces || !pay(s, POWERUPS[p].price)) return false
  s.powerups[p]++
  if (!s.loadout.includes(p) && s.loadout.length < POWER.kinds) s.loadout.push(p)
  return true
}
/** Takes a kind to the next shift or leaves it home. A new one replaces the oldest choice. */
export function toggleLoadout(s: Save, p: PowerupId): boolean {
  if (s.loadout.includes(p)) s.loadout = s.loadout.filter(x => x !== p)
  else s.loadout = [...s.loadout, p].slice(-POWER.kinds)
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

/** Version 2 briefly used Czech crowns, about 14 to a coin. */
const CROWNS_PER_COIN = 14

/** A whole number within bounds, whatever the file contained. */
function int(value: unknown, fallback: number, max = 1e9, min = 0): number {
  return typeof value === 'number' && Number.isFinite(value) ? Math.min(max, Math.max(min, Math.floor(value))) : fallback
}

/** Reads a save field by field, since it may come from an older version or an imported file. */
export function parseSave(json: string | null): Save | null {
  if (!json) return null
  try {
    const raw = JSON.parse(json)
    if (![1, 2, 3].includes(raw?.version) || typeof raw.coins !== 'number') return null
    const s = newSave()
    s.name = typeof raw.name === 'string' ? raw.name.slice(0, 14) : ''
    s.coins = int(raw.version === 2 ? Math.round(raw.coins / CROWNS_PER_COIN) : raw.coins, 0)
    s.shifts = int(raw.shifts, 0)
    for (const k of Object.keys(s.look) as (keyof Look)[]) s.look[k] = int(raw.look?.[k], 0, 20)
    for (const i of STOCK_IDS) s.stock[i] = int(raw.stock?.[i], 0)
    for (const u of UPGRADE_IDS) s.upgrades[u] = int(raw.upgrades?.[u], 0, UPGRADES[u].length)
    for (const p of POWERUP_IDS) s.powerups[p] = int(raw.powerups?.[p], s.powerups[p], POWER.pieces)
    if (Array.isArray(raw.loadout)) s.loadout = POWERUP_IDS.filter(p => raw.loadout.includes(p)).sort((a, b) => raw.loadout.indexOf(a) - raw.loadout.indexOf(b)).slice(0, POWER.kinds)
    for (const r of RECIPE_IDS) {
      const p = s.recipes[r], q = raw.recipes?.[r]
      if (!q) continue
      p.owned = p.owned || q.owned === true
      p.onMenu = p.owned && q.onMenu === true
      p.unlocked = int(q.unlocked, 1, 4, 1) as Tier
      p.tier = int(q.tier, 1, p.unlocked, 1) as Tier
      p.progress = int(q.progress, 0)
    }
    if (menuOf(s).length === 0) s.recipes.burger.onMenu = true
    return s
  } catch {
    return null
  }
}
