/** Whether helping in Papillote pays off, and by how much, for a beginner and for a practised player. */
import { describe, expect, it } from 'vitest'
import { PACE, TRIALS, WAVES, type TrialId } from '../src/papillote/content'
import { cutOff } from '../src/papillote/room'
import { bookShift, grownPapillote } from '../src/papillote/save'
import type { ItemKind, Setup } from '../src/papillote/types'
import { line, playMany, playSave, startedPapillote, withNumbers, type Average, type Numbers, type Options, type PlayerId } from './papillotePlayer'

/** Set to true to see the numbers and the table of other numbers for the small room; it takes a minute or two on a free machine. */
const SHOW = false
const WHO: PlayerId[] = ['nobody', 'beginner', 'skilled']
/** One of the fixed rooms of the trial page instead of what the save has. */
const trial = (id: TrialId, change = (s: Setup) => s): Options => ({ change: () => change(TRIALS[id]) })

/**
 * CALIBRATE HERE. The user's second shift in the big trial room, 2026-12-25, on a computer. They calmed guests a lot.
 * One shift says little, so this is only compared roughly. Tips did not exist yet. More of them can be averaged here.
 */
const REAL_SHIFT = { room: 'grown' as TrialId, served: 36, lost: 0, profit: 860 - 284 }

describe('a simulated player in Papillote', () => {
  // The grown room gets more guests, because the save does not bring them by itself yet.
  it.each([['small', startedPapillote(3), undefined], ['grown', grownPapillote(), 18]] as const)('earns more by helping in the %s room, and more with practice', (_, save, crowd) => {
    const [nobody, beginner, skilled] = WHO.map(who => playMany(save, who, 14, { crowd }))
    expect(beginner.profit).toBeGreaterThan(nobody.profit * 1.03)
    expect(skilled.profit).toBeGreaterThan(beginner.profit)
    expect(beginner.lost).toBeLessThan(nobody.lost)
    expect(skilled.lost).toBeLessThan(nobody.lost)
    expect(skilled.idle).toBeLessThan(beginner.idle)
  }, 30_000)

  it('plays the shift of the save, leaves the save alone and hands back what can be booked', () => {
    const save = startedPapillote(), before = structuredClone(save), { report, result } = playSave(save, 'skilled', { seed: 3 })
    expect(save).toEqual(before)
    expect(playSave(save, 'skilled', { seed: 3 }).report).toEqual(report)
    expect(report.profit).toBe(result.earned - result.spent)
    expect(report.served).toBe(result.served)
    expect(Object.values(report.share).reduce((a, b) => a + b)).toBeCloseTo(1)
    expect(report.nothing + report.blocked).toBeLessThanOrEqual(report.idle)
    expect(result.practice.cook).toBe(report.done.cook)
    bookShift(save, result)
    expect(save).toMatchObject({ shifts: 1, coins: Math.max(0, report.profit) })
  })

  it('puts the real numbers back after trying others, even when it fails', () => {
    const before = structuredClone([PACE, WAVES])
    expect(() => withNumbers({ pace: { crowd: 99 }, waves: [] }, () => { expect(PACE.crowd).toBe(99); throw new Error('stop') })).toThrow('stop')
    expect([PACE, WAVES]).toEqual(before)
  })

  it('comes out roughly like the user', () => {
    const { room, served, lost, profit } = REAL_SHIFT, r = playMany(startedPapillote(), 'skilled', 14, trial(room))
    expect(Math.abs((r.profit - r.tips) / profit - 1)).toBeLessThan(0.25)
    expect(Math.abs(r.served / served - 1)).toBeLessThan(0.25)
    expect(Math.abs(r.lost - lost)).toBeLessThan(6)
  }, 30_000)
})

describe.runIf(SHOW)('numbers to look at', () => {
  const put = (...items: [ItemKind, number, number][]) => (s: Setup): Setup =>
    ({ ...s, room: { ...s.room, items: [...s.room.items, ...items.map(([kind, x, y], i) => ({ id: 50 + i, kind, x, y, level: 1 as const }))] } })
  it('today', () => {
    const rows: [string, () => ReturnType<typeof startedPapillote>, Options][] = [
      ['trial, small', startedPapillote, trial('start')], ['trial, big', startedPapillote, trial('grown')],
      ['save, 2 tables', () => startedPapillote(2), {}], ['save, 3 tables', () => startedPapillote(3), {}],
      ['save, grown, crowd as saved', grownPapillote, {}], ['save, grown, crowd 18', grownPapillote, { crowd: 18 }],
    ]
    console.log(rows.flatMap(([name, save, options]) => WHO.map(who => line(`${name}, ${who}`, playMany(save(), who, 100, options)))).join('\n'))
  }, 300_000)
  it('other numbers for the small room', () => {
    const same = put(), stove = put(['stove', 0, 6]), hall = (s: Setup): Setup => ({ ...s, room: { ...s.room, items: s.room.items.map(i => i.kind === 'table2' ? { ...i, x: 4 } : i) } }), table = (s: Setup) => put(['table2', 7, 5])(hall(s)), both = (s: Setup) => put(['stove', 0, 6])(table(s))
    const rows: [string, Numbers, (s: Setup) => Setup][] = [
      ['now', {}, same], ['crowd 13', { pace: { crowd: 13 } }, same], ['crowd 16', { pace: { crowd: 16 } }, same], ['patience 28', { pace: { patience: 28 } }, same],
      ['eat 5', { pace: { eat: 5 } }, same], ['outside 3', { pace: { outside: 3 } }, same], ['crowd 13, eat 5', { pace: { crowd: 13, eat: 5 } }, same],
      ['stove', {}, stove], ['table', {}, table], ['stove, table', {}, both],
      ['stove, table, crowd 12', { pace: { crowd: 12 } }, both], ['stove, table, crowd 13', { pace: { crowd: 13 } }, both], ['stove, table, crowd 15', { pace: { crowd: 15 } }, both],
    ]
    for (const [, , change] of rows) expect(cutOff(change(TRIALS.start).room)).toEqual([])
    const cell = (r: Average) => `${r.profit.toFixed(0)} | ${r.served.toFixed(1)} | ${r.lost.toFixed(1)} | ${(r.idle * 100).toFixed(0)} %`
    for (const [name, numbers, change] of rows) withNumbers(numbers, () => {
      const [nobody, beginner, skilled] = WHO.map(who => playMany(startedPapillote(), who, 100, trial('start', change)))
      console.log(`${name} | ${nobody.profit.toFixed(0)} | ${cell(beginner)} | ${cell(skilled)} | +${((skilled.profit / beginner.profit - 1) * 100).toFixed(1)} %`)
    })
  }, 900_000)
})
