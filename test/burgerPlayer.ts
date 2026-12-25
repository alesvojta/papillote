/** A simulated person in the burger bar, alone or in a pair: plays a shift and spends the coins. */
import { COOKS, MENU_SIZE, RECIPE_IDS, RECIPES, TIER, UPGRADE_IDS, type RecipeId } from '../src/game/content'
import { DUO } from '../src/game/movement'
import { buyPortions, buyRecipe, buyUpgrade, hireCook, menuOf, portionCost, portions, rescue, upgradePrice, type Burgers } from '../src/game/save'
import { Shift } from '../src/game/shift'
import { seeded } from './seeded'

/** `clickDelay` = seconds between decisions; a beginner needs about 1.4, a practised player 0.8. */
export function playShift(save: Burgers, clickDelay: number, seed: number, players: number, watch = (_: Shift) => {}) {
  const rng = seeded(seed)
  const s = new Shift(save, rng, players > 1 ? { stands: DUO } : {})
  const wait = s.players.map(() => 0)
  for (let t = 0; t < 300 && !s.over; t += 0.05) {
    s.tick(0.05)
    s.drain()
    watch(s)
    s.players.forEach((_, who) => {
      wait[who] -= 0.05
      if (wait[who] > 0) return
      wait[who] = clickDelay * (0.7 + rng() * 0.6)
      decide(s, who, rng)
    })
  }
  return s.stats
}
function decide(s: Shift, who: number, rng: () => number) {
  const me = s.players[who], others = s.players.filter(p => p !== me)
  if (me.table) {
    const wrong = rng() < 0.06
    const { steps } = RECIPES[me.table.recipe], next = steps[me.table.picked.length]
    const it = me.table.items.find(i => !i.picked && (wrong ? !steps.includes(i.item) : i.item === next))
    if (it) s.pick(it.id, who)
    return
  }
  if (me.queue.length) return
  const wanted = s.plates.find(p => s.orders.some(o => o.recipe === p.recipe) && !others.some(x => x.queue.some(q => q.kind === 'plate' && q.id === p.id)))
  if (me.carrying.length) s.send(s.orders.some(o => o.recipe === me.carrying[0].recipe) ? { kind: 'pass' } : { kind: 'bin' }, who)
  else if (wanted) { s.send({ kind: 'plate', id: wanted.id }, who); s.send({ kind: 'pass' }, who) }
  else {
    const o = [...s.orders].sort((a, b) => a.patience - b.patience).find(o => portions(s.save, o.recipe) > 0 && !s.cooks.some(c => c.dish?.order === o.id)
      && !others.some(x => x.table?.order === o.id || x.queue.some(q => q.kind === 'table' && q.order === o.id)))
    if (o) s.send({ kind: 'table', recipe: o.recipe, order: o.id }, who)
  }
}

/** What the person buys before a shift. */
export function restock(save: Burgers, players: number) {
  rescue(save)
  const menu = menuOf(save), target = Math.ceil(14 * players / COOKS.gap[save.cooks.length] / menu.length) + 1
  for (const r of menu) while (portions(save, r) < target && buyPortions(save, r, 1));
}

/** What the person learns, hires and buys after a shift, and which recipes and tiers they choose for the next one. */
export function spend(save: Burgers, players = 1) {
  const reserve = 60
  for (const r of RECIPE_IDS) save.recipes[r].tier = save.recipes[r].unlocked
  for (const r of RECIPE_IDS) if (save.coins - RECIPES[r].cost > reserve) buyRecipe(save, r)
  // Offers whatever pays best.
  const worth = (r: RecipeId) => RECIPES[r].price * TIER[save.recipes[r].tier].pay - portionCost(r)
  const best = RECIPE_IDS.filter(r => save.recipes[r].owned).sort((a, b) => worth(b) - worth(a)).slice(0, MENU_SIZE)
  for (const r of RECIPE_IDS) save.recipes[r].onMenu = best.includes(r)
  const learned = RECIPE_IDS.every(r => save.recipes[r].owned), hired = players === 1 && learned && hireCook(save)
  for (const u of UPGRADE_IDS) { const p = upgradePrice(save, u); if (p && save.coins - p > reserve) buyUpgrade(save, u) }
  return { learned, hired }
}
