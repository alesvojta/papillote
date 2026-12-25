import { describe, expect, it } from 'vitest'
import {
  aim, attempt, available, extend, isSound, LOCKS, move, moveEdge, nextRoom, place, PRICE, priceOf, refusal, resale, ROOM_PRICE, ROOM_SIZES, sell, spotsFor, undo, upgrade, UPGRADE_PRICE, whyNot,
  type Refusal, type Step,
} from '../src/papillote/build'
import { cutOff, squaresOf } from '../src/papillote/room'
import { DECOR_KINDS, edgeRange, grownPapillote, isStation, missingToOpen, newPapillote, readPapillote, STATION_KINDS, TABLE_KINDS, type PapilloteSave } from '../src/papillote/save'
import { doorOf, type ItemKind, type Placed, type Room } from '../src/papillote/types'

const KINDS: ItemKind[] = [...STATION_KINDS, 'pass', ...TABLE_KINDS, ...DECOR_KINDS]
/** The smallest room with the kitchen edge at 4 and the door at 9, 3. */
const room = (...items: [ItemKind, number, number][]): Room => ({ cols: 10, rows: 7, edge: 4, items: items.map(([kind, x, y], i) => ({ id: i + 1, kind, x, y, level: 1 })) })
const why = (r: Room, kind: ItemKind, x: number, y: number, id?: number) => refusal(r, { kind, x, y }, id)?.why ?? null
/** With enough stars for everything to be unlocked. */
const rich = (coins = 1e6): PapilloteSave => ({ ...newPapillote(), coins, reputation: { stars: 4, points: 0 } })
const idOf = (s: PapilloteSave, kind: ItemKind) => s.room.items.find(i => i.kind === kind)!.id
/** Free things placed, with two of the tables and no more of them waiting. */
function started(coins = 0): PapilloteSave {
  const s = rich(coins)
  for (const [kind, x, y] of [['stove', 0, 0], ['board', 2, 0], ['pass', 4, 2], ['table2', 5, 1], ['table2', 5, 4]] as const) expect(place(s, kind, { x, y })).toBeNull()
  s.boxes = []
  return s
}
const read = (s: PapilloteSave) => readPapillote(JSON.parse(JSON.stringify(s)))!
function random(seed: number) {
  return () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
}

describe('where things may stand', () => {
  it('everything has its part of the room', () => {
    const r = room()
    for (const k of STATION_KINDS) expect([why(r, k, 3, 0), why(r, k, 4, 0), why(r, k, 5, 0)]).toEqual([null, 'kitchen', 'kitchen'])
    expect([why(r, 'pass', 3, 0), why(r, 'pass', 4, 0), why(r, 'pass', 5, 0)]).toEqual(['edge', null, 'edge'])
    for (const k of [...TABLE_KINDS, 'flowers', 'lamp', 'carpet'] as const) expect([why(r, k, 0, 0), why(r, k, 4, 0), why(r, k, 5, 0)]).toEqual(['dining', 'dining', null])
    expect([why(r, 'picture', 5, -1), why(r, 'picture', 4, -1), why(r, 'picture', 5, 0), why(r, 'lamp', 5, -1)]).toEqual([null, 'wall', 'wall', 'outside'])
    expect([why(r, 'table2', 8, 0), why(r, 'table6', 5, 5), why(r, 'stove', -1, 0), why(r, 'stove', 0, 7)]).toEqual(['outside', 'outside', 'outside', 'outside'])
  })
  it('nothing stands in the doorway, but a carpet may lie there', () => {
    expect([why(room(), 'lamp', 9, 3), why(room(), 'table2', 7, 3), why(room(), 'carpet', 7, 2)]).toEqual(['door', 'door', null])
  })
  it('things do not overlap, except for carpets under them', () => {
    const r = room(['table2', 5, 1], ['carpet', 5, 0], ['picture', 6, -1])
    expect([why(r, 'lamp', 7, 1), why(r, 'lamp', 5, 0), why(r, 'carpet', 6, 2), why(r, 'carpet', 5, 3), why(r, 'picture', 6, -1), why(r, 'picture', 7, -1)]).toEqual(['taken', null, 'taken', null, 'taken', null])
    expect(why(r, 'table2', 6, 1, 1)).toBeNull()
  })
  it('there is a free row above every table, but not beside it, and decoration may stand there', () => {
    const r = room(['table2', 5, 2])
    expect([why(r, 'table2', 5, 1), why(r, 'table2', 7, 3), why(r, 'table2', 7, 1), why(r, 'table2', 5, 0), why(r, 'table2', 5, 4)]).toEqual(['row', 'door', 'row', null, null])
    expect([why(r, 'table4', 5, 3), why(r, 'table6', 5, 4), why(r, 'flowers', 6, 1), why(r, 'lamp', 6, 1)]).toEqual(['row', null, null, null])
    expect(why({ ...room(['table2', 5, 2]), cols: 13 }, 'table2', 8, 1)).toBeNull()
    expect(why(room(), 'table2', 5, 0)).toBeNull()
  })
  it('everything can be reached, the new thing as well as the old ones', () => {
    const corner = room(['stove', 1, 0], ['stove', 1, 1])
    expect(why(corner, 'board', 0, 1)).toBeNull()
    expect(why(room(['stove', 1, 0], ['board', 0, 1]), 'oven', 0, 0)).toBe('unreachable')
    expect(refusal(room(['stove', 0, 0], ['stove', 1, 1]), { kind: 'board', x: 0, y: 1 })).toBeNull()
    const shut = refusal(room(['stove', 0, 0], ['board', 0, 1]), { kind: 'oven', x: 1, y: 0 })
    expect(shut).toMatchObject({ why: 'blocks', thing: { kind: 'stove' } })
    const wall = room(['stove', 0, 0], ...[0, 1, 2, 3, 4, 5].map((y): [ItemKind, number, number] => ['pass', 4, y]))
    expect(why(wall, 'pass', 4, 6)).toBe('blocks')
    expect([why(room(), 'flowers', 8, 3), why(room(['table2', 5, 1], ['flowers', 8, 3], ['flowers', 9, 2]), 'flowers', 9, 4)]).toEqual([null, 'blocks'])
  })
  it('a tap means the nearest place that covers the square, held by the same part', () => {
    const r = room(['table2', 5, 1]), spots = spotsFor(r, 'table4')
    expect(aim(spots, 'table4', { x: 6, y: 4 }, { x: 1, y: 0 })).toEqual({ x: 5, y: 4 })
    expect(aim(spots, 'table4', { x: 5, y: 4 }, { x: 1, y: 0 })).toEqual({ x: 5, y: 4 })
    expect(aim(spots, 'table4', { x: 5, y: 1 }, { x: 1, y: 0 })).toBeNull()
    expect(aim(spotsFor(r, 'table2', 1), 'table2', { x: 7, y: 1 }, { x: 1, y: 0 })).toEqual({ x: 6, y: 1 })
  })
  it('says why a square is refused', () => {
    const r = room(['table2', 5, 1], ['lamp', 8, 5], ['lamp', 5, 6]), tell = (kind: ItemKind, x: number, y: number) => whyNot(r, kind, { x, y }, { x: 1, y: 0 })
    expect([tell('table2', 1, 1).why, tell('stove', 7, 5).why, tell('table2', 9, 3).why, tell('table2', 6, 1), tell('table2', 6, 0)]).toMatchObject(['dining', 'kitchen', 'door', { why: 'taken', thing: { kind: 'table2' } }, { why: 'row' }])
    expect(tell('table2', 9, 5)).toMatchObject({ why: 'taken', thing: { kind: 'lamp' } })
    // Every red square has a reason, and no green one is asked for it.
    for (const kind of KINDS) {
      const spots = spotsFor(r, kind)
      for (let x = 0; x < 10; x++) for (let y = -1; y < 7; y++) if (!aim(spots, kind, { x, y }, { x: 0, y: 0 })) expect(whyNot(r, kind, { x, y }, { x: 0, y: 0 }).why).toBeTruthy()
    }
  })
})

describe('buying, moving and selling', () => {
  it('starts with free things and gets as far as opening, but for the menu', () => {
    const s = rich(0)
    expect([priceOf(s, 'stove'), priceOf(s, 'oven')]).toEqual([0, PRICE.oven])
    expect(place(s, 'oven', { x: 0, y: 0 })).toEqual({ why: 'coins', short: PRICE.oven })
    const ready = started()
    expect([ready.boxes, ready.fresh, ready.coins, missingToOpen(ready)]).toEqual([[], [], 0, ['menu']])
    expect(place(ready, 'stove', { x: 0, y: 2 })).toMatchObject({ why: 'coins' })
  })
  it('pays the price, moves for free, and a refusal changes nothing', () => {
    const s = started(5000)
    expect(place(s, 'table4', { x: 7, y: 6 })).toMatchObject({ why: 'outside' })
    expect(place(s, 'oven', { x: 0, y: 4 })).toBeNull()
    expect(s.coins).toBe(5000 - PRICE.oven)
    const before = structuredClone(s)
    expect(move(s, idOf(s, 'oven'), { x: 0, y: 0 })).toMatchObject({ why: 'taken' })
    expect(s).toEqual(before)
    expect(move(s, idOf(s, 'oven'), { x: 0, y: 5 })).toBeNull()
    expect(s.coins).toBe(before.coins)
    expect(move(s, 99, { x: 0, y: 0 })).toEqual({ why: 'gone' })
  })
  it('sells for three quarters, and for everything what is new', () => {
    const s = started(5000)
    place(s, 'oven', { x: 0, y: 4 })
    upgrade(s, idOf(s, 'oven'))
    expect(s.coins).toBe(5000 - PRICE.oven - UPGRADE_PRICE.oven)
    const id = idOf(s, 'oven')
    sell(s, id)
    expect([s.coins, s.fresh]).toEqual([5000, []])
    // The next one gets the same number, so it must not count as new because of the last one.
    s.boxes = ['stove']
    place(s, 'stove', { x: 0, y: 4 })
    const [item] = s.room.items.filter(i => i.id === id)
    expect(resale(s, item)).toBe(PRICE.stove * 0.75)
    upgrade(s, id)
    expect(resale(s, { ...item, level: 2 })).toBe((PRICE.stove + UPGRADE_PRICE.stove) * 0.75)
  })
  it('keeps the last station, pass and table', () => {
    const s = started()
    expect(sell(s, idOf(s, 'pass'))).toEqual({ why: 'last', need: 'pass' })
    expect([sell(s, idOf(s, 'table2')), sell(s, idOf(s, 'table2'))]).toEqual([null, { why: 'last', need: 'table' }])
    expect([sell(s, idOf(s, 'stove')), sell(s, idOf(s, 'board'))]).toEqual([null, { why: 'last', need: 'station' }])
    // One that still waits in a box is enough.
    s.boxes = ['pass']
    expect(sell(s, idOf(s, 'pass'))).toBeNull()
  })
  it('has a faster version of stations and passes only', () => {
    const s = started(5000)
    expect(upgrade(s, idOf(s, 'stove'))).toBeNull()
    expect([s.coins, s.room.items[0].level]).toEqual([5000 - UPGRADE_PRICE.stove, 2])
    expect([upgrade(s, idOf(s, 'stove')), upgrade(s, idOf(s, 'table2'))]).toEqual([{ why: 'fastest' }, { why: 'fastest' }])
    s.coins = 0
    expect(upgrade(s, idOf(s, 'pass'))).toEqual({ why: 'coins', short: UPGRADE_PRICE.pass })
  })
  it('takes changes back one by one for exactly what they cost', () => {
    const s = started(5000), steps: Step[] = [], states = [structuredClone(s)]
    const changes = [
      () => place(s, 'lamp', { x: 8, y: 0 }), () => upgrade(s, idOf(s, 'stove')), () => sell(s, idOf(s, 'board')), () => move(s, idOf(s, 'pass'), { x: 4, y: 5 }), () => moveEdge(s, -1), () => extend(s),
    ]
    for (const change of changes) { expect(attempt(s, steps, change)).toBeNull(); states.push(structuredClone(s)) }
    expect(attempt(s, steps, () => place(s, 'lamp', { x: 0, y: 0 }))).not.toBeNull()
    while (steps.length) { expect(s).toEqual(states.pop()); undo(s, steps) }
    expect([s, undo(s, steps)]).toEqual([states[0], { why: 'gone' }])
  })
  it('does not take back a sale whose coins are spent', () => {
    const s = started(), steps: Step[] = []
    attempt(s, steps, () => sell(s, idOf(s, 'board')))
    s.coins -= 100
    expect([undo(s, steps), steps.length]).toEqual([{ why: 'coins', short: 100 }, 1])
  })
})

describe('the kitchen edge', () => {
  it('moves by a column with its passes, as far as there is space', () => {
    const s = rich(0)
    place(s, 'pass', { x: 4, y: 2 })
    expect([moveEdge(s, 1), s.room.edge, s.room.items[0].x]).toEqual([null, 5, 5])
    while (!moveEdge(s, 1));
    expect([s.room.edge, moveEdge(s, 1)]).toEqual([edgeRange(10).max, { why: 'edgeLimit' }])
    while (!moveEdge(s, -1));
    expect([s.room.edge, moveEdge(s, -1)]).toEqual([1, { why: 'edgeLimit' }])
  })
  it('stops at whatever stands in the way on either side', () => {
    const s = started()
    expect(moveEdge(s, 1)).toMatchObject({ why: 'way', thing: { kind: 'table2' } })
    expect(moveEdge(s, -1)).toBeNull()
    expect(moveEdge(s, -1)).toMatchObject({ why: 'way', thing: { kind: 'board' } })
    const hung = rich()
    place(hung, 'picture', { x: 5, y: -1 })
    expect(moveEdge(hung, 1)).toMatchObject({ why: 'way', thing: { kind: 'picture' } })
  })
  it('never shuts anything in', () => {
    const s = rich()
    // The only way to the stove leads through the column the passes would move to.
    s.room = room(['stove', 0, 0], ['board', 2, 1], ['board', 1, 1], ['board', 0, 1], ['pass', 4, 0], ['pass', 4, 1])
    expect(isSound(s.room)).toBe(true)
    moveEdge(s, -1)
    expect(isSound(s.room)).toBe(true)
    expect(moveEdge(s, -1)).not.toBeNull()
  })
})

describe('a bigger room', () => {
  it('comes twice, for coins, and everything stays where it was', () => {
    const s = started(ROOM_PRICE[0] + ROOM_PRICE[1]), items = structuredClone(s.room.items)
    for (const size of ROOM_SIZES.slice(1)) {
      expect(nextRoom(s)).toMatchObject(size)
      expect(extend(s)).toBeNull()
      expect(s.room).toMatchObject({ ...size, edge: 4, items })
      expect(isSound(s.room)).toBe(true)
    }
    expect([s.coins, nextRoom(s), extend(s)]).toEqual([0, null, { why: 'biggest' }])
    expect(extend(started(ROOM_PRICE[0] - 1))).toEqual({ why: 'coins', short: 1 })
  })
  it('has its door in a new column, so nothing can ever stand on its new square', () => {
    ROOM_SIZES.slice(1).forEach((size, i) => expect(doorOf(size).x).toBeGreaterThanOrEqual(ROOM_SIZES[i].cols))
  })
})

describe('what reputation unlocks', () => {
  it('is asked by the shelf, by faster versions and by a bigger room, but never for what came with the house', () => {
    const s = started(1e6), all = [...KINDS, 'fast' as const, 'room1' as const, 'room2' as const]
    expect(all.every(k => available(s, k))).toBe(true)
    s.reputation.stars = 1
    expect(all.filter(k => available(s, k))).toEqual(['stove', 'board', 'pass', 'table2', 'flowers', 'picture'])
    expect([place(s, 'carpet', { x: 5, y: 0 }), upgrade(s, 1), extend(s), place(s, 'flowers', { x: 8, y: 0 })])
      .toEqual([{ why: 'locked', stars: LOCKS.carpet }, { why: 'locked', stars: LOCKS.fast }, { why: 'locked', stars: LOCKS.room1 }, null])
    s.reputation.stars = 2
    expect([extend(s), extend(s)]).toEqual([null, { why: 'locked', stars: LOCKS.room2 }])
  })
  it('leaves everything the player already has as it is', () => {
    const s = grownPapillote()
    s.reputation.stars = 1
    expect(read(s).room).toEqual(s.room)
    expect(move(s, idOf(s, 'lamp'), { x: 11, y: 0 })).toBeNull()
  })
})

describe('reading a saved room', () => {
  it('applies the rules of building', () => {
    const s = grownPapillote(), items: Placed[] = room(['table2', 5, 2], ['table2', 5, 1], ['stove', 0, 0], ['board', 0, 1], ['oven', 1, 0], ['lamp', 1, 5], ['lamp', 6, 5]).items
    expect(read({ ...s, room: { cols: 10, rows: 7, edge: 4, items } }).room.items.map(i => i.id)).toEqual([1, 3, 4, 7])
    expect([isSound(s.room), read(s)]).toEqual([true, s])
  })
})

describe('any sequence of building steps', () => {
  /** Coins and everything owned at its price. Building may only lose, never gain. */
  const worth = (s: PapilloteSave) => s.coins + s.boxes.reduce((sum, k) => sum + PRICE[k], 0)
    + s.room.items.reduce((sum, i) => sum + PRICE[i.kind] + (i.level === 2 ? UPGRADE_PRICE[i.kind as 'stove'] : 0), 0) + ROOM_PRICE.slice(0, ROOM_SIZES.findIndex(r => r.cols === s.room.cols)).reduce((a, b) => a + b, 0)
  it('leaves a room that works, survives a save, costs nothing extra and earns nothing', { timeout: 60_000 }, () => {
    const done: Record<string, number> = {}, refused = new Set<Refusal['why']>()
    for (let seed = 1; seed <= 25; seed++) {
      const rng = random(seed), pick = <T>(list: readonly T[]) => list[Math.floor(rng() * list.length)], s = rich(seed % 3 ? 6000 : 700), steps: Step[] = []
      for (let i = 0; i < 90; i++) {
        const { cols, rows } = s.room, what = pick(['place', 'place', 'place', 'place', 'move', 'move', 'sell', 'upgrade', 'edge', 'edge', 'extend', 'undo'] as const), item = pick(s.room.items), at = { x: Math.floor(rng() * cols), y: Math.floor(rng() * (rows + 1)) - 1 }
        if (!item && (what === 'move' || what === 'sell' || what === 'upgrade')) continue
        const before = structuredClone(s), kind = pick(rng() < 0.3 && s.boxes.length ? s.boxes : KINDS)
        /** Mostly somewhere it fits, sometimes anywhere. */
        const spot = (k: ItemKind, id?: number) => (rng() < 0.3 ? at : pick(spotsFor(s.room, k, id)) ?? at)
        const why = what === 'undo' ? undo(s, steps) : attempt(s, steps, () => ({
          place: () => place(s, kind, spot(kind)), move: () => move(s, item.id, spot(item.kind, item.id)), sell: () => sell(s, item.id),
          upgrade: () => upgrade(s, item.id), edge: () => moveEdge(s, rng() < 0.5 ? 1 : -1), extend: () => (rng() < 0.3 ? extend(s) : { why: 'gone' } as const),
        })[what]())
        if (why) { refused.add(why.why); expect(s).toEqual(before) } else done[what] = (done[what] ?? 0) + 1
        expect(s.coins).toBeGreaterThanOrEqual(0)
        if (what !== 'undo') expect(worth(s)).toBeLessThanOrEqual(worth(before))
      }
      expect(worth(s)).toBeLessThanOrEqual(worth(rich(seed % 3 ? 6000 : 700)))
      expect(isSound(s.room)).toBe(true)
      expect(cutOff(s.room)).toEqual([])
      expect(read(s)).toEqual(s)
      // Whatever is still in the boxes, a station, a pass and a table are always somewhere.
      const owned = [...s.room.items.map(i => i.kind), ...s.boxes]
      expect([owned.some(isStation), owned.includes('pass'), owned.some(k => k.startsWith('table'))]).toEqual([true, true, true])
      const taken = s.room.items.filter(i => i.kind !== 'carpet').flatMap(i => squaresOf(i).map(q => `${q.x},${q.y}`))
      expect(new Set(taken).size).toBe(taken.length)
    }
    for (const what of ['place', 'move', 'sell', 'upgrade', 'edge', 'extend', 'undo']) expect(done[what], what).toBeGreaterThan(5)
    for (const why of ['dining', 'kitchen', 'edge', 'taken', 'row', 'coins', 'way', 'edgeLimit', 'last'] as const) expect([...refused]).toContain(why)
  })
  it('extending any reachable layout keeps all of it', { timeout: 60_000 }, () => {
    for (let seed = 1; seed <= 30; seed++) {
      const rng = random(seed * 77), s = rich()
      for (let i = 0; i < 40; i++) {
        const kind = KINDS[Math.floor(rng() * KINDS.length)], spots = spotsFor(s.room, kind)
        if (spots.length) place(s, kind, spots[Math.floor(rng() * spots.length)])
      }
      while (nextRoom(s)) {
        const { length } = s.room.items
        expect(extend(s)).toBeNull()
        expect([isSound(s.room), s.room.items.length, read(s).room]).toEqual([true, length, s.room])
      }
    }
  })
})
