/** Plays Papillote from the empty room to the fourth star, to catch changes of prices, guests or stars that break its pace. */
import { expect, it } from 'vitest'
import { papilloteHouseBill } from '../src/game/save'
import { growSushi, journey, type Person } from './journey'
import { goals, growPapillote, starsAt } from './papilloteJourney'
import { playMany } from './papillotePlayer'

/** Set to true to see the numbers. */
const SHOW = false
const SEEDS = [0, 1, 2]
/** Shifts to each star: the least and the most. */
const PACE: Record<Person, [number, number][]> = { beginner: [[5, 11], [14, 26], [26, 40]], skilled: [[2, 6], [8, 14], [17, 27]] }

it.each(['beginner', 'skilled'] as Person[])('a %s gets the stars and builds everything in a reasonable number of shifts', who => {
  for (const seed of SEEDS) {
    const { s, days } = growPapillote(who, { seed, until: s => s.reputation.stars === 4 && !goals(s).length }), stars = starsAt(days)
    if (SHOW) console.log(who, seed, 'stars', stars.join(), 'all', days.length, '\n' + days.map((d, i) => `${i + 1} ★${d.stars} profit ${d.profit} tips ${d.result.tips} coins ${d.coins} points ${d.settled.change} fed ${d.result.served} lost ${d.result.lost} | ${d.bought.join(', ')}`).join('\n'))
    stars.forEach((at, i) => { expect(at).toBeGreaterThanOrEqual(PACE[who][i][0]); expect(at).toBeLessThanOrEqual(PACE[who][i][1]) })
    expect(days.length).toBeLessThanOrEqual(PACE[who][2][1] + 5)
    // It is the last venue, so there is no hurry to have everything.
    expect(days.length).toBeGreaterThanOrEqual(who === 'skilled' ? 24 : 30)
    // Something new after the first shift, and never a long wait for the next thing.
    expect(days[0].bought.length).toBeGreaterThan(0)
    for (let i = 0; i + 6 <= days.length; i++) expect(days.slice(i, i + 6).some(d => d.bought.length), `${seed}: ${i + 1}`).toBe(true)
    // It earns more as it grows, but not many times more.
    const [first, last] = [days.slice(0, 3), days.slice(-3)].map(l => l.reduce((n, d) => n + d.profit, 0) / 3)
    expect(last / first).toBeGreaterThan(1.8)
    expect(last / first).toBeLessThan(5)
    if (seed) continue
    const [nobody, beginner, skilled] = (['nobody', 'beginner', 'skilled'] as const).map(p => playMany(s, p, 20))
    if (SHOW) for (const r of [nobody, beginner, skilled]) console.log(r.profit, r.lost, r.mood, r.idle)
    // Even with everything built and everybody trained it matters who plays, and a beginner still loses hardly anybody.
    expect(beginner.profit).toBeGreaterThan(nobody.profit * 1.15)
    expect(skilled.profit).toBeGreaterThan(beginner.profit * 1.13)
    expect(beginner.profit).toBeLessThan(3200)
    expect(beginner.lost).toBeLessThan(4)
  }
}, 120_000)

it.each(['beginner', 'skilled'] as Person[])('a %s earns the fourth house soon after the sushi bar is grown', who => {
  const { save } = journey(who, 'turns')
  const { days } = growSushi(save.venues.sushi!, who, { shifts: 40, until: () => !!papilloteHouseBill(save) })
  if (SHOW) console.log(who, 'the fourth house after', days.length)
  expect(days.length).toBeGreaterThanOrEqual(3)
  expect(days.length).toBeLessThanOrEqual(14)
}, 60_000)
