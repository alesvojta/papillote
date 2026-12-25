import { describe, expect, it } from 'vitest'
import { LOCKS } from '../src/papillote/build'
import { crowdOf, decorAt, decorGrade, effectOf, GROWN_STARS, progress, reaches, REPUTATION, satisfactionOf, SASHA_STARS, settle, unlocksAt, type Grades } from '../src/papillote/reputation'
import { bookShift, grownPapillote, missingForCritic, newPapillote, readPapillote, setupOf, STAFF_IDS, staffOf, TRAINED, type PapilloteSave } from '../src/papillote/save'
import type { ItemKind, Placed, Room, Visit } from '../src/papillote/types'
import { playSave, startedPapillote, type PlayerId } from './papillotePlayer'

/** Prints the way through the stars. */
const SHOW = false
const best: Grades = { wait: 1, harmony: 1, taste: 1, decor: 1 }, worst: Grades = { wait: 0, harmony: 0, taste: 0, decor: 0 }
const visit = (more: Partial<Visit> = {}): Visit => ({ party: 1, table: 1, fed: 2, hungry: 0, grades: best, ...more })
const many = (n: number, v = visit()) => Array.from({ length: n }, () => v)
const items = (...list: [ItemKind, number, number][]): Pick<Room, 'items'> => ({ items: list.map(([kind, x, y], i): Placed => ({ id: i + 1, kind, x, y, level: 1 })) })

describe('how content a table is', () => {
  it('goes from nothing to all, and the average guest changes nothing', () => {
    expect(satisfactionOf(best)).toBeCloseTo(1)
    expect(satisfactionOf(worst)).toBe(0)
    expect(Object.values(effectOf(visit({ grades: REPUTATION.par }))).every(n => n === 0)).toBe(true)
  })
  it('grows with everything guests like, and those who leave hungry only spoil it', () => {
    const sum = (v: Visit) => Object.values(effectOf(v)).reduce((a, b) => a + b, 0), middle = REPUTATION.par
    for (const k of ['wait', 'harmony', 'taste', 'decor'] as const) expect(sum(visit({ grades: { ...middle, [k]: 1 } })), k).toBeGreaterThan(0)
    expect(sum(visit({ fed: 1, hungry: 1 }))).toBeLessThan(0)
    expect(sum(visit({ fed: 0, hungry: 2, table: null }))).toBeGreaterThan(sum(visit({ fed: 0, hungry: 2 })))
  })
})

describe('decoration', () => {
  const table = { kind: 'table2', x: 6, y: 3 } as const
  it('reaches tables nearby', () => {
    const near = (kind: ItemKind, x: number, y: number) => reaches({ kind, x, y }, table)
    expect([near('flowers', 5, 2), near('flowers', 9, 3), near('flowers', 10, 3), near('flowers', 7, 5)]).toEqual([true, true, false, false])
    expect([near('lamp', 10, 3), near('lamp', 11, 3), near('picture', 7, -1), near('stove', 5, 3)]).toEqual([true, false, false, false])
    expect([near('carpet', 6, 2), near('carpet', 6, 4), near('carpet', 3, 3)]).toEqual([true, false, false])
  })
  it('counts every kind once, up to a limit', () => {
    const flowers = items(['flowers', 5, 3], ['flowers', 9, 3], ['flowers', 5, 2])
    expect(decorAt(flowers, table)).toEqual(['flowers'])
    const all = items(['flowers', 5, 3], ['lamp', 9, 3], ['carpet', 6, 2], ['picture', 7, 1])
    expect([decorGrade(items(), table), decorGrade(flowers, table) < 1, decorGrade(all, table)]).toEqual([0, true, 1])
  })
})

describe('stars', () => {
  it('an earned one is never lost, a bad shift only takes points', () => {
    const bad = settle({ stars: 3, points: 100 }, many(40, visit({ fed: 0, hungry: 2 })))
    expect(bad.after).toEqual({ stars: 3, points: 0 })
    expect([bad.star, bad.up, bad.down]).toEqual([null, null, 'hungry'])
  })
  it('come one at a time, and growing ends before the critic', () => {
    expect(settle({ stars: 1, points: 0 }, many(500))).toMatchObject({ star: 2, after: { stars: 2 } })
    const top = settle({ stars: GROWN_STARS, points: 0 }, many(500))
    expect([top.star, top.after.stars, progress(top.after)]).toEqual([null, GROWN_STARS, 1])
  })
  it('a shift without guests changes nothing', () => {
    expect(settle({ stars: 2, points: 50 }, [])).toMatchObject({ change: 0, up: null, down: null, star: null, after: { stars: 2, points: 50 } })
  })
  it('each brings something', () => {
    for (const stars of [2, 3, 4]) expect(unlocksAt(stars).length, String(stars)).toBeGreaterThan(1)
    expect([...unlocksAt(2), ...unlocksAt(3), ...unlocksAt(4)].filter(x => x !== 'sasha' && x !== 'critic').sort()).toEqual(Object.keys(LOCKS).sort())
    const s = newPapillote()
    expect(staffOf(s)).not.toContain('sasha')
    s.reputation.stars = SASHA_STARS
    expect(staffOf(s)).toContain('sasha')
  })
  it('the critic wants four of them and a full menu', () => {
    const s = grownPapillote()
    expect(missingForCritic(s)).toEqual([])
    s.menu.pop()
    expect(missingForCritic(s)).toEqual(['menu'])
    expect(missingForCritic(newPapillote())).toEqual(['stars', 'menu'])
  })
  it('survive saving, and a broken file gets no more than there is', () => {
    const s = grownPapillote(), read = (reputation: unknown) => readPapillote({ ...s, reputation })!.reputation
    expect(read({ stars: 3, points: 200 })).toEqual({ stars: 3, points: 200 })
    expect([read({ stars: 99, points: 0 }).stars, read({ stars: 2, points: 1e9 }).points, read(null)]).toEqual([5, REPUTATION.need[2] - 1, { stars: 1, points: 0 }])
  })
})

describe('guests', () => {
  it('more come with every star, but only as many as there are seats for', () => {
    const big = grownPapillote().room, small = startedPapillote(3).room, at = (stars: number, room: Room) => crowdOf({ stars, points: 0 }, room)
    for (const stars of [2, 3, 4]) expect(at(stars, big).guests, String(stars)).toBeGreaterThan(at(stars - 1, big).guests)
    expect(at(4, small)).toMatchObject({ by: 'seats' })
    expect(at(4, small).guests).toBeLessThan(at(4, big).guests)
  })
  it('the shift tells what it was like at every table', () => {
    const { result } = playSave(startedPapillote(3), 'skilled')
    const fed = result.visits!.reduce((sum, v) => sum + v.fed, 0)
    expect(fed).toBe(result.served)
    for (const v of result.visits!) for (const g of Object.values(v.grades)) { expect(g).toBeGreaterThanOrEqual(0); expect(g).toBeLessThanOrEqual(1) }
  })
  it('a famous restaurant still needs the player', { timeout: 60_000 }, () => {
    const lost = (who: PlayerId) => [1, 2, 3, 4, 5, 6].reduce((sum, seed) => sum + playSave(grownPapillote(), who, { seed }).result.lost, 0)
    const alone = lost('nobody'), helped = lost('skilled')
    if (SHOW) console.log({ alone, helped })
    expect(alone).toBeGreaterThan(helped * 1.5)
  })
})

it('a named combination has its own picture in a shift once it is found', () => {
  const s = newPapillote()
  s.room = grownPapillote().room
  s.dishes = [{ id: 1, main: 'beef', method: 'baked', side: 'cream', seasoning: 'herbs' }]
  s.menu = [1]
  expect(setupOf(s).menu[0].special).toBeNull()
  s.specials = grownPapillote().specials
  expect(setupOf(s).menu[0].special).toBeTruthy()
})

/** Shifts until each star in a room that grows only as the stars allow. Coins are left out, because their pace is tuned elsewhere. */
function journey(who: PlayerId, seed: number): number[] {
  const small = startedPapillote(3), grown = grownPapillote(), at: number[] = []
  const s: PapilloteSave = small
  for (let shift = 1; shift <= 60 && at.length < 3; shift++) {
    const { result } = playSave(s, who, { seed: seed * 1000 + shift }), { star } = bookShift(s, result, () => ((seed * 31 + shift * 17) % 97) / 97)
    if (!star) continue
    at.push(shift)
    if (star < 3) continue
    Object.assign(s, { room: grown.room, dishes: grown.dishes, menu: grown.menu.slice(0, 4), menuSize: 6, parts: grown.parts })
    for (const id of STAFF_IDS) for (const k of TRAINED[id]) s.training[id][k] = 1
  }
  return at
}
it('a decent player gets the stars in a reasonable number of shifts', { timeout: 120_000 }, () => {
  for (const who of ['beginner', 'skilled'] as const) {
    const runs = [1, 2, 3].map(seed => journey(who, seed))
    if (SHOW) console.log(who, JSON.stringify(runs))
    for (const run of runs) {
      expect(run.length, who).toBe(3)
      expect(run[0]).toBeGreaterThan(1)
      expect(run[2]).toBeLessThan(45)
    }
  }
})
