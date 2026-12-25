/** Compares sensible rooms in Papillote, so that no change of prices, times or tips makes one of them useless or the only right one. */
import { expect, it } from 'vitest'
import { LAYOUTS, tryLayout, worth, type Stage } from './papilloteLayouts'

/** Set to true to see the numbers. */
const SHOW = false
const play = (stage: Stage, rounds = 1) => Object.fromEntries(Object.entries(LAYOUTS[stage]).map(([name, layout]) => {
  const [beginner, skilled] = (['beginner', 'skilled'] as const).map(who => tryLayout(stage, layout, who, rounds))
  if (SHOW) console.log(`${stage}, ${name} (${worth(layout)} coins)`, [beginner, skilled].map(r => `profit ${r.profit.toFixed(0)}, lost ${r.lost.toFixed(1)}, points ${r.points.toFixed(0)}`).join(' | '))
  return [name, { beginner, skilled }]
}))
type Played = ReturnType<typeof play>
/** Nobody earns less than this share of what the best room earns, and the best one is only a little better than the second. */
function close(rooms: Played, least: number) {
  for (const who of ['beginner', 'skilled'] as const) {
    const profits = Object.values(rooms).map(r => r[who].profit).sort((a, b) => b - a)
    expect(profits.at(-1)! / profits[0], who).toBeGreaterThan(least)
    expect(profits[0] / profits[1], who).toBeLessThan(1.15)
  }
}

it('in the small room every sensible layout works', () => close(play('early'), 0.7), 60_000)

it('in the middle room every sensible layout works, and decoration pays back in reputation', () => {
  const rooms = play('middle', 3)
  close(rooms, 0.7)
  expect(rooms.decorated.beginner.points).toBeGreaterThan(rooms['tables for four'].beginner.points + 15)
}, 60_000)

it('in the big room there are several good layouts', () => {
  const { 'tables for two': small, ...rooms } = play('full')
  close(rooms, 0.7)
  // Only small tables are outgrown by now: bigger parties do not come at all. Still, nobody has to give up.
  for (const who of ['beginner', 'skilled'] as const) expect(small[who].profit / rooms['mixed tables'][who].profit, who).toBeGreaterThan(0.6)
  // An oven and a grill are worth buying, and decoration costs no profit and brings reputation.
  for (const who of ['beginner', 'skilled'] as const) {
    expect(rooms['mixed tables'][who].profit / rooms['only stoves and boards'][who].profit, who).toBeGreaterThan(0.88)
    expect(rooms['mixed tables'][who].profit / rooms['no decoration'][who].profit, who).toBeGreaterThan(0.93)
    expect(rooms['mixed tables'][who].points, who).toBeGreaterThan(rooms['no decoration'][who].points + 15)
    // The player matters in every room.
    for (const [name, r] of Object.entries(rooms)) expect(r.skilled.profit / r.beginner.profit, name).toBeGreaterThan(1.08)
  }
}, 120_000)
