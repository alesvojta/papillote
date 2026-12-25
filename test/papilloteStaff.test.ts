import { beforeAll, describe, expect, it, vi } from 'vitest'
import { PACE, STATION_SPEED, TRIALS } from '../src/papillote/content'
import {
  bookShift, grownPapillote, newPapillote, playerSkills, PRACTICE, PRACTICE_KINDS, practiceLevel, practiceState, readPapillote, SASHA_STARS, setupOf, STAFF_IDS, train, trainable, TRAINING_LEVELS,
  TRAINING_PRICES, trainingPrice, type PapilloteSave, type PracticeKind, TRAINING_STEP,
} from '../src/papillote/save'
import { PapilloteShift, type Who } from '../src/papillote/shift'
import { cs, en } from '../src/papillote/staffTexts'
import type { Setup, Skills, StaffId } from '../src/papillote/types'
import { seeded } from './seeded'

const STEP = 0.05
/** A grown restaurant where nobody has learnt anything yet. */
const untrained = (): PapilloteSave => ({ ...grownPapillote(), training: newPapillote().training, practice: newPapillote().practice })

describe('training', () => {
  it('is paid for from the purse, level after level, and only by whoever has enough', () => {
    const s = { ...untrained(), coins: 1500 }, [first, second] = TRAINING_PRICES.vendy.cook!
    expect(train(s, 'vendy', 'cook')).toBe(true)
    expect([s.coins, s.training.vendy.cook]).toEqual([1500 - first, 1])
    expect(trainingPrice(s, 'vendy', 'cook')).toBe(second)
    s.coins = second - 1
    const before = structuredClone(s)
    expect(train(s, 'vendy', 'cook')).toBe(false)
    expect(s).toEqual(before)
    s.coins++
    expect(train(s, 'vendy', 'cook')).toBe(true)
    expect([s.coins, trainingPrice(s, 'vendy', 'cook')]).toEqual([0, null])
    s.coins = 1e6
    expect(train(s, 'vendy', 'cook')).toBe(false)
    expect(s.coins).toBe(1e6)
  })
  it('is there twice for each of the three, two levels each, and nothing else can be bought', () => {
    const s = { ...untrained(), coins: 1e6 }
    expect(trainable(s)).toHaveLength(6)
    let bought = 0
    for (const id of STAFF_IDS) for (const k of ['walk', 'cook', 'table', 'hands'] as const) while (train(s, id, k)) bought++
    expect(bought).toBe(6 * TRAINING_LEVELS)
    expect(trainable(s)).toEqual([])
    expect(s.training).toEqual(grownPapillote().training)
    expect(readPapillote(JSON.parse(JSON.stringify(s)))!.training).toEqual(s.training)
  })
  it('is not offered to Saša before the star that brings them', () => {
    const s = { ...untrained(), coins: 1e6 }
    s.reputation = { stars: SASHA_STARS - 1, points: 0 }
    expect(train(s, 'sasha', 'cook')).toBe(false)
    expect(trainable(s).map(x => x.id)).not.toContain('sasha')
    s.reputation.stars++
    expect(train(s, 'sasha', 'cook')).toBe(true)
  })
})

describe('practice', () => {
  it('grows by shifts through three levels of 8 % and is never lost', () => {
    const s = newPapillote(), seen: number[] = []
    for (let i = 0; i < 40; i++) {
      bookShift(s, { earned: 0, spent: 0, served: 0, lost: 0, practice: { walk: 150, cook: 10, table: 7 } })
      seen.push(practiceLevel(s, 'walk'))
    }
    expect(seen).toEqual([...seen].sort())
    expect(new Set(seen)).toEqual(new Set([0, 1, 2, 3]))
    expect(playerSkills(s)).toEqual({ walk: 1.24, cook: 1.24, table: 1.24, hands: 2 })
  })
  it('knows how far the next level is', () => {
    const [a, b, c] = PRACTICE.goals.cook, at = (cook: number) => practiceState({ practice: { walk: 0, table: 0, cook } }, 'cook')
    expect(at(0)).toEqual({ kind: 'cook', level: 0, share: 0, left: a })
    expect(at(a)).toEqual({ kind: 'cook', level: 1, share: 0, left: b - a })
    expect(at((b + c) / 2)).toEqual({ kind: 'cook', level: 2, share: 0.5, left: (c - b) / 2 })
    expect(at(c)).toEqual({ kind: 'cook', level: 3, share: 1, left: 0 })
    expect(at(c * 10)).toEqual(at(c))
  })
})

// ---- What it does in a shift

type Pace = Record<PracticeKind, { time: number; done: number }>
/** Plays a shift. The player does whatever has waited longest. `pace` is what each person got done, in squares or in seconds the work ordinarily takes, and the time they needed. */
function play(setup: Setup, seed: number, helping: boolean) {
  const s = new PapilloteShift(setup, seeded(seed)), pace = new Map<Who, Pace>()
  let wait = 1, plates = 0
  while (!s.over) {
    const people = [s.player, ...s.staff], before = people.map(w => ({ ...w.at, working: w.step === 'work' }))
    s.tick(STEP)
    people.forEach((w, i) => {
      if (!pace.has(w.who)) pace.set(w.who, { walk: { time: 0, done: 0 }, cook: { time: 0, done: 0 }, table: { time: 0, done: 0 } })
      const mine = pace.get(w.who)!, far = Math.hypot(w.at.x - before[i].x, w.at.y - before[i].y), { job } = w
      // The last bit of the way and corners would blur the speed.
      if (w.path.length > 1 && far) { mine.walk.time += STEP; mine.walk.done += far }
      if (w.step !== 'work' || before[i].working || !job || job.kind === 'carry') return
      const work = mine[job.kind === 'cook' ? 'cook' : 'table']
      work.time += w.left
      work.done += job.kind === 'cook' ? job.wish.dish.seconds / STATION_SPEED[job.station!.level] : PACE[job.kind]
    })
    const rene = s.staff.find(w => w.who === 'rene')?.job
    if (rene?.kind === 'carry') plates = Math.max(plates, rene.wishes.length)
    if (!helping || (wait -= STEP) > 0 || s.player.job || s.plans.length) continue
    wait = 0.6
    const next = s.open()[0]
    if (next?.kind === 'cook') s.tap(s.partyOf(next.wish)!.table!, next.wish.id)
    else if (next) s.tap(next.from)
  }
  return { s, pace, plates }
}
/** The same shifts for everybody. The room of the trial has the prices the numbers were chosen with. */
function shifts(save: PapilloteSave, { helping = false, count = 16 } = {}) {
  const { staff, player } = setupOf(save), setup = { ...TRIALS.grown, staff, player }
  const all = Array.from({ length: count }, (_, i) => play(setup, i + 1, helping)), sum = (of: (x: (typeof all)[number]) => number) => all.reduce((n, x) => n + of(x), 0)
  return {
    profit: sum(({ s }) => s.result.earned - s.result.spent) / count,
    /** How long guests and plates waited for René. */
    rene: sum(({ s }) => s.waits.carry + s.waits.order + s.waits.clear) / count,
    plates: Math.max(...all.map(x => x.plates)),
    pace: (who: Who, k: PracticeKind) => sum(x => x.pace.get(who)![k].done) / sum(x => x.pace.get(who)![k].time),
  }
}
const taught = (id: StaffId, k: keyof Skills, level: number) => { const s = untrained(); s.training[id][k] = level; return s }

describe('in a shift of a grown restaurant', () => {
  const none = shifts(untrained())
  for (const [id, k] of [['rene', 'walk'], ['vendy', 'cook'], ['vendy', 'walk'], ['sasha', 'cook'], ['sasha', 'walk']] as const) it(`both levels of training make people faster: ${id}, ${k}`, () => {
    expect(none.pace(id, k)).toBeCloseTo(1 * (k === 'walk' ? PACE.walk : 1), 1)
    for (const level of [1, 2]) expect(shifts(taught(id, k, level), { count: 4 }).pace(id, k) / none.pace(id, k)).toBeCloseTo(1 + level * TRAINING_STEP[k][k as 'walk' & 'cook'], 1)
  }, 60000)
  it('both trainings of René shorten the waiting, level after level', () => {
    for (const k of ['walk', 'hands'] as const) {
      const [one, two] = [1, 2].map(n => shifts(taught('rene', k, n)))
      expect(one.rene).toBeLessThan(none.rene * 0.9)
      expect(two.rene).toBeLessThan(one.rene * 0.9)
    }
  }, 60000)
  it('René trained in plates brings more of them at once, collected from several passes', () => {
    expect(none.plates).toBe(2)
    const s = { ...untrained(), training: grownPapillote().training }
    expect(shifts(s, { helping: true }).plates).toBe(4)
    s.training.rene.hands = 1
    expect(shifts(s, { helping: true }).plates).toBe(3)
  }, 60000)
  it('training a cook to cook, training everybody, and practice all earn clearly more', () => {
    expect(shifts(taught('vendy', 'cook', 2)).profit).toBeGreaterThan(none.profit * 1.05)
    const plain = shifts(untrained(), { helping: true }).profit
    expect(shifts({ ...untrained(), training: grownPapillote().training }, { helping: true }).profit).toBeGreaterThan(plain * 1.25)
    expect(shifts({ ...untrained(), practice: grownPapillote().practice }, { helping: true }).profit).toBeGreaterThan(plain * 1.05)
  }, 60000)
  for (const kind of PRACTICE_KINDS) it(`every level of practice makes the player faster: ${kind}`, () => {
    const at = (level: number) => { const s = untrained(); if (level) s.practice[kind] = PRACTICE.goals[kind][level - 1]; return shifts(s, { helping: true, count: 4 }).pace('player', kind) }
    const plain = at(0)
    for (const level of [1, 2, 3]) expect(Math.abs(at(level) / plain - 1 - level * PRACTICE.step)).toBeLessThan(0.03)
  }, 60000)
})

// ---- Lines for the receipt

describe('practice on the receipt', () => {
  let html: (a: PapilloteSave['practice'], b: PapilloteSave['practice']) => string
  beforeAll(async () => {
    vi.stubGlobal('localStorage', { getItem: () => 'cs', setItem: () => {}, removeItem: () => {} })
    vi.stubGlobal('document', { documentElement: {}, images: [] })
    vi.stubGlobal('screen', { width: 1280, height: 720 })
    const { practiceHtml } = await import('../src/papillote/staffView')
    html = (a, b) => practiceHtml({ practice: a }, { practice: b })
    return () => vi.unstubAllGlobals()
  })
  const [walk] = PRACTICE.goals.walk, last = PRACTICE.goals.cook[2]
  it('says what was gained, and nothing about what was not', () => {
    const text = html({ walk: 0, cook: 1, table: 2 }, { walk: 3, cook: 6, table: 2 })
    expect(text).toContain('+3 kroky')
    expect(text).toContain('+5 jídel')
    expect(text).not.toContain(cs.skill.table)
    expect(text).not.toContain(cs.levelUp)
  })
  it('announces a new level with what it does', () => {
    const text = html({ walk: walk - 1, cook: 0, table: 0 }, { walk, cook: 0, table: 0 })
    expect(text).toContain(cs.levelUp)
    expect(text).toContain('o 8 % rychleji')
    expect(html({ walk: 0, cook: last - 1, table: 0 }, { walk: 0, cook: last, table: 0 })).toContain('o 24 % rychleji')
  })
  it('is empty when there is nothing to tell', () => {
    expect(html({ walk: 5, cook: last, table: 5 }, { walk: 5, cook: last + 9, table: 5 })).toBe('')
  })
})
it('both languages count properly', () => {
  expect([1, 3, 5, 0].map(n => cs.left.cook(n, String(n)))).toEqual(['ještě 1 jídlo', 'ještě 3 jídla', 'ještě 5 jídel', 'ještě 0 jídel'])
  expect([1, 2].map(n => en.gained.walk(n, String(n)))).toEqual(['+1 step', '+2 steps'])
})
