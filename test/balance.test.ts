/** Plays the game with a simulated person, to catch balance changes that break the pacing. */
import { expect, it } from 'vitest'
import { MENU_SIZE, RECIPE_IDS, RECIPES, TIER, UPGRADE_IDS } from '../src/game/content'
import { buyPortions, buyRecipe, buyUpgrade, menuOf, newSave, newSharedSave, portionCost, portions, rescue, upgradePrice, type Save } from '../src/game/save'
import { DUO } from '../src/game/movement'
import { Shift } from '../src/game/shift'
import { seeded } from './seeded'

/** `clickDelay` = seconds between decisions; a beginner needs about 1.4, a practised player 0.8. */
function playShift(save: Save, clickDelay: number, seed: number, players: number) {
  const rng = seeded(seed)
  const s = new Shift(save, rng, players > 1 ? { stands: DUO } : {})
  const wait = s.players.map(() => 0)
  for (let t = 0; t < 300 && !s.over; t += 0.05) {
    s.tick(0.05)
    s.drain()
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
    const o = [...s.orders].sort((a, b) => a.patience - b.patience).find(o => portions(s.save, o.recipe) > 0
      && !others.some(x => x.table?.order === o.id || x.queue.some(q => q.kind === 'table' && q.order === o.id)))
    if (o) s.send({ kind: 'table', recipe: o.recipe, order: o.id }, who)
  }
}

function restock(save: Save, players: number) {
  rescue(save)
  const menu = menuOf(save), target = Math.ceil(14 * players / menu.length) + 1
  for (const r of menu) while (portions(save, r) < target && buyPortions(save, r, 1));
}

it.each([
  ['beginner', 1.4, 1], ['practised player', 0.8, 1], ['pair of beginners', 1.4, 2], ['practised pair', 0.8, 2],
] as const)('paces a %s', (name, delay, players) => {
  const save = players > 1 ? newSharedSave() : newSave()
  const log: string[] = []
  let allRecipesAt = 0
  const first = { served: 0, lost: 0 }
  for (let n = 1; n <= 25; n++) {
    restock(save, players)
    const before = save.coins
    const st = playShift(save, delay, n * 97, players)
    if (n === 1) Object.assign(first, st)
    for (const r of RECIPE_IDS) save.recipes[r].tier = save.recipes[r].unlocked
    log.push(`${n}: served ${st.served} lost ${st.lost} ruined ${st.ruined} earned ${st.earned} (bonus ${st.bonus}) coins ${before}→${save.coins}`)
    const reserve = 60
    for (const r of RECIPE_IDS) if (save.coins - RECIPES[r].cost > reserve) buyRecipe(save, r)
    // Offers whatever pays best.
    const worth = (r: typeof RECIPE_IDS[number]) => RECIPES[r].price * TIER[save.recipes[r].tier].pay - portionCost(r)
    const best = RECIPE_IDS.filter(r => save.recipes[r].owned).sort((a, b) => worth(b) - worth(a)).slice(0, MENU_SIZE)
    for (const r of RECIPE_IDS) save.recipes[r].onMenu = best.includes(r)
    if (!allRecipesAt && RECIPE_IDS.every(r => save.recipes[r].owned)) allRecipesAt = n
    for (const u of UPGRADE_IDS) { const p = upgradePrice(save, u); if (p && save.coins - p > reserve) buyUpgrade(save, u) }
  }
  console.log(name, '\n' + log.join('\n'), '\nall recipes after shift', allRecipesAt, JSON.stringify(save.upgrades))
  expect(first.served).toBeGreaterThanOrEqual(6)
  expect(allRecipesAt).toBeGreaterThanOrEqual(7)
  expect(allRecipesAt).toBeLessThanOrEqual(18)
})
