/**
 * What can be done during a break, as plain data, so that a click in one browser can be
 * repeated in the other one.
 */
import { RECIPES, RECORDS, STOCK_PRICE, TIERS, UPGRADES, type RecipeId, type RecordId, type StockId, type Tier, type UpgradeId } from './content'
import {
  assignCook, buyPortions, buyRecipe, buyStock, buyUpgrade, chooseRecord, chooseTier, hireCook, menuOf, portions, rescue, toggleMenu, type Burgers, type Save,
} from './save'

/** Portions bought at once. */
export const PACK = 5

export type SharedAction =
  | { do: 'stock'; stock: StockId; count: number }
  | { do: 'portions' | 'recipe' | 'menu'; recipe: RecipeId }
  | { do: 'upgrade'; upgrade: UpgradeId }
  | { do: 'play'; record: RecordId | 'mix' }
  | { do: 'tier'; recipe: RecipeId; tier: Tier }
/** Cooks stand in for a second player, so a game for two has none. */
export type SoloAction = { do: 'hire' } | { do: 'assign'; cook: number; recipe: RecipeId | null }
export type BreakAction = SharedAction | SoloAction
export const isShared = (a: BreakAction): a is SharedAction => a.do !== 'hire' && a.do !== 'assign'

export type Tiers = Partial<Record<RecipeId, Tier>>

const has = <T extends object>(o: T, k: unknown): k is keyof T => typeof k === 'string' && Object.hasOwn(o, k)

/** Rebuilds an action from a button or from the other browser, or refuses it. */
export function readAction(x: any): BreakAction | null {
  switch (x?.do) {
    case 'stock': return has(STOCK_PRICE, x.stock) && [1, PACK].includes(x.count) ? { do: 'stock', stock: x.stock, count: x.count } : null
    case 'portions': case 'recipe': case 'menu': return has(RECIPES, x.recipe) ? { do: x.do, recipe: x.recipe } : null
    case 'upgrade': return has(UPGRADES, x.upgrade) ? { do: 'upgrade', upgrade: x.upgrade } : null
    case 'play': return x.record === 'mix' || has(RECORDS, x.record) ? { do: 'play', record: x.record } : null
    case 'tier': return has(RECIPES, x.recipe) && TIERS.includes(x.tier) ? { do: 'tier', recipe: x.recipe, tier: x.tier } : null
    case 'hire': return { do: 'hire' }
    case 'assign': return Number.isInteger(x.cook) && (x.recipe === 'off' || has(RECIPES, x.recipe)) ? { do: 'assign', cook: x.cook, recipe: x.recipe === 'off' ? null : x.recipe } : null
    default: return null
  }
}

/** Returns whether it happened. `records` are those that can play here. With `tiers` the choice of a tier is one player's own. */
export function applyAction(b: Burgers, a: BreakAction, records: readonly RecordId[], tiers?: Tiers): boolean {
  switch (a.do) {
    case 'stock': return buyStock(b, a.stock, a.count)
    case 'portions': return buyPortions(b, a.recipe, PACK)
    case 'recipe': return buyRecipe(b, a.recipe)
    case 'menu': return toggleMenu(b, a.recipe)
    case 'upgrade': return buyUpgrade(b, a.upgrade)
    case 'play': return chooseRecord(records, a.record, b)
    case 'hire': return hireCook(b)
    case 'assign': return assignCook(b, a.cook, a.recipe)
    case 'tier':
      if (!tiers) return chooseTier(b, a.recipe, a.tier)
      if (!b.recipes[a.recipe].owned || a.tier > b.recipes[a.recipe].unlocked) return false
      tiers[a.recipe] = a.tier
      return true
  }
}

/** There is something to cook. */
export const canOpen = (b: Burgers) => menuOf(b).some(r => portions(b, r) > 0)

/** Everything a screen needs from a break, whether one or two players share it. */
export interface BreakSource {
  readonly save: Burgers
  tier(r: RecipeId): Tier
  act(a: BreakAction): boolean
}

export class SoloBreak implements BreakSource {
  /** Coins given to a player who could not go on. */
  readonly gift: number
  constructor(readonly game: Save, private onChange: () => void) {
    this.gift = rescue(this.save)
    if (this.gift) onChange()
  }
  get save() { return this.game.venues.burgers }
  tier(r: RecipeId) { return this.save.recipes[r].tier }
  act(a: BreakAction) {
    const ok = applyAction(this.save, a, this.game.player.records)
    if (ok) this.onChange()
    return ok
  }
}
