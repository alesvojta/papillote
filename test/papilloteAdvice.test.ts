import { describe, expect, it } from 'vitest'
import { adviceOn, availableIn, walks, type Advice, type Available } from '../src/papillote/advice'
import { TRIALS } from '../src/papillote/content'
import { spotsFor } from '../src/papillote/build'
import { cutOff } from '../src/papillote/room'
import { newPapillote, TRAINING_STEP } from '../src/papillote/save'
import { PapilloteShift, type Work } from '../src/papillote/shift'
import { cs, en } from '../src/papillote/shiftTexts'
import type { ItemKind, Placed, Room, Setup, Skills, StaffId } from '../src/papillote/types'
import { PLAYERS, playShift } from './papillotePlayer'
import { seeded } from './seeded'

/** Set to true to see the numbers. */
const SHOW = false
const SHIFTS = SHOW ? 40 : 10

// ---- A room where things go well, and what can be wrong with it

type Items = [ItemKind, number, number, (1 | 2)?][]
const PASSES: Items = [['pass', 4, 2, 2], ['pass', 4, 5, 2]]
const KITCHEN: Items = [['stove', 2, 0], ['stove', 1, 3], ['board', 2, 7], ['grill', 1, 5]]
const TABLES: Items = [['table2', 6, 1], ['table2', 9, 1], ['table4', 6, 3], ['table4', 6, 6], ['table4', 9, 6]]
const build = (items: Items, edge = 4): Room => ({ cols: 13, rows: 8, edge, items: items.map(([kind, x, y, level = 1], i) => ({ id: i + 1, kind, x, y, level })) })
const [STEAK, PEAR, , ZUCCHINI, CHICKEN] = TRIALS.grown.menu
const person = (id: StaffId, more: Partial<Skills> = {}) => ({ id, skills: { walk: 1, cook: 1, table: 1, hands: id === 'rene' ? 2 : 1, ...more } })
const RENE = person('rene', { walk: 1.3, hands: 4 }), COOKS = [person('vendy', { cook: 1.3, walk: 1.3 }), person('sasha', { cook: 1.3, walk: 1.3 })]
const GOOD: Setup = { room: build([...KITCHEN, ...PASSES, ...TABLES]), menu: [STEAK, PEAR, ZUCCHINI, CHICKEN], staff: [RENE, ...COOKS], player: TRIALS.grown.player, crowd: 10 }
const QUICK = GOOD.menu.map(d => ({ ...d, seconds: d.seconds * 0.6 }))

type Who = 'nobody' | 'skilled'
const FAULTS: Record<string, { setup: Setup; who?: Who[]; is: (a: Advice) => boolean; /** In what share of shifts it has to be named; the guests of some days do not mind the fault. */ named?: number }> = {
  'one stove for everything': { setup: { ...GOOD, room: build([['stove', 2, 2], ...PASSES, ...TABLES]), menu: [STEAK, CHICKEN] }, who: ['nobody', 'skilled'], is: a => a.why === 'station' && a.kind === 'stove' },
  'one board for everything': { setup: { ...GOOD, room: build([['board', 2, 2], ['stove', 1, 5], ...PASSES, ...TABLES]), menu: [PEAR, { ...PEAR, id: 9, seconds: 9 }], crowd: 13 }, is: a => a.why === 'station' && a.kind === 'board' },
  'one untrained cook': { setup: { ...GOOD, staff: [RENE, person('vendy')] }, is: a => a.why === 'cook' },
  'untrained René': { setup: { ...GOOD, staff: [person('rene', { walk: 0.8, hands: 1 }), ...COOKS], crowd: 13 }, is: a => a.why === 'carry' || a.why === 'order' },
  'two small tables': { setup: { ...GOOD, room: build([...KITCHEN, ...PASSES, ['table2', 6, 2], ['table2', 6, 6]]), crowd: 14 }, who: ['nobody', 'skilled'], is: a => a.why === 'table' },
  'big parties, small tables': { setup: { ...GOOD, room: build([...KITCHEN, ...PASSES, ['table2', 6, 1], ['table2', 9, 1], ['table2', 9, 6], ['table4', 6, 3]]), crowd: 16 }, who: ['skilled'], is: a => (a.why === 'size' || a.why === 'table') && a.kind === 'table4' },
  'no place for a bigger table': { setup: { ...GOOD, room: build([...KITCHEN, ...PASSES, ['table2', 6, 1], ['table2', 9, 1], ['table2', 9, 6], ['table2', 5, 7], ['table2', 9, 3], ['table4', 5, 3]]), crowd: 16, sizes: [0, 1, 3, 5], staff: [person('rene', { walk: 1.8, table: 1.6, hands: 4 }), ...COOKS] }, who: ['skilled'], is: a => (a.why === 'size' || a.why === 'table') && a.instead !== null, named: 0.7 },
  'one small pass in a corner': {
    setup: {
      ...GOOD, room: build([['stove', 3, 1, 2], ['stove', 3, 5, 2], ['board', 2, 7, 2], ['grill', 1, 3, 2], ['pass', 4, 0], ['table6', 9, 0], ['table4', 9, 6], ['table6', 5, 5], ['table4', 5, 1], ['table2', 9, 4]]),
      staff: [person('rene', { hands: 4 }), ...COOKS], menu: QUICK, crowd: 13,
    }, is: a => a.why === 'pass',
  },
  'kitchen far from the pass': {
    setup: { ...GOOD, room: build([['stove', 0, 0], ['stove', 0, 2], ['board', 2, 0], ['grill', 4, 0], ['pass', 7, 7, 2], ['pass', 7, 5, 2], ['table2', 9, 1], ['table4', 9, 6], ['table2', 9, 3]], 7), staff: [RENE, person('vendy')] },
    who: ['nobody', 'skilled'], is: a => a.why === 'walk' && a.whose === 'cook',
  },
  'tables far from the pass': {
    setup: { ...GOOD, room: build([...KITCHEN, ['pass', 2, 1, 2], ['table4', 9, 6], ['table2', 6, 7], ['table2', 9, 1], ['table4', 5, 4]], 2), staff: [person('rene'), ...COOKS], crowd: 12 },
    is: a => a.why === 'walk' && a.whose === 'serve',
  },
}
const ALL: Available = {
  buy: ['stove', 'oven', 'grill', 'board', 'pass', 'table2', 'table4', 'table6'], faster: ['stove', 'oven', 'grill', 'board', 'pass'],
  train: [{ id: 'rene', skill: 'walk' }, { id: 'rene', skill: 'hands' }, { id: 'vendy', skill: 'cook' }, { id: 'vendy', skill: 'walk' }],
}

// ---- Doing what it says

const withItem = (s: Setup, thing: Placed): Setup => ({ ...s, room: { ...s.room, items: [...s.room.items.filter(i => i.id !== thing.id), thing] } })
/** Where a sensible player would put it: so that everybody walks least. */
function buy(s: Setup, kind: ItemKind): Setup {
  const far = (x: Setup) => { const w = walks(x); return w.cook + w.serve }
  return spotsFor(s.room, kind).map(spot => withItem(s, { id: 99, kind, level: 1, ...spot })).map(x => ({ x, far: far(x) })).reduce((a, b) => (b.far < a.far - 1e-6 ? b : a)).x
}
const faster = (s: Setup, kind: ItemKind): Setup => withItem(s, { ...s.room.items.find(i => i.kind === kind && i.level === 1)!, level: 2 })
const train = (s: Setup, id: StaffId, skill: keyof Skills): Setup => ({ ...s, staff: s.staff.map(p => p.id !== id ? p : {
  ...p, skills: Object.entries(TRAINING_STEP[skill]).reduce((all, [k, more]) => ({ ...all, [k]: all[k as keyof Skills] + more }), p.skills),
}) })
function follow(s: Setup, a: Advice): Setup {
  switch (a.why) {
    case 'station': return a.how === 'faster' ? faster(s, a.kind) : buy(s, a.kind)
    case 'pass': return a.how === 'faster' ? faster(s, 'pass') : buy(s, 'pass')
    case 'table': case 'size': return buy({ ...s, room: { ...s.room, items: s.room.items.filter(i => i.id !== a.instead?.id) } }, a.kind)
    case 'walk': return withItem(s, a.move.to)
    case 'praise': return s
    default: return a.train ? train(s, a.train.id, a.train.skill) : s
  }
}

interface Played { profit: number; wait: number; advice: (available?: Available) => Advice | null }
const report = (s: PapilloteShift): Played => {
  const { earned, spent, served, lost } = s.result
  return { profit: earned - spent, wait: s.watch.seen.total / Math.max(1, served + lost), advice: available => adviceOn(s.watch.seen, s.setup, s.result, available) }
}
function play(setup: Setup, seed: number, who: Who): Played {
  const s = new PapilloteShift(setup, seeded(seed))
  playShift(s, who === 'nobody' ? null : PLAYERS[who], seeded(seed + 5000))
  return report(s)
}
const shifts = <T>(run: (i: number) => T) => Array.from({ length: SHIFTS }, (_, i) => run(i))
const mean = (list: Played[]) => ({ profit: list.reduce((n, p) => n + p.profit, 0) / list.length, wait: list.reduce((n, p) => n + p.wait, 0) / list.length })
const nameOf = (a: Advice) => [a.why, 'kind' in a ? a.kind : '', 'how' in a ? a.how : '', 'whose' in a ? a.move.to.kind : '', 'instead' in a && a.instead ? `instead of ${a.instead.kind}` : '', 'train' in a ? a.train?.skill : ''].filter(Boolean).join(' ')
function show(name: string, given: Advice[], before: Played[], after: Played[]) {
  if (!SHOW) return
  const count = new Map<string, number>(), b = mean(before), a = mean(after)
  for (const x of given) count.set(nameOf(x), (count.get(nameOf(x)) ?? 0) + 1)
  console.log(`${name}: ${[...count].sort((x, y) => y[1] - x[1]).map(([k, n]) => `${k} ×${n}`).join(', ')} | profit ${b.profit.toFixed(0)} → ${a.profit.toFixed(0)} | wait ${b.wait.toFixed(1)} → ${a.wait.toFixed(1)} s`)
}

describe('advice after a shift', () => {
  for (const [name, { setup, is, named = 0.8, who = ['nobody'] as Who[] }] of Object.entries(FAULTS)) for (const player of who) it(`${name}, ${player === 'nobody' ? 'nobody' : 'a skilled player'} helping: names it, and following it helps`, () => {
    expect(cutOff(setup.room)).toEqual([])
    const given = shifts(i => play(setup, i + 1, player).advice(ALL)!)
    expect(given.filter(is).length / SHIFTS).toBeGreaterThanOrEqual(named)
    // Another day with other guests: the same ones without the change and with it.
    const changed = new Map(given.map(a => [nameOf(a), follow(setup, a)]))
    const before = shifts(i => play(setup, i + 501, player)), after = shifts(i => play(changed.get(nameOf(given[i]))!, i + 501, player))
    show(`${name}, ${player}`, given, before, after)
    const a = mean(after), b = mean(before)
    expect(a.wait < b.wait || a.profit > b.profit * 1.05).toBe(true)
    expect(a.profit).toBeGreaterThan(b.profit * 0.98)
  }, 120_000)

  it('praises when a skilled player helps in a good room', () => {
    const given = shifts(i => play(GOOD, i + 1, 'skilled').advice(ALL)!)
    show('good room, skilled', given, [{ profit: 0, wait: 0, advice: () => null }], [{ profit: 0, wait: 0, advice: () => null }])
    expect(given.filter(a => a.why === 'praise').length / SHIFTS).toBeGreaterThanOrEqual(0.8)
  }, 60_000)

  /** Somebody quick who leaves one kind of work alone. Without René, nobody else does it. */
  function playWithout(kind: Work['kind'] | null, staff: Setup['staff'], seed: number): Played {
    const s = new PapilloteShift({ ...GOOD, staff, crowd: 8 }, seeded(seed))
    while (!s.over) {
      s.tick(0.05)
      const next = !s.player.job && !s.plans.length && s.open().find(w => w.kind !== kind)
      if (next) s.tap(next.from, next.kind === 'cook' ? next.wish.id : undefined)
    }
    return report(s)
  }
  for (const [kind, staff] of [['clear', COOKS], ['order', COOKS], ['carry', COOKS], ['cook', [RENE]]] as const) it(`notices that the player should ${kind} too`, () => {
    const before = shifts(i => playWithout(kind, [...staff], i + 1)), after = shifts(i => playWithout(null, [...staff], i + 1))
    const given = before.map(b => b.advice({ buy: [], faster: [], train: [] })!)
    show(`nobody to ${kind}`, given, before, after)
    expect(given.filter(a => a.why === kind && a.help).length / SHIFTS).toBeGreaterThanOrEqual(0.8)
    expect(mean(after).profit).toBeGreaterThan(mean(before).profit * 1.2)
  }, 60_000)

  it('never names what cannot be bought or trained yet', () => {
    const nothing: Available = { buy: [], faster: [], train: [] }
    for (const { setup } of Object.values(FAULTS)) {
      const played = play(setup, 3, 'nobody')
      const a = played.advice(nothing)!, bought = 'how' in a && a.how !== 'menu' || 'train' in a && a.train !== null
      expect(bought, nameOf(a)).toBe(false)
      // Without being told, it counts only on the ordinary things the player has seen.
      const usual = played.advice()!
      expect('how' in usual && usual.how === 'faster').toBe(false)
      if (usual.why === 'station' || usual.why === 'table' || usual.why === 'size') expect(usual.kind === 'table2' || setup.room.items.some(i => i.kind === usual.kind)).toBe(true)
    }
    const tables = play(FAULTS['two small tables'].setup, 3, 'nobody')
    expect(tables.advice({ ...nothing, extend: true })).toMatchObject({ why: 'table', how: 'extend' })
  }, 60_000)

  it('in a real game says when the player has to save up, and names only training they can pay', () => {
    const { setup } = FAULTS['two small tables'], played = play(setup, 3, 'nobody'), save = { ...newPapillote(), room: setup.room }
    expect(played.advice(availableIn(save, 10_000))).toMatchObject({ why: 'table', how: 'buy' })
    expect(played.advice(availableIn(save, 10_000))).not.toHaveProperty('saveUp')
    const poor = played.advice(availableIn(save, 0))!
    expect(poor).toMatchObject({ why: 'table', how: 'buy', saveUp: true })
    expect(cs.advice(poor)).toContain('Našetři si na')
    expect(availableIn(save, 0).train).toEqual([])
    expect(availableIn(save, 10_000).train.map(x => x.id)).not.toContain('sasha')
    const one = FAULTS['one untrained cook'].setup, cooking = play(one, 3, 'nobody')
    expect(cooking.advice(availableIn(save, 0))).toMatchObject({ why: 'cook', help: true, train: null })
    expect(cooking.advice(availableIn(save, 10_000))).toMatchObject({ why: 'cook', train: { id: 'vendy', skill: 'cook' } })
  }, 60_000)
  it('does not praise when guests left hungry, even if nothing can be bought', () => {
    const { setup } = FAULTS['one stove for everything'], played = play(setup, 3, 'nobody')
    expect(played.advice({ buy: [], faster: [], train: [] })).toMatchObject({ help: true, train: null })
  })
  it('has nothing to say when nobody came', () => {
    const s = new PapilloteShift({ ...GOOD, menu: [] }, seeded(1))
    while (!s.over) s.tick(0.05)
    expect(report(s).advice()).toBeNull()
  })

  it('says it in both languages, with the number', () => {
    for (const { setup } of Object.values(FAULTS)) {
      const a = play(setup, 5, 'nobody').advice(ALL)!
      for (const text of [cs.advice(a), en.advice(a)]) {
        expect(text).toMatch(/^[A-ZÁČĎÉĚÍŇÓŘŠŤÚŮÝŽ].*[.!]$/)
        expect(text).not.toMatch(/undefined|NaN|null/)
      }
    }
    expect(cs.advice({ why: 'order', wait: 1, help: true, train: null })).toContain('1 sekundu,')
    expect(cs.advice({ why: 'order', wait: 130, help: true, train: null })).toContain('2 minuty,')
    expect(cs.advice({ why: 'order', wait: 600, help: true, train: null })).toContain('10 minut,')
  }, 60_000)
})
