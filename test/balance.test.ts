/** Plays the game with a simulated person, to catch balance changes that break the pacing. */
import { expect, it } from 'vitest'
import { MENU_SIZE, RECIPE_IDS, RECIPES, TIER, UPGRADE_IDS } from '../src/game/content'
import { buyPortions, buyRecipe, buyUpgrade, menuOf, newSave, portionCost, portions, rescue, upgradePrice, type Save } from '../src/game/save'
import { Shift } from '../src/game/shift'
import { seeded } from './seeded'

/** `clickDelay` = seconds between decisions; a beginner needs about 1.4, a practised player 0.8. */
function playShift(save: Save, clickDelay: number, seed: number) {
  const rng = seeded(seed)
  const s = new Shift(save, rng)
  let wait = 0
  for (let t = 0; t < 300 && !s.over; t += 0.05) {
    s.tick(0.05)
    s.drain()
    wait -= 0.05
    if (wait > 0) continue
    wait = clickDelay * (0.7 + rng() * 0.6)
    if (s.table) {
      const wrong = rng() < 0.06
      const next = RECIPES[s.table.recipe].steps[s.table.picked.length]
      const steps = RECIPES[s.table.recipe].steps
      const it = s.table.items.find(i => !i.picked && (wrong ? !steps.includes(i.item) : i.item === next))
      if (it) s.pick(it.id)
      continue
    }
    if (s.queue.length) continue
    const wanted = s.plates.find(p => s.orders.some(o => o.recipe === p.recipe))
    if (s.carrying.length) s.send(s.orders.some(o => o.recipe === s.carrying[0].recipe) ? { kind: 'pass' } : { kind: 'bin' })
    else if (wanted) { s.send({ kind: 'plate', id: wanted.id }); s.send({ kind: 'pass' }) }
    else {
      const o = [...s.orders].sort((a, b) => a.patience - b.patience).find(o => portions(save, o.recipe) > 0)
      if (o) s.send({ kind: 'table', recipe: o.recipe })
    }
  }
  return s.stats
}

function restock(save: Save) {
  rescue(save)
  const menu = menuOf(save), target = Math.ceil(14 / menu.length) + 1
  for (const r of menu) while (portions(save, r) < target && buyPortions(save, r, 1));
}

it.each([['beginner', 1.4], ['practised', 0.8]] as const)('paces a %s player', (name, delay) => {
  const save = newSave()
  const log: string[] = []
  let allRecipesAt = 0
  const first = { served: 0, lost: 0 }
  for (let n = 1; n <= 25; n++) {
    restock(save)
    const before = save.coins
    const st = playShift(save, delay, n * 97)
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
