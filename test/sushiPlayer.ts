/** A simulated person in the sushi bar. Plays any shift it is given, so it does not care how the shift was set up. */
import { KINDS, ROLLS, SUSHI_UPGRADE_IDS, type Kind, type SushiUpgradeId } from '../src/sushi/content'
import { buyRolls, buySushiUpgrade, emergencyCost, learnKind, missingFor, rescueSushi, rollsLeft, sushiUpgradePrice, type SushiSave } from '../src/sushi/save'
import type { SushiShift } from '../src/sushi/shift'

export const STEP = 0.02

export interface Habits {
  /** Spread of taps around a mark, in seconds. */
  aim: number
  /** Seconds to read the wishes of one guest, or to look over the belt. */
  glance: number
  /** Seconds to decide on a roll after looking around, and to reach for it. */
  think: number
}
export const PLAYERS = {
  beginner: { aim: 0.11, glance: 0.7, think: 1.2 },
  /** Close to the user's own shift of 2026-12-24. */
  skilled: { aim: 0.07, glance: 0.5, think: 0.7 },
} satisfies Record<string, Habits>

/**
 * Eyes are on the knife while cutting. After each roll the person looks at the guests one by one, then at the belt,
 * thinks, and cuts what seems to be missing. By then the first guests may already want something else.
 */
export function play(s: SushiShift, { aim, glance, think }: Habits, rng: () => number) {
  const normal = () => (rng() + rng() + rng() + rng() - 2) * 1.73
  /** How much each kind is missing, as far as the person has noticed in this look around. */
  let missing = new Map<Kind, number>()
  const note = (kind: Kind | null, n: number) => { if (kind) missing.set(kind, (missing.get(kind) ?? 0) + n) }
  /** Seats still to look at; the belt comes after the last one. */
  let seats: number[] = [], stage: 'guests' | 'belt' | 'choice' = 'guests', wait = 0
  const lookAround = () => {
    missing = new Map()
    seats = s.guests.map(g => g.seat).sort((a, b) => a - b)
    stage = seats.length ? 'guests' : 'belt'
    wait = glance
  }
  const look = () => {
    if (stage === 'guests') {
      const seat = seats.shift(), g = s.guests.find(g => g.seat === seat)
      // What they want now is more urgent than what comes after.
      if (g) { note(s.craving(g), 1.5); note(s.later(g), 1) }
      if (!seats.length) stage = 'belt'
      wait = glance
    } else if (stage === 'belt') {
      for (const p of s.belt) if (p && !p.last) note(p.kind, -1)
      stage = 'choice'
      wait = think
    } else {
      const need = (k: Kind) => missing.get(k) ?? 0
      // What ran out is bought on the spot; without coins it has to be something else.
      const best = s.setup.kinds.filter(k => s.purse >= emergencyCost(missingFor(s.stock, k))).sort((a, b) => need(b) - need(a))[0]
      if (best && need(best) > 0.5) s.choose(best)
      lookAround()
    }
  }

  let off = normal() * aim, busy = 0, full = 0, ticks = 0
  lookAround()
  while (!s.over) {
    s.tick(STEP)
    ticks++
    if (s.waiting.length) full++
    const r = s.roll
    if (!r) {
      if ((wait -= STEP) < 0) look()
      continue
    }
    busy++
    const left = r.marks.filter(m => m.cut === null).sort((a, b) => a.at - b.at)
    const at = r.way > 0 ? left[0].at : left[left.length - 1].at, past = (r.knife - at) * r.way * ROLLS[r.kind].sweep
    if (past < off || r.pause > 0) continue
    s.cut()
    off = normal() * aim
    if (!s.roll) lookAround()
  }
  return { ...s.stats, busy: busy / ticks, full: full / ticks }
}

/** Rolls a person has ready for a shift, all kinds together. */
const ROLLS_READY = 26
/** What the person buys before a shift. Returns the gift from the neighbour. */
export function restock(s: SushiSave) {
  const gift = rescueSushi(s), enough = Math.ceil(ROLLS_READY / s.kinds.length) + 1
  for (let more = true; more;) more = s.kinds.map(k => rollsLeft(s.stock, k) < enough && buyRolls(s, k, 1)).some(x => x)
  return gift
}

/** Something to learn or to buy between shifts. */
export type Goal = Kind | SushiUpgradeId
const isKind = (g: Goal): g is Kind => g in ROLLS
export const priceOf = (s: SushiSave, g: Goal) => isKind(g) ? (s.kinds.includes(g) ? null : ROLLS[g].cost) : sushiUpgradePrice(s, g)
export const buy = (s: SushiSave, g: Goal) => isKind(g) ? learnKind(s, g) : buySushiUpgrade(s, g)
/** What is left to buy, the cheapest first. */
export const goals = (s: SushiSave) => [...KINDS, ...SUSHI_UPGRADE_IDS].filter(g => priceOf(s, g) !== null).sort((a, b) => priceOf(s, a)! - priceOf(s, b)!)
