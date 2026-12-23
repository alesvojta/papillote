import { expect, it } from 'vitest'
import { DISHES, PACE, uses } from '../src/bistro/content'
import { grownBistro, newBistro, setupOf } from '../src/bistro/save'
import { BistroShift, doneness, type Party } from '../src/bistro/shift'
import { seeded } from './seeded'

const BISTROS = { start: newBistro, grown: grownBistro }
type SetupId = keyof typeof BISTROS

const run = (s: BistroShift, seconds: number) => { for (let t = 0; t < seconds; t += 0.05) s.tick(0.05) }
/** Packs one dish without a mistake. */
function pack(s: BistroShift, wish: number) {
  s.want(wish)
  while (s.packing?.wish === wish) s.pick(s.packing.items.find(i => !i.picked && uses(s.packing!.dish, i.item))!.id)
}
/** A shift whose first party has the wanted number of guests. */
function withParty(size: number, setup: SetupId = 'start'): [BistroShift, Party] {
  for (let seed = 1; ; seed++) {
    const s = new BistroShift(BISTROS[setup](), seeded(seed))
    run(s, 1.2)
    if (s.parties[0]?.wishes.length === size) return [s, s.parties[0]]
  }
}
const takeAll = (s: BistroShift) => s.oven.forEach((p, i) => { if (p && doneness(p) !== 'raw') s.takeOut(i) })

it('a whole table served at once pays the golden bonus when it leaves', () => {
  const [s, party] = withParty(2)
  for (const w of party.wishes) pack(s, w.id)
  run(s, 11.2)
  takeAll(s)
  expect(s.ready(party)).toBe(true)
  s.call()
  run(s, 6)
  const sum = party.wishes.reduce((n, w) => n + DISHES[w.dish].price, 0)
  expect(party.bill).toBe(Math.round(sum * 1.3))
  expect(s.coins).toBe(0)
  run(s, PACE.eat)
  expect(s.coins).toBeGreaterThanOrEqual(party.bill)
})
it('serving in parts calms the guests but loses the bonus', () => {
  const [s, party] = withParty(2)
  pack(s, party.wishes[0].id)
  run(s, 12)
  takeAll(s)
  s.call(party.table)
  const before = party.patience
  run(s, 6)
  expect(party.patience).toBeGreaterThan(before)
  expect([party.gold, party.eating]).toEqual([0, null])
})
it('a parcel forgotten in the oven dries out and pays less', () => {
  const [s, party] = withParty(1)
  const { dish, id } = party.wishes[0]
  pack(s, id)
  s.takeOut(0)
  expect(s.oven[0]).not.toBeNull()
  run(s, DISHES[dish].bake + PACE.juicy + 0.2)
  takeAll(s)
  s.call()
  run(s, 6)
  expect(party.bill).toBeLessThanOrEqual(Math.round(DISHES[dish].price * PACE.dryPay * 1.3))
})
it('a dish whose guests left goes to the next ones who order it, or to the bin', () => {
  const [s, party] = withParty(1)
  pack(s, party.wishes[0].id)
  party.patience = 0.01
  run(s, 0.1)
  expect(s.parties).not.toContain(party)
  s.parties = []
  s.oven[0]!.wish = null
  s.oven[0]!.baked = 12
  s.takeOut(0)
  s.tapPlate(0)
  expect(s.pass[0]).toBeNull()
})

/** `delay` = seconds between clicks: a beginner about 1.4, a practised player 0.8. */
function play(setup: SetupId, delay: number, seed: number) {
  const rng = seeded(seed), s = new BistroShift(BISTROS[setup](), rng)
  let wait = 0, idle = 0, open = 0
  for (let t = 0; t < 400 && !s.over; t += 0.05) {
    s.tick(0.05)
    s.drain()
    if (!s.closing) open += 0.05
    wait -= 0.05
    if (wait > 0) continue
    const acted = act(s, rng)
    if (acted) wait = delay * (0.7 + rng() * 0.6)
    else if (!s.closing) idle += 0.05
  }
  return { ...s.stats, idle: idle / open }
}
function act(s: BistroShift, rng: () => number): boolean {
  const done = s.oven.findIndex(p => p && doneness(p) !== 'raw')
  if (done >= 0 && s.pass.includes(null)) { s.takeOut(done); return true }
  if (!s.calls.length && s.parties.some(p => s.ready(p) && p.wishes.some(w => s.placeOf(w) === 'pass'))) { s.call(); return true }
  if (!s.pass.includes(null) && !s.calls.length && !s.rene.carrying.length) { s.call(); return true }
  if (s.packing) {
    const { dish } = s.packing, wrong = rng() < 0.06
    const it = s.packing.items.find(i => !i.picked && uses(dish, i.item) !== wrong)
    if (it) s.pick(it.id)
    return true
  }
  if (s.board) return false
  const next = [...s.parties].filter(p => p.eating === null).sort((a, b) => a.patience - b.patience)
    .flatMap(p => [...p.wishes].sort((a, b) => DISHES[b.dish].bake - DISHES[a.dish].bake)).find(w => s.placeOf(w) === 'wanted')
  if (next) s.want(next.id)
  return !!next
}
it.each([['start', 1.4], ['start', 0.8], ['grown', 1.4], ['grown', 0.8]] as const)('paces %s with %s s between clicks', (setup, delay) => {
  const runs = Array.from({ length: 40 }, (_, i) => play(setup, delay, i * 97 + 1))
  const avg = (k: keyof (typeof runs)[number]) => runs.reduce((n, r) => n + r[k], 0) / runs.length
  const a = Object.fromEntries((Object.keys(runs[0]) as (keyof (typeof runs)[number])[]).map(k => [k, Number(avg(k).toFixed(2))]))
  console.log(setup, delay, JSON.stringify(a))
  expect(a.lost).toBeLessThan(a.guests * 0.25)
  expect(a.idle).toBeLessThan(0.45)
})

it('grows from two tables to three with everything bought', () => {
  expect(setupOf(newBistro())).toEqual({ tables: 2, oven: 3, pass: 3, hands: 2, mains: ['salmon', 'vegetables'], dessert: null })
  expect(setupOf(grownBistro())).toEqual({ tables: 3, oven: 4, pass: 4, hands: 3, mains: ['salmon', 'vegetables', 'chicken'], dessert: 'pear' })
})
