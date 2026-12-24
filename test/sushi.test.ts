import { describe, expect, it } from 'vitest'
import { newMastery } from '../src/game/mastery'
import { beltPoint, KINDS, PACE, ROLL_TIER, ROLLS, START, SUSHI_STOCK_IDS, SUSHI_STOCK_PRICE, SUSHI_UPGRADE_IDS, type Kind } from '../src/sushi/content'
import { buyRolls, buySushiItem, buySushiUpgrade, canOpenSushi, chooseRollTier, grownSushi, learnKind, newSushi, rescueSushi, rollCost, rollsLeft, setupOf, sushiUpgradePrice } from '../src/sushi/save'
import { SushiShift } from '../src/sushi/shift'
import { seeded } from './seeded'
import { play, PLAYERS, STEP } from './sushiPlayer'

/** Set to true to see the numbers. */
const SHOW = false
/** `noCat` = grown, but without the lucky cat, which came after the user's shift. */
type SetupId = 'start' | 'grown' | 'noCat'
/** Enough of everything, so that nothing has to be bought. */
const ample = (setup: SetupId) => {
  const save = setup === 'start' ? newSushi() : grownSushi()
  if (setup === 'noCat') save.upgrades.cat = 0
  for (const i of SUSHI_STOCK_IDS) save.stock[i] = 200
  return save
}
/** The only place where the tests set up a shift. */
const open = (setup: SetupId, seed: number) => new SushiShift(ample(setup), seeded(seed))
const run = (s: SushiShift, seconds: number) => { for (let t = 0; t < seconds; t += STEP) s.tick(STEP) }
/** Cuts the whole roll, precisely or far from every mark. */
function slice(s: SushiShift, kind: Kind, well = true) {
  s.choose(kind)
  while (s.roll) {
    s.tick(STEP)
    const near = Math.min(...s.roll.marks.filter(m => m.cut === null).map(m => Math.abs(m.at - s.roll!.knife)))
    if (s.roll.pause === 0 && (well ? near < 0.01 : near > 0.06 && near < 0.1)) s.cut()
  }
}
const empty = (setup: SetupId = 'start') => {
  const s = open(setup, 1)
  ;(s as unknown as { nextIn: number }).nextIn = 1e9
  return s
}

it('the belt is a closed loop without jumps', () => {
  for (let i = 0; i < 1000; i++) {
    const a = beltPoint(i / 1000), b = beltPoint((i + 1) / 1000)
    expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeLessThan(2)
  }
})
it('one roll makes four plates, and each bad cut one crooked plate', () => {
  const good = empty(), bad = empty()
  slice(good, 'salmon')
  slice(bad, 'salmon', false)
  expect(good.belt.filter(p => p && !p.crooked)).toHaveLength(4)
  expect(bad.belt.filter(p => p?.crooked)).toHaveLength(3)
})
it('a second tap right after a cut does nothing', () => {
  const s = empty()
  s.choose('salmon')
  run(s, 0.5)
  s.cut()
  s.cut()
  expect(s.roll!.marks.filter(m => m.cut !== null)).toHaveLength(1)
})
it('plates nobody takes disappear after three laps', () => {
  const s = empty()
  slice(s, 'cucumber')
  run(s, PACE.lap * 2.5)
  expect(s.belt.filter(p => p?.last)).toHaveLength(4)
  run(s, PACE.lap * 0.8)
  expect(s.belt.filter(Boolean)).toHaveLength(0)
  expect(s.stats.spoiled).toBe(4)
})
it('a plate on its last lap still passes every guest', () => {
  const s = empty('grown')
  slice(s, 'cucumber')
  const plate = s.belt.find(Boolean)!
  while (!plate.last) s.tick(STEP)
  const from = s.turn
  while (s.belt.includes(plate)) s.tick(STEP)
  expect(s.turn - from).toBeCloseTo(1, 2)
})
it('with a full belt plates wait and nothing else can be cut', () => {
  const s = empty()
  for (let i = 0; i < 4; i++) slice(s, 'cucumber')
  expect(s.belt.every(Boolean)).toBe(true)
  expect(s.waiting).toHaveLength(4)
  s.choose('salmon')
  expect(s.roll).toBeNull()
  expect(s.next).toBe('salmon')
})
it('a guest takes only what they crave, in order, and pays a bonus for a whole stack', () => {
  const s = open('start', 3)
  run(s, 1)
  const g = s.guests[0]
  ;(s as unknown as { nextIn: number }).nextIn = 1e9
  g.wants = ['salmon', 'cucumber']
  slice(s, 'cucumber')
  run(s, 3)
  expect(g.plate).toBeNull()
  slice(s, 'salmon')
  run(s, 50)
  expect(s.guests).toHaveLength(0)
  const sum = ROLLS.salmon.price + ROLLS.cucumber.price
  expect(s.coins).toBe(sum + Math.round(sum * START.stackBonus * 2))
})
it('the lucky cat makes the bonus for a stack bigger with each level', () => {
  const bonus = [0, 1, 2].map(level => {
    const save = ample('start')
    save.upgrades.cat = level
    const s = new SushiShift(save, seeded(3))
    run(s, 1)
    ;(s as unknown as { nextIn: number }).nextIn = 1e9
    s.guests[0].wants = ['salmon', 'salmon']
    slice(s, 'salmon')
    run(s, 50)
    return s.stats.bonus
  })
  expect(bonus).toEqual([0.12, 0.16, 0.2].map(share => Math.round(2 * ROLLS.salmon.price * share)))
})
it('an impatient guest pays only for what they ate', () => {
  const s = open('start', 3)
  run(s, 1)
  ;(s as unknown as { nextIn: number }).nextIn = 1e9
  s.guests[0].wants = ['salmon', 'cucumber']
  slice(s, 'salmon')
  run(s, 70)
  expect(s.coins).toBe(ROLLS.salmon.price)
  expect(s.stats.lost).toBe(1)
})

describe('stars', () => {
  /** A quiet shift with this tier chosen for every kind. */
  const at = (tier: 1 | 2 | 3 | 4, seed = 1) => {
    const save = ample('start')
    for (const k of KINDS) save.stars[k] = { ...newMastery(), tier, unlocked: 4 }
    const s = new SushiShift(save, seeded(seed))
    ;(s as unknown as { nextIn: number }).nextIn = 1e9
    return s
  }
  it('speed the knife up at the third and the fourth one', () => {
    expect(([1, 2, 3, 4] as const).map(tier => { const s = at(tier); s.choose('salmon'); run(s, 1); return s.roll!.knife * ROLLS.salmon.sweep }))
      .toEqual([1, 1, 1.3, 1.5].map(x => expect.closeTo(x, 1)))
  })
  it('put marks anywhere at the second and the fourth one, but always far enough from each other to cut them in one go', () => {
    for (const tier of [2, 4] as const) {
      let odd = 0
      for (let seed = 1; seed <= 200; seed++) {
        const s = at(tier, seed)
        s.choose('salmon')
        const marks = s.roll!.marks.map(m => m.at)
        for (const [i, m] of marks.entries()) {
          expect(m).toBeGreaterThanOrEqual(PACE.margin)
          expect(m).toBeLessThanOrEqual(1 - PACE.margin)
          if (i) expect(m - marks[i - 1]).toBeGreaterThanOrEqual(PACE.apart - 1e-9)
          if (Math.abs(m - (i + 1) / 4) > PACE.stray) odd++
        }
      }
      expect(odd).toBeGreaterThan(200)
      const fastest = Math.min(...KINDS.map(k => ROLLS[k].sweep)) / ROLL_TIER[tier].speed
      expect(PACE.apart * fastest).toBeGreaterThan(PACE.cutPause * 1.4)
    }
  })
  it('make precise plates dearer and crooked ones not', () => {
    for (const tier of [1, 4] as const) for (const well of [true, false]) {
      const s = at(tier)
      slice(s, 'salmon', well)
      expect(s.belt.filter(p => p?.price === Math.round(ROLLS.salmon.price * ROLL_TIER[tier].pay))).toHaveLength(well ? 4 : 1)
      expect(s.belt.filter(p => p?.price === Math.round(ROLLS.salmon.price * PACE.crookedPay))).toHaveLength(well ? 0 : 3)
    }
  })
  it('open after rolls without a slip, and the save learns of it only at the end of the shift', () => {
    const save = ample('start'), s = new SushiShift(save, seeded(1))
    slice(s, 'salmon', false)
    expect(s.stars.salmon.progress).toBe(0)
    s.stars.salmon.progress = 3
    slice(s, 'salmon')
    expect(s.tierUps).toEqual([{ kind: 'salmon', tier: 2 }])
    expect(chooseRollTier(save, 'salmon', 2)).toBe(false)
    s.timeLeft = 0
    s.tick(STEP)
    expect([save.stars.salmon, chooseRollTier(save, 'salmon', 2), chooseRollTier(save, 'tuna', 1)]).toEqual([{ tier: 2, unlocked: 2, progress: 0 }, true, false])
  })
})

describe('ingredients', () => {
  /** Nobody comes, so only the player's own steps count. */
  const quiet = (save = newSushi()) => {
    const s = new SushiShift(save, seeded(1))
    ;(s as unknown as { nextIn: number }).nextIn = 1e9
    return s
  }
  it('are used when a roll gets on the board, not when it is planned', () => {
    const save = newSushi(), s = quiet(save)
    s.choose('salmon')
    expect(s.stock).toMatchObject({ rice: 19, nori: 19, salmon: 9, cucumber: 10 })
    s.choose('cucumber')
    s.choose('cucumber')
    expect(s.stock.cucumber).toBe(10)
    expect(save).toEqual(newSushi())
  })
  it('that ran out are bought for more with one click, only those missing', () => {
    const s = quiet({ ...newSushi(), stock: { ...newSushi().stock, cucumber: 0 } })
    s.choose('cucumber')
    expect(s.roll!.kind).toBe('cucumber')
    expect(s.stats.emergency).toBe(SUSHI_STOCK_PRICE.cucumber * PACE.emergencyMarkup)
    expect(s.purse).toBe(30 - s.stats.emergency)
    expect(s.stock).toMatchObject({ rice: 19, cucumber: 0 })
  })
  it('bought for a plan that is cancelled stay in stock', () => {
    const s = quiet({ ...newSushi(), stock: { ...newSushi().stock, cucumber: 0 } })
    s.choose('salmon')
    s.choose('cucumber')
    s.choose('cucumber')
    expect([s.next, rollsLeft(s.stock, 'cucumber')]).toEqual([null, 1])
  })
  it('cannot be bought without coins, and another kind can still be cut', () => {
    const s = quiet({ ...newSushi(), coins: 5, stock: { ...newSushi().stock, cucumber: 0 } })
    s.choose('cucumber')
    expect([s.roll, s.purse]).toEqual([null, 5])
    expect(s.drain()).toEqual([{ type: 'noMoney' }])
    s.choose('salmon')
    expect(s.roll!.kind).toBe('salmon')
  })
  it('of wasted plates are fined at the end, rounded only as a whole, and an uncut roll goes back', () => {
    const save = { ...newSushi(), coins: 100 }, s = quiet(save)
    slice(s, 'cucumber')
    slice(s, 'salmon')
    s.belt[s.belt.findIndex(p => p?.kind === 'salmon')] = null
    s.choose('salmon')
    s.timeLeft = 0
    s.tick(STEP)
    const fine = Math.round(rollCost('cucumber') + rollCost('salmon') * 3 / 4)
    expect(s.stats).toMatchObject({ spoiled: 7, waste: fine })
    expect(save).toMatchObject({ coins: 100 - fine, shifts: 1, stock: { rice: 18, nori: 18, cucumber: 9, salmon: 9 } })
  })
  it('never put the purse in debt', () => {
    const save = { ...newSushi(), coins: 3 }, s = quiet(save)
    slice(s, 'cucumber')
    s.timeLeft = 0
    s.tick(STEP)
    expect([s.stats.waste, save.coins]).toEqual([3, 0])
  })
  it('can always be bought again, because a neighbour helps out', () => {
    const save = { ...newSushi(), coins: 7, stock: { ...newSushi().stock, rice: 0 } }
    const gift = rescueSushi(save)
    expect(gift).toBeGreaterThan(0)
    expect(save.coins).toBe(7 + gift)
    expect([buyRolls(save, 'cucumber', 4), buyRolls(save, 'tuna', 1), rollsLeft(save.stock, 'cucumber')]).toEqual([true, false, 4])
    expect([rescueSushi(save), rescueSushi(newSushi())]).toEqual([0, 0])
  })
})

describe('the break', () => {
  it('sells rolls, upgrades and ingredients only for the coins of the sushi bar', () => {
    const s = { ...newSushi(), coins: 0 }
    expect([learnKind(s, 'tuna'), buySushiUpgrade(s, 'covers'), buyRolls(s, 'salmon', 1), buySushiItem(s, 'rice', 1)]).toEqual([false, false, false, false])
    expect(s).toEqual({ ...newSushi(), coins: 0 })
    s.coins = ROLLS.tuna.cost + sushiUpgradePrice(s, 'covers')! + rollCost('tuna') * 5 + SUSHI_STOCK_PRICE.nori * 5
    expect([buyRolls(s, 'tuna', 1), learnKind(s, 'tuna'), learnKind(s, 'tuna'), buySushiUpgrade(s, 'covers'), buySushiUpgrade(s, 'covers'), buyRolls(s, 'tuna', 5), buySushiItem(s, 'nori', 5)])
      .toEqual([false, true, false, true, false, true, true])
    expect(s).toMatchObject({ coins: 0, kinds: ['cucumber', 'salmon', 'tuna'], upgrades: { covers: 1 }, stock: { rice: 25, nori: 30, tuna: 5, avocado: 0 } })
  })
  it('leads to the grown sushi bar by buying everything, in any order', () => {
    const s = { ...newSushi(), coins: 1e6 }
    for (const k of [...KINDS].reverse()) learnKind(s, k)
    for (const u of SUSHI_UPGRADE_IDS) while (buySushiUpgrade(s, u));
    expect(setupOf(s)).toEqual(setupOf(grownSushi()))
  })
  it('cannot end without a single roll, and what is needed for one can be bought', () => {
    const s = newSushi()
    s.stock.nori = 0
    expect(canOpenSushi(s)).toBe(false)
    // Tuna alone is of no use to somebody who cannot cut it.
    Object.assign(s.stock, { nori: 5, cucumber: 0, salmon: 0, tuna: 5 })
    expect(canOpenSushi(s)).toBe(false)
    expect([buySushiItem(s, 'cucumber', 1), canOpenSushi(s)]).toEqual([true, true])
  })
})

const average = (setup: SetupId, who: keyof typeof PLAYERS) => {
  const all = Array.from({ length: 60 }, (_, i) => play(open(setup, i + 1), PLAYERS[who], seeded(i + 501)))
  return Object.fromEntries(Object.keys(all[0]).map(k => [k, Math.round(all.reduce((n, x) => n + x[k as keyof typeof x], 0) / all.length * 100) / 100])) as ReturnType<typeof play>
}
describe('simulated players', () => {
  for (const setup of ['start', 'grown'] as const) it(`skill pays off: ${setup}`, () => {
    const beginner = average(setup, 'beginner'), skilled = average(setup, 'skilled')
    if (SHOW) console.log(setup, { beginner, skilled })
    expect(skilled.earned).toBeGreaterThan(beginner.earned * 1.05)
    // Even a beginner makes most guests happy at the start; the grown bar may be too much for them.
    expect(beginner.whole).toBeGreaterThan((beginner.whole + beginner.lost) * (setup === 'start' ? 0.75 : 0.5))
  })
  it('the skilled one does about as well as the user did', () => {
    // The user's shift in the grown bar on 2026-12-24: 80 plates, 24 happy guests, 3 lost, 3 crooked, 8 spoiled, 1658 coins.
    // Plates had other prices then; today's bring about 12 % less.
    const { plates, whole, lost, crooked, spoiled, earned } = average('noCat', 'skilled')
    expect(Math.abs(plates / 80 - 1)).toBeLessThan(0.1)
    expect(Math.abs(earned / (1658 * 0.88) - 1)).toBeLessThan(0.1)
    expect(Math.abs(whole / 24 - 1)).toBeLessThan(0.2)
    for (const few of [lost, crooked]) {
      expect(few).toBeGreaterThan(1)
      expect(few).toBeLessThan(8)
    }
    expect(spoiled).toBeLessThan(18)
  })
})
