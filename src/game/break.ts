/**
 * What can be done during a break, as plain data, so that a click in one browser can be
 * repeated in the other one.
 */
import { POWERUPS, RECIPES, RECORDS, STOCK_PRICE, TIERS, UPGRADES, type PowerupId, type RecipeId, type RecordId, type StockId, type Tier, type UpgradeId } from './content'
import {
  assignCook, buyPortions, buyPowerup, buyRecipe, buyRecord, buyStock, buyUpgrade, chooseRecord, chooseTier, hireCook, hireWaiter, menuOf, portions, rescue, setWaiter, toggleLoadout, toggleMenu, type Save,
} from './save'

/** Portions bought at once. */
export const PACK = 5

export type SharedAction =
  | { do: 'stock'; stock: StockId; count: number }
  | { do: 'portions' | 'recipe' | 'menu'; recipe: RecipeId }
  | { do: 'powerup' | 'loadout'; power: PowerupId }
  | { do: 'upgrade'; upgrade: UpgradeId }
  | { do: 'record'; record: RecordId }
  | { do: 'play'; record: RecordId | 'mix' }
  | { do: 'tier'; recipe: RecipeId; tier: Tier }
/** The staff stands in for a second player, so a game for two has none. */
export type SoloAction = { do: 'hire' | 'hireWaiter' } | { do: 'waiter'; waiter: 'working' | 'off' } | { do: 'assign'; cook: number; recipe: RecipeId | null }
export type BreakAction = SharedAction | SoloAction
const SOLO_ONLY: BreakAction['do'][] = ['hire', 'assign', 'hireWaiter', 'waiter'] satisfies SoloAction['do'][]
export const isShared = (a: BreakAction): a is SharedAction => !SOLO_ONLY.includes(a.do)

export type Tiers = Partial<Record<RecipeId, Tier>>

const has = <T extends object>(o: T, k: unknown): k is keyof T => typeof k === 'string' && Object.hasOwn(o, k)

/** Rebuilds an action from a button or from the other browser, or refuses it. */
export function readAction(x: any): BreakAction | null {
  switch (x?.do) {
    case 'stock': return has(STOCK_PRICE, x.stock) && [1, PACK].includes(x.count) ? { do: 'stock', stock: x.stock, count: x.count } : null
    case 'portions': case 'recipe': case 'menu': return has(RECIPES, x.recipe) ? { do: x.do, recipe: x.recipe } : null
    case 'powerup': case 'loadout': return has(POWERUPS, x.power) ? { do: x.do, power: x.power } : null
    case 'upgrade': return has(UPGRADES, x.upgrade) ? { do: 'upgrade', upgrade: x.upgrade } : null
    case 'record': return has(RECORDS, x.record) ? { do: 'record', record: x.record } : null
    case 'play': return x.record === 'mix' || has(RECORDS, x.record) ? { do: 'play', record: x.record } : null
    case 'tier': return has(RECIPES, x.recipe) && TIERS.includes(x.tier) ? { do: 'tier', recipe: x.recipe, tier: x.tier } : null
    case 'hire': case 'hireWaiter': return { do: x.do }
    case 'waiter': return x.waiter === 'working' || x.waiter === 'off' ? { do: 'waiter', waiter: x.waiter } : null
    case 'assign': return Number.isInteger(x.cook) && (x.recipe === 'off' || has(RECIPES, x.recipe)) ? { do: 'assign', cook: x.cook, recipe: x.recipe === 'off' ? null : x.recipe } : null
    default: return null
  }
}

/** Returns whether it happened. With `tiers` the choice of a tier is one player's own. */
export function applyAction(s: Save, a: BreakAction, tiers?: Tiers): boolean {
  switch (a.do) {
    case 'stock': return buyStock(s, a.stock, a.count)
    case 'portions': return buyPortions(s, a.recipe, PACK)
    case 'recipe': return buyRecipe(s, a.recipe)
    case 'menu': return toggleMenu(s, a.recipe)
    case 'powerup': return buyPowerup(s, a.power)
    case 'loadout': return toggleLoadout(s, a.power)
    case 'upgrade': return buyUpgrade(s, a.upgrade)
    case 'record': return buyRecord(s, a.record)
    case 'play': return chooseRecord(s, a.record)
    case 'hire': return hireCook(s)
    case 'hireWaiter': return hireWaiter(s)
    case 'waiter': return setWaiter(s, a.waiter)
    case 'assign': return assignCook(s, a.cook, a.recipe)
    case 'tier':
      if (!tiers) return chooseTier(s, a.recipe, a.tier)
      if (!s.recipes[a.recipe].owned || a.tier > s.recipes[a.recipe].unlocked) return false
      tiers[a.recipe] = a.tier
      return true
  }
}

/** There is something to cook. */
export const canOpen = (s: Save) => menuOf(s).some(r => portions(s, r) > 0)

/** Everything a screen needs from a break, whether one or two players share it. */
export interface BreakSource {
  readonly save: Save
  tier(r: RecipeId): Tier
  act(a: BreakAction): boolean
}

export class SoloBreak implements BreakSource {
  /** Coins given to a player who could not go on. */
  readonly gift: number
  constructor(readonly save: Save, private onChange: () => void) {
    this.gift = rescue(save)
    if (this.gift) onChange()
  }
  tier(r: RecipeId) { return this.save.recipes[r].tier }
  act(a: BreakAction) {
    const ok = applyAction(this.save, a)
    if (ok) this.onChange()
    return ok
  }
}
