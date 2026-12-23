import { describe, expect, it } from 'vitest'
import { PACE, RECIPES } from '../src/game/content'
import { DUO, SOLO, type Point, type Stands } from '../src/game/movement'
import { newSave } from '../src/game/save'
import { Shift, type GameEvent } from '../src/game/shift'
import { seeded } from './seeded'

const duo = (save = newSave(), seed = 1, tiers = [{}, {}]) => new Shift(save, seeded(seed), { stands: DUO, tiers })
const run = (s: Shift, seconds: number) => {
  const events: GameEvent[] = []
  for (let t = 0; t < seconds; t += 0.05) { s.tick(0.05); events.push(...s.drain()) }
  return events
}
const cookAll = (s: Shift, who: number) => {
  const t = s.players[who].table!
  for (const step of RECIPES[t.recipe].steps) s.pick(t.items.find(i => i.item === step && !i.picked)!.id, who)
}

describe('two players', () => {
  it('cook at the same time, each at their own table', () => {
    const s = duo()
    s.send({ kind: 'table', recipe: 'burger', spot: 0 }, 0)
    s.send({ kind: 'table', recipe: 'fries', spot: 0 }, 1)
    run(s, 3)
    expect(s.players.map(p => p.table?.recipe)).toEqual(['burger', 'fries'])
    expect(new Set(s.players.map(p => p.spot)).size).toBe(2)
    cookAll(s, 1)
    expect(s.players[0].table).not.toBeNull()
    expect(s.plates.map(p => p.recipe)).toEqual(['fries'])
    expect(s.players.map(p => p.cooked)).toEqual([0, 1])
  })

  it('one cooks, the other delivers', () => {
    const save = newSave(), coins = save.coins
    const s = duo(save)
    run(s, 1.2)
    const { recipe } = s.orders[0]
    s.cook(recipe, 0)
    cookAll(s, 0)
    s.send({ kind: 'plate', id: s.plates[0].id }, 1)
    s.send({ kind: 'pass' }, 1)
    run(s, 4)
    expect(s.players.map(p => p.served)).toEqual([0, 1])
    expect(save.coins).toBeGreaterThan(coins)
  })

  it('a plate goes to whoever comes first, the other just moves on', () => {
    const s = duo()
    s.cook('burger', 0)
    cookAll(s, 0)
    for (const who of [0, 1]) s.send({ kind: 'plate', id: s.plates[0].id }, who)
    s.send({ kind: 'bin' }, 0)
    const events = run(s, 4)
    expect(events.filter(e => e.type === 'take')).toHaveLength(1)
    expect(s.players.every(p => p.queue.length === 0)).toBe(true)
  })

  it('never cook more than the counter can hold', () => {
    const s = duo()
    for (let i = 0; i < PACE.counterSlots - 1; i++) { s.cook('burger', 0); cookAll(s, 0) }
    expect(s.cook('burger', 0)).toBe(true)
    expect(s.cook('fries', 1)).toBe(false)
    cookAll(s, 0)
    expect(new Set(s.plates.map(p => p.slot)).size).toBe(PACE.counterSlots)
  })

  it('knows which order each dish is for, so nobody cooks it twice unawares', () => {
    const s = duo()
    s.orders = [40, 30].map((patience, i) => ({ id: 900 + i, recipe: 'burger' as const, patience, maxPatience: 50, bonusLeft: 0, seat: i, face: 0 }))
    s.cook('burger', 0)
    s.cook('burger', 1)
    expect(s.players.map(p => p.table!.order)).toEqual([901, 900])
  })

  it('choose their own tier and clear only their own table', () => {
    const save = newSave()
    save.recipes.burger.unlocked = 3
    save.loadout = ['broom']
    save.powerups.broom = 1
    const s = duo(save, 1, [{ burger: 3 }, { burger: 1 }])
    s.cook('burger', 0)
    s.cook('burger', 1)
    expect(s.players.map(p => p.table!.tier)).toEqual([3, 1])
    s.use('broom', 1)
    expect(s.players.map(p => p.table!.items.some(i => i.swept))).toEqual([false, true])
  })

  it('both get their ingredients back when the shift is closed', () => {
    const save = newSave(), before = { ...save.stock }
    const s = duo(save)
    s.cook('burger', 0)
    s.cook('fries', 1)
    s.timeLeft = 0
    s.close()
    expect(s.over).toBe(true)
    expect(save.stock).toEqual(before)
  })
})

/** Feet of a character, checked against the furniture on every straight walk. */
it('no walk in the shared kitchen crosses furniture', () => {
  const stands = (k: Stands): Point[] => [...k.start, ...k.tables, ...[0, 1, 2].map(k.plate), k.pass, k.bin, k.crate]
  const furniture = [[24, 230, 206, 398], [24, 456, 206, 624], [268, 556, 548, 654], [664, 270, 954, 614], [568, 566, 636, 644], [180, 164, 820, 210]]
  for (const a of stands(DUO)) for (const b of stands(DUO)) for (let i = 0; i <= 50; i++) {
    const x = a.x + (b.x - a.x) * i / 50, y = a.y + (b.y - a.y) * i / 50
    const hit = furniture.find(([l, t, r, d]) => x + 24 > l && x - 24 < r && y + 63 > t && y + 48 < d)
    expect(hit, `${JSON.stringify(a)} to ${JSON.stringify(b)}`).toBeUndefined()
  }
  expect(SOLO.start).toHaveLength(1)
})
