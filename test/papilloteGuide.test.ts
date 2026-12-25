import { describe, expect, it } from 'vitest'
import { move, place, PRICE, sell, spotsFor } from '../src/papillote/build'
import { PapilloteShift } from '../src/papillote/shift'
import { endStep, hintOf, noteSteps, secondStation, stepOf, suggestion } from '../src/papillote/guide'
import { cs, en } from '../src/papillote/guideTexts'
import { deleteDish, offer, saveDish, withdraw } from '../src/papillote/menu'
import { bookShift, GUIDE_STEPS, missingToOpen, newPapillote, readPapillote, setupOf, type PapilloteSave } from '../src/papillote/save'
import type { ItemKind, Parts, ShiftResult } from '../src/papillote/types'
import { startedPapillote } from './papillotePlayer'
import { seeded } from './seeded'

const CHICKEN: Parts = { main: 'chicken', method: 'pan', side: 'potato', seasoning: 'butter' }, COLD: Parts = { main: 'zucchini', method: 'cold', side: 'salad', seasoning: 'lemon' }
/** Leaving and coming back must not change anything. */
const reload = (s: PapilloteSave) => { const again = readPapillote(JSON.parse(JSON.stringify(s)))!; expect(again).toEqual(s); return again }
const step = (s: PapilloteSave, change: () => unknown) => { change(); noteSteps(s); const hint = hintOf(s); expect(hintOf(reload(s))).toBe(hint); return hint }
const put = (s: PapilloteSave, kind: ItemKind) => expect(place(s, kind, spotsFor(s.room, kind)[0])).toBeNull()
const furnish = (s: PapilloteSave) => { for (const k of [...s.boxes]) put(s, k) }
const remove = (s: PapilloteSave, kind: ItemKind) => sell(s, s.room.items.find(i => i.kind === kind)!.id)
const shift = (over: Partial<ShiftResult> = {}): ShiftResult => ({ earned: 700, spent: 100, served: 9, lost: 0, practice: { walk: 1, cook: 1, table: 1 }, ...over })

describe('the guide of Papillote', () => {
  it('comes with a stove, a board, a pass, three tables and no coins', () => {
    const s = newPapillote()
    expect([s.boxes, s.coins, s.guide]).toEqual([['stove', 'board', 'pass', 'table2', 'table2', 'table2'], 0, []])
    furnish(s)
    expect([s.boxes, s.room.items.length, s.coins]).toEqual([[], 6, 0])
  })
  it('goes step by step to the first shift and on to the first purchases, and then never comes back', () => {
    let s = newPapillote()
    expect(step(s, () => {})).toBe('build')
    expect(step(s, () => put(s, 'stove'))).toBe('build')
    expect(step(s, () => furnish(s))).toBe('first')
    expect(step(s, () => saveDish(s, CHICKEN))).toBe('second')
    expect(step(s, () => saveDish(s, COLD))).toBe('menu')
    expect(step(s, () => endStep(s, 'menu'))).toBe('open')
    expect(missingToOpen(s)).toEqual([])
    expect(step(s, () => bookShift(s, shift()))).toBe('again')
    expect(step(s, () => put(s, 'stove'))).toBe('taste')
    expect(step(s, () => s.tasted.push('chicken+pan' as never))).toBe(null)
    s = newPapillote()
    s.shifts = 2
    expect(hintOf(s)).toBe(null)
  })
  it('never teaches a step twice, whatever the player takes apart again', () => {
    const s = newPapillote()
    furnish(s); saveDish(s, CHICKEN); noteSteps(s)
    expect(hintOf(s)).toBe('second')
    expect(step(s, () => deleteDish(s, s.dishes[0]))).toBe('first')
    expect(s.guide).toEqual(['build', 'first'])
    saveDish(s, CHICKEN); saveDish(s, COLD); noteSteps(s); endStep(s, 'menu')
    expect(step(s, () => { for (const d of s.dishes) withdraw(s, d) })).toBe('offer')
    expect(step(s, () => { for (const d of [...s.dishes]) deleteDish(s, d) })).toBe('cook')
    expect(step(s, () => { saveDish(s, COLD); remove(s, 'board') })).toBe('cook')
    expect(step(s, () => saveDish(s, CHICKEN))).toBe('open')
  })
  it('takes the steps in any order and can be skipped', () => {
    const s = newPapillote()
    expect(step(s, () => { saveDish(s, COLD); saveDish(s, CHICKEN) })).toBe('build')
    expect(s.menu).toEqual([])
    // Without all the tables it goes on as well.
    expect(step(s, () => { put(s, 'stove'); put(s, 'pass'); put(s, 'table2') })).toBe('menu')
    expect(step(s, () => endStep(s, 'menu'))).toBe('offer')
    expect(step(s, () => s.dishes.map(d => offer(s, d)))).toBe('open')
    const lazy = newPapillote()
    for (const x of ['build', 'first', 'second', 'menu'] as const) { expect(stepOf(lazy)).toBe(x); endStep(lazy, x) }
    expect(hintOf(lazy)).toBe('place')
    expect(step(lazy, () => furnish(lazy))).toBe('cook')
    expect(step(lazy, () => saveDish(lazy, CHICKEN))).toBe('open')
  })
  it('always leads to an open restaurant, even with an empty purse', () => {
    const rng = seeded(5), one = <T>(list: readonly T[]) => list[Math.floor(rng() * list.length)]
    for (let game = 0; game < 60; game++) {
      const s = newPapillote()
      for (let i = 0; i < 40; i++) {
        const kind = one(['stove', 'board', 'oven', 'pass', 'table2', 'flowers'] as const), item = one(s.room.items), spot = one(spotsFor(s.room, kind)), dish = one(s.dishes)
        const all: (() => unknown)[] = [
          () => spot && place(s, kind, spot), () => item && sell(s, item.id), () => { const to = item && one(spotsFor(s.room, item.kind, item.id)); if (to) move(s, item.id, to) },
          () => saveDish(s, { main: one(['chicken', 'zucchini'] as const), method: one(['pan', 'cold', 'baked', 'grilled'] as const), side: one(['potato', 'salad'] as const), seasoning: one(['butter', 'lemon'] as const) }),
          () => dish && deleteDish(s, dish), () => dish && withdraw(s, dish), () => { const next = stepOf(s); if (next && rng() < 0.3) endStep(s, next) },
        ]
        one(all)()
        noteSteps(s)
        reload(s)
      }
      s.coins = 0
      // Only does what the guide says, and never pays for anything.
      for (let i = 0; hintOf(s) !== 'open'; i++) {
        expect(i, JSON.stringify(s)).toBeLessThan(20)
        const hint = hintOf(s)!
        if (hint === 'build' || hint === 'place') {
          const kind = s.boxes.find(k => spotsFor(s.room, k).length)
          if (kind) put(s, kind)
          else endStep(s, 'build')
          expect(hint === 'place' && !kind).toBe(false)
        } else if (hint === 'menu') endStep(s, 'menu')
        else if (hint === 'offer') { for (const d of s.dishes) if (!offer(s, d) && s.menu.length === s.menuSize) { withdraw(s, s.dishes.find(x => x.id === s.menu[0])!); offer(s, d) } }
        else {
          const ways = (['pan', 'cold', 'baked', 'grilled'] as const).filter(m => s.room.items.some(x => x.kind === ({ pan: 'stove', cold: 'board', baked: 'oven', grilled: 'grill' } as const)[m]))
          const parts = (['chicken', 'zucchini'] as const).flatMap(main => (['potato', 'salad'] as const).flatMap(side => (['butter', 'lemon'] as const).flatMap(seasoning => (ways.length ? ways : ['pan', 'cold'] as const).map(method => ({ main, side, seasoning, method })))))
          expect(parts.some(p => saveDish(s, p))).toBe(true)
        }
        noteSteps(s)
      }
      expect(missingToOpen(s)).toEqual([])
      expect(s.coins).toBe(0)
    }
  })
  it('suggests a second dish that differs from the first one', () => {
    const s = newPapillote()
    furnish(s)
    saveDish(s, CHICKEN)
    expect(suggestion(s)).toEqual({ main: 'zucchini', method: 'cold' })
    s.dishes = []; saveDish(s, COLD)
    expect(suggestion(s)).toEqual({ main: 'chicken', method: 'pan' })
    s.room.items = s.room.items.filter(i => i.kind !== 'stove')
    expect(suggestion(s)).toEqual({ main: 'chicken', method: 'cold' })
  })
  it('advises a second stove only when there are coins for it and only one stands there', () => {
    const s = startedPapillote(3)
    s.shifts = 1
    expect([secondStation(s), hintOf(s)]).toEqual([null, null])
    s.coins = PRICE.stove
    expect([secondStation(s), hintOf(s)]).toEqual(['stove', 'again'])
    withdraw(s, s.dishes[0])
    expect(secondStation(s)).toBe('board')
    offer(s, s.dishes[0]); put(s, 'stove')
    expect(secondStation(s)).toBe(null)
  })
  it('reads games from before the guide and with two tables', () => {
    const { guide, ...old } = newPapillote()
    const fresh = readPapillote({ ...old, boxes: ['stove', 'board', 'pass', 'table2', 'table2'] })!
    expect([fresh.boxes, fresh.guide, hintOf(fresh)]).toEqual([['stove', 'board', 'pass', 'table2', 'table2'], [], 'build'])
    const played = readPapillote({ ...old, boxes: [], shifts: 1, coins: 5000 })!
    expect([played.guide, hintOf(played)]).toEqual([[...GUIDE_STEPS], null])
    expect(readPapillote({ ...old, guide: ['menu', 'x', 7, 'menu'] })!.guide).toEqual(['menu'])
  })
  it('keeps the first of each work for the player only as long as it is told to', () => {
    const s = new PapilloteShift(setupOf(startedPapillote(3)), seeded(2)), first = { left: true }
    s.spared = w => first.left && w.kind === 'order'
    for (let i = 0; i < 1200; i++) s.tick(1 / 60)
    expect([s.open().some(w => w.kind === 'order'), s.parties.some(p => p.state === 'ordered')]).toEqual([true, false])
    first.left = false
    for (let i = 0; i < 300; i++) s.tick(1 / 60)
    expect(s.parties.some(p => p.state === 'ordered') || s.stats.lost > 0).toBe(true)
  })
  it('has all texts in both languages', () => {
    const shape = (o: object): object => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, typeof v === 'object' ? shape(v) : typeof v]))
    expect(shape(cs)).toEqual(shape(en))
  })
})
