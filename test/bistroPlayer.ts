/** A simulated person in the bistro: plays a shift and spends the coins. */
import { BISTRO_TIER, BISTRO_UPGRADE_IDS, DISH_IDS, DISHES, uses, type DishId } from '../src/bistro/content'
import type { Tier } from '../src/game/content'
import { bistroUpgradePrice, buyBistroUpgrade, buyDishPortions, dishPortions, emergencyCost, learnDish, rescueBistro, type BistroSave } from '../src/bistro/save'
import { BistroShift, doneness } from '../src/bistro/shift'
import { seeded } from './seeded'

/** Share of wrong picks at each tier, and how many times longer one pick takes there. */
const WRONG = { 1: 0.06, 2: 0.08, 3: 0.1, 4: 0.12 }, SLOWER = { 1: 1, 2: 1.05, 3: 1.15, 4: 1.25 }

/** `delay` = seconds between clicks: a beginner about 1.4, a practised player 0.8. */
export function playIn(save: BistroSave, delay: number, seed: number) {
  const rng = seeded(seed), s = new BistroShift(save, rng)
  let wait = 0, idle = 0, open = 0
  for (let t = 0; t < 400 && !s.over; t += 0.05) {
    s.tick(0.05)
    s.drain()
    open += 0.05
    wait -= 0.05
    if (wait > 0) continue
    const slower = s.packing ? SLOWER[s.packing.tier] : 1, acted = act(s, rng)
    if (acted) wait = delay * slower * (0.7 + rng() * 0.6)
    else idle += 0.05
  }
  return { ...s.stats, idle: idle / open }
}
function act(s: BistroShift, rng: () => number): boolean {
  const done = s.oven.findIndex(p => p && doneness(p) !== 'raw')
  if (done >= 0 && s.pass.includes(null)) { s.takeOut(done); return true }
  if (!s.calls.length && s.parties.some(p => s.ready(p) && p.wishes.some(w => s.placeOf(w) === 'pass'))) { s.call(); return true }
  if (!s.pass.includes(null) && !s.calls.length && !s.rene.carrying.length) { s.call(); return true }
  if (s.packing?.missing.length) {
    if (s.purse >= emergencyCost(s.packing.missing)) s.buyMissing()
    else s.stopPacking()
    return true
  }
  if (s.packing) {
    const { dish, picked, tier } = s.packing, wrong = rng() < WRONG[tier], next = BISTRO_TIER[tier].ordered ? DISHES[dish].steps[picked.length] : null
    const it = s.packing.items.find(i => !i.picked && (next ? i.item === next : uses(dish, i.item)) !== wrong)
    if (it) s.pick(it.id)
    return true
  }
  if (s.board) return false
  const next = [...s.parties].filter(p => p.eating === null).sort((a, b) => a.patience - b.patience)
    .flatMap(p => [...p.wishes].sort((a, b) => DISHES[b.dish].bake - DISHES[a.dish].bake)).find(w => s.placeOf(w) === 'wanted' && s.purse >= emergencyCost(DISHES[w.dish].steps.filter(i => !s.stock[i])))
  if (next) s.want(next.id)
  return !!next
}

/** Portions of one dish worth having for a shift. */
const enough = (b: BistroSave, d: DishId) => d === 'pear' ? 10 : Math.ceil(28 / b.recipes.filter(x => x !== 'pear').length) + 1
/** What the person buys before a shift. Returns the gift from the neighbour. */
export function restock(b: BistroSave) {
  const gift = rescueBistro(b)
  for (let more = true; more;) more = b.recipes.map(d => dishPortions(b.stock, d) < enough(b, d) && buyDishPortions(b, d, 1)).some(x => x)
  return gift
}
/** Learns and buys after a shift, the cheapest things first, and cooks at the highest tier the person can manage, `most`. */
export function spend(b: BistroSave, most: Tier = 4) {
  for (const d of DISH_IDS) b.stars[d].tier = Math.min(most, b.stars[d].unlocked) as Tier
  const bought: string[] = []
  const offers = [...DISH_IDS.filter(d => !b.recipes.includes(d)).map(d => [d, DISHES[d].cost, () => learnDish(b, d)] as const),
    ...BISTRO_UPGRADE_IDS.map(u => [u, bistroUpgradePrice(b, u) ?? Infinity, () => buyBistroUpgrade(b, u)] as const)].sort((x, y) => x[1] - y[1])
  for (const [what, price, buy] of offers) if (b.coins - price > 200 && buy()) bought.push(what)
  return bought
}
/** Everything learned and bought. */
export const isGrown = (b: BistroSave) => b.recipes.length === DISH_IDS.length && BISTRO_UPGRADE_IDS.every(u => bistroUpgradePrice(b, u) === null)
