import { describe, expect, it } from 'vitest'
import { newSave, openBistro, openPapillote, openSushi, parseSave } from '../src/game/save'
import { cs, en } from '../src/papillote/criticTexts'
import { CRITIC, judge, type Fault } from '../src/papillote/critic'
import { PACE } from '../src/papillote/content'
import { GROWN_STARS, MOST_STARS, REPUTATION, settle } from '../src/papillote/reputation'
import { bookShift, canInvite, criticComes, grownPapillote, invite, readPapillote, setupOf, settledBy, type PapilloteSave } from '../src/papillote/save'
import { PapilloteShift, type PapilloteEvent } from '../src/papillote/shift'
import type { CriticVisit, Setup, ShiftResult } from '../src/papillote/types'
import { growPapillote } from './papilloteJourney'
import { playSave, playShift, STEP, type PlayerId } from './papillotePlayer'
import { seeded } from './seeded'

/** Prints how often each person gets the star. */
const SHOW = false
const content: CriticVisit = { seated: true, dishes: [1, 2, 3].map(id => ({ id, hearts: 3 })), fed: 3, wait: 0.8, decor: 3 }
const result = (critic?: CriticVisit): ShiftResult => ({ earned: 100, spent: 40, served: 2, lost: 0, practice: { walk: 0, cook: 0, table: 0 }, visits: [], ...(critic && { critic }) })
const invited = () => { const s = grownPapillote(); invite(s); return s }
const reload = (s: PapilloteSave) => readPapillote(JSON.parse(JSON.stringify(s)))!
/** Runs a shift nobody helps with. */
function run(setup: Setup, seed = 1) {
  const s = new PapilloteShift(setup, seeded(seed)), events: { at: number; e: PapilloteEvent }[] = []
  while (!s.over) { s.tick(STEP); for (const e of s.drain()) events.push({ at: s.time, e }) }
  return { s, events, came: events.find(x => x.e.type === 'arrived' && x.e.party.critic)! }
}

describe('the invitation', () => {
  it('takes four stars and a full menu that can be cooked', () => {
    const s = grownPapillote()
    expect([canInvite(s), invite(s), criticComes(s), setupOf(s).critic]).toEqual([true, true, true, true])
    for (const spoil of [(s: PapilloteSave) => { s.reputation.stars = 3 }, (s: PapilloteSave) => { s.menu.pop() }, (s: PapilloteSave) => { s.room.items = s.room.items.filter(i => i.kind !== 'grill') }]) {
      const s = grownPapillote()
      spoil(s)
      expect([invite(s), s.invited, setupOf(s).critic]).toEqual([false, false, undefined])
    }
  })
  it('can be called off, and waits when the menu is no longer full', () => {
    const s = invited()
    invite(s, false)
    expect(criticComes(s)).toBe(false)
    invite(s)
    const dish = s.menu.pop()!
    expect([s.invited, setupOf(s).critic]).toEqual([true, undefined])
    bookShift(s, result())
    expect(s.invited).toBe(true)
    s.menu.push(dish)
    expect(criticComes(s)).toBe(true)
  })
  it('is good for one visit and can be repeated after a failure, which costs nothing', () => {
    const s = invited()
    for (let i = 0; i < 3; i++) {
      s.reputation.points = 200
      const coins = s.coins
      expect(bookShift(s, result({ ...content, fed: 0, wait: 0 }))).toMatchObject({ star: null, change: 0 })
      expect([s.reputation, s.coins - coins, s.invited]).toEqual([{ stars: GROWN_STARS, points: 200 }, 60, false])
      expect(invite(s)).toBe(true)
    }
  })
  it('makes no sense once there are five stars', () => {
    const s = grownPapillote()
    s.reputation.stars = MOST_STARS
    expect([canInvite(s), invite(s)]).toEqual([false, false])
  })
})

it('the verdict counts hearts in proper Czech', () => {
  const facts = { fed: 3, dishes: 3, wait: '', decor: 2, weakest: '', needsWait: '', needsHearts: 8, needsDecor: 2 }
  expect([3, 4, 5, 7].map(hearts => cs.why.harmony({ ...facts, hearts }).match(/srdíč\S+/)![0])).toEqual(['srdíčka', 'srdíčka', 'srdíček', 'srdíček'])
})

describe('the verdict', () => {
  const cases: [Fault, Partial<CriticVisit>][] = [
    ['table', { seated: false, dishes: [], fed: 0, wait: 0, decor: 0 }], ['hungry', { fed: 2, wait: 0 }], ['hungry', { dishes: [], fed: 0 }], ['wait', { wait: CRITIC.wait - 0.01 }],
    ['harmony', { dishes: [{ id: 1, hearts: 3 }, { id: 2, hearts: 3 }, { id: 3, hearts: 1 }] }], ['decor', { decor: CRITIC.decor - 1 }],
  ]
  it.each(cases)('without a star says why: %s', (why, spoiled) => {
    expect(judge({ ...content, ...spoiled })).toMatchObject({ passed: false, why })
    const facts = { fed: 2, dishes: 3, wait: '30 %', hearts: 7, decor: 1, weakest: 'Hruška', needsWait: '50 %', needsHearts: 8, needsDecor: 2 }
    for (const words of [cs, en]) expect(words.why[why](facts)).not.toMatch(/undefined|NaN/)
  })
  it('gives the star for just enough of everything', () => {
    const enough = { ...content, wait: CRITIC.wait, decor: CRITIC.decor, dishes: [2, 3, 3].map((hearts, id) => ({ id, hearts: hearts as 2 | 3 })) }
    expect(judge(enough)).toEqual({ passed: true, good: { wait: true, harmony: true, decor: true }, why: null })
  })
})

describe('the fifth star', () => {
  it('comes with the shift and stays', () => {
    const s = invited()
    s.reputation.points = 50
    expect(settledBy(s, result(content)).star).toBe(MOST_STARS)
    expect(bookShift(s, result(content))).toMatchObject({ star: MOST_STARS, after: { stars: MOST_STARS, points: 50 } })
    const hungry = Array.from({ length: 50 }, (_, i) => ({ party: i, table: 1, fed: 0, hungry: 2, grades: { wait: 0, harmony: 0, taste: 0, decor: 0 } }))
    expect(bookShift(s, { ...result(), visits: hungry })).toMatchObject({ star: null, after: { stars: MOST_STARS, points: 0 } })
    expect(reload(s).reputation).toEqual({ stars: MOST_STARS, points: 0 })
  })
  it('is given only to a venue with four', () => {
    expect(settle({ stars: 3, points: 0 }, [], true)).toMatchObject({ star: null, after: { stars: 3 } })
    expect(settle({ stars: MOST_STARS, points: REPUTATION.need[5] }, [], true).star).toBeNull()
  })
})

describe('saving', () => {
  it('keeps the invitation, the star and that the final scene is over', () => {
    const s = invited()
    expect(reload(s)).toEqual(s)
    bookShift(s, result(content))
    expect(reload(s)).toMatchObject({ invited: false, finale: false, reputation: { stars: MOST_STARS } })
    s.finale = true
    const whole = newSave()
    openBistro(whole); openSushi(whole)
    Object.assign(openPapillote(whole)!, s)
    expect(parseSave(JSON.stringify(whole))).toEqual(whole)
  })
  it('reads older and broken games', () => {
    const { invited: _, finale: __, ...old } = grownPapillote()
    expect(readPapillote(old)).toEqual(grownPapillote())
    expect(readPapillote({ ...old, invited: 'yes', finale: 1 })).toMatchObject({ invited: false, finale: false })
    expect(readPapillote({ ...old, reputation: { stars: 2, points: 0 }, invited: true, finale: true })).toMatchObject({ invited: false, finale: false })
  })
})

describe('the visit', () => {
  it('happens on time in every shift, however full, and orders three different dishes', () => {
    for (let seed = 1; seed <= 25; seed++) {
      const { s, came, events } = run({ ...setupOf(invited()), crowd: 60 }, seed), { critic } = s.result, left = events.find(x => x.e.type === 'judged')!
      expect(came.at).toBeCloseTo(CRITIC.comes, 0)
      expect(left.at).toBeLessThan(PACE.shiftLength)
      expect(critic!.seated).toBe(true)
      if (critic!.dishes.length) expect(new Set(critic!.dishes.map(d => d.id)).size).toBe(3)
    }
  })
  it('is in no number about guests', () => {
    const { s } = run({ ...setupOf(invited()), crowd: 0.001 }), { result } = s
    expect(result.critic).toMatchObject({ fed: 3, seated: true })
    const { result: r } = s, others = r.visits!.reduce((n, v) => n + v.fed, 0)
    expect([r.served, r.lost, r.content!.parties]).toEqual([others, 0, r.visits!.length])
    expect(r.earned).toBeGreaterThan(r.spent)
  })
  it('ends hungry without cooks, and nothing has been spent', () => {
    const s = run({ ...setupOf(invited()), staff: [], crowd: 0.001 }).s
    expect(judge(s.critic!).why).toBe('hungry')
    expect([s.stats.spent, s.stats.earned, s.stats.lost]).toEqual([0, 0, s.visits.reduce((n, v) => n + v.hungry, 0)])
  })
  it('gives back the ingredients of what was cooked for nothing', () => {
    const s = new PapilloteShift({ ...setupOf(invited()), crowd: 0.001 }, seeded(1))
    let cooked = 0
    s.spared = w => w.kind === 'carry'
    while (!s.over) { s.tick(STEP); cooked += s.drain().filter(e => e.type === 'cooked').length }
    expect(cooked).toBeGreaterThanOrEqual(3)
    expect([s.critic!.fed, s.stats.earned, s.stats.spent]).toEqual([0, 0, s.stats.wasted])
  })
  it('is a failure when all tables stay taken, never a lost invitation', () => {
    const setup = setupOf(invited()), s = new PapilloteShift({ ...setup, critic: true }, seeded(1))
    // Used tables nobody clears.
    s.spared = w => w.kind === 'clear'
    for (const i of setup.room.items) if (i.kind.startsWith('table')) s.used.set(i.id, 0)
    playShift(s, null, seeded(2))
    expect(judge(s.result.critic!).why).toBe('table')
    const before = invited()
    expect(bookShift(before, s.result).star).toBeNull()
    expect(before.invited).toBe(false)
  })
  it('without the critic nothing about the shift changes', () => {
    const plain = setupOf(grownPapillote())
    expect('critic' in plain).toBe(false)
    const a = run(plain, 7).s.result, b = run({ ...plain, critic: false }, 7).s.result
    expect(a).toEqual(b)
    expect('critic' in a).toBe(false)
  })
})

it('a good venue mostly gets the star, a careless one mostly does not', { timeout: 120_000 }, () => {
  const { s } = growPapillote('skilled', { until: s => s.reputation.stars === 4 && s.dishes.length >= 6 && s.menuSize === 6 })
  s.menu = s.dishes.slice(-6).map(d => d.id)
  expect(invite(s)).toBe(true)
  const rate = (save: PapilloteSave, who: PlayerId, n = 40) => Array.from({ length: n }, (_, i) => judge(playSave(save, who, { seed: 500 + i }).result.critic!).passed).filter(Boolean).length / n
  const bare = structuredClone(s)
  bare.room.items = bare.room.items.filter(i => !['flowers', 'lamp', 'picture', 'carpet'].includes(i.kind))
  const rates = { skilled: rate(s, 'skilled'), beginner: rate(s, 'beginner'), nobody: rate(s, 'nobody'), bare: rate(bare, 'skilled') }
  if (SHOW) console.log(rates)
  expect(rates.skilled).toBeGreaterThan(0.72)
  // The venue is far from finished by now, and the invitation can be repeated.
  expect(rates.beginner).toBeGreaterThan(0.3)
  expect(rates.nobody).toBeLessThan(0.5)
  expect(rates.skilled).toBeGreaterThan(rates.nobody + 0.25)
  expect(rates.bare).toBe(0)
})
