/**
 * The reputation of Papillote: how content each table was, what that does to the stars, what the stars unlock and how many
 * guests they bring. No drawing. Every number is in `REPUTATION` and `DECOR`, except for the stars things need, which are
 * `LOCKS` in `build.ts`.
 */
import { LOCKS, type Lockable } from './build'
import { isTable } from './room'
import { FOOTPRINT, SEATS, type DecorKind, type ItemKind, type Placed, type Room, type Visit } from './types'

/** What makes guests content. */
export type Pleasure = 'wait' | 'harmony' | 'taste' | 'decor'
/** Everything that moves the reputation: the four above, and guests who left a table or the street without a dish. */
export type Reason = Pleasure | 'hungry' | 'queue'
export type Grades = Record<Pleasure, number>
export interface Reputation { stars: number; /** On the way to the next star. */ points: number }

export const REPUTATION = {
  /** How much each part of being content weighs, out of 1. */
  weight: { wait: 0.5, harmony: 0.2, taste: 0.2, decor: 0.1 } as Grades,
  /** Grades, 0 to 1, that neither raise nor lower the reputation: half of the patience left, two hearts, a favourite dish for most guests, little decoration. */
  par: { wait: 0.5, harmony: 0.5, taste: 0.6, decor: 0.25 } as Grades,
  /** Points for one entirely content guest above the par, and what one who left hungry takes, from a table or already from the street. */
  guest: 10, hungry: 5, queue: 2,
  /** Points from each star to the next one. At four stars growing ends: the points only say how much people talk about the place. */
  need: { 1: 180, 2: 420, 3: 1000, 4: 600, 5: 600 } as Record<number, number>,
  /** Guests a minute with each number of stars, from no points to all of them. */
  crowd: { 1: [10, 14], 2: [14, 18], 3: [18, 22], 4: [22, 26], 5: [24, 28] } as Record<number, readonly [number, number]>,
  /** How often parties of one, two and up to six come. Word gets round, so bigger ones come with every star, as far as there are tables for them. */
  sizes: { 1: [2, 6, 2, 3, 1, 1], 2: [2, 6, 2, 4, 1, 1], 3: [2, 5, 3, 5, 2, 2], 4: [1, 3, 3, 5, 3, 4], 5: [1, 3, 3, 5, 3, 4] } as Record<number, readonly number[]>,
  /** How long guests put up with waiting, against the beginning. People expect more of a famous place, so a trained staff alone is not enough. */
  patience: { 1: 1, 2: 0.95, 3: 0.85, 4: 0.75, 5: 0.75 } as Record<number, number>,
  /** However well known, no more guests a minute come than this, for the whole room and for each seat in it. */
  seats: { room: 3.5, each: 1.25 },
}
/** Growing ends here; the fifth star is given by the critic. */
export const GROWN_STARS = 4
export const MOST_STARS = 5
/** Stars that bring Saša. */
export const SASHA_STARS = 3

export const DECOR = {
  /** How far from a thing a table can stand and still have something from it, in squares; 0 = on it, 1 = right beside it, corners included. */
  reach: { flowers: 1, lamp: 2, picture: 2, carpet: 0 } as Record<DecorKind, number>,
  /** So many different kinds are all a table can enjoy. A second one of the same kind adds nothing. */
  full: 3,
}

// ---- Decoration

export const isDecor = (k: ItemKind): k is DecorKind => k in DECOR.reach
type Spot = Pick<Placed, 'kind' | 'x' | 'y'>
const gap = (a: number, wide: number, b: number, other: number) => Math.max(0, b - (a + wide - 1), a - (b + other - 1))
export function reaches(decor: Spot, table: Spot): boolean {
  if (!isDecor(decor.kind)) return false
  const a = FOOTPRINT[decor.kind], b = FOOTPRINT[table.kind], far = DECOR.reach[decor.kind]
  const over = gap(decor.x, a.w, table.x, b.w) || gap(decor.y, a.h, table.y, b.h)
  // On a carpet means on it, not next to it.
  return far ? Math.max(gap(decor.x, a.w, table.x, b.w), gap(decor.y, a.h, table.y, b.h)) <= far : !over
}
/** Kinds of decoration guests at this place would enjoy, each once. */
export const decorAt = ({ items }: Pick<Room, 'items'>, table: Spot): DecorKind[] => [...new Set(items.filter(i => reaches(i, table)).map(i => i.kind as DecorKind))]
/** The grade for decoration, 0 to 1. */
export const decorGrade = (room: Pick<Room, 'items'>, table: Spot) => Math.min(1, decorAt(room, table).length / DECOR.full)

// ---- One table

const KEYS = Object.keys(REPUTATION.weight) as Pleasure[]
/** How content guests with these grades are, 0 to 1. */
export const satisfactionOf = (g: Grades) => KEYS.reduce((sum, k) => sum + REPUTATION.weight[k] * g[k], 0)

/** What one table does to the reputation, by reason. */
export function effectOf(v: Visit): Record<Reason, number> {
  const out: Record<Reason, number> = { wait: 0, harmony: 0, taste: 0, decor: 0, hungry: 0, queue: 0 }
  if (v.hungry) out[v.table === null ? 'queue' : 'hungry'] = -v.hungry * (v.table === null ? REPUTATION.queue : REPUTATION.hungry)
  // Whoever left with somebody hungry does not praise the place, however good the dishes were.
  else for (const k of KEYS) out[k] = v.fed * REPUTATION.guest * REPUTATION.weight[k] * (v.grades[k] - REPUTATION.par[k])
  return out
}

// ---- A whole shift

export interface Settled {
  before: Reputation; after: Reputation
  /** Points gained or lost by the shift. At the ends of the scale less of it may count. */
  change: number
  /** What the change is made of, and the main thing that raised it and lowered it, if anything worth a word did. */
  by: Record<Reason, number>; up: Pleasure | null; down: Reason | null
  /** The number of stars if there is a new one. */
  star: number | null
}
/** How a finished shift changes the reputation. A star, once earned, stays; a bad shift only takes points on the way to the next one. `fifth` = the critic was content. */
export function settle(before: Reputation, visits: readonly Visit[], fifth = false): Settled {
  const by: Record<Reason, number> = { wait: 0, harmony: 0, taste: 0, decor: 0, hungry: 0, queue: 0 }
  for (const v of visits) for (const [k, n] of Object.entries(effectOf(v))) by[k as Reason] += n
  const sorted = (Object.entries(by) as [Reason, number][]).sort((a, b) => b[1] - a[1]), best = sorted[0], worst = sorted[sorted.length - 1]
  const change = Math.round(sorted.reduce((sum, [, n]) => sum + n, 0)), need = REPUTATION.need[before.stars], points = Math.max(0, before.points + change)
  const main = { up: best[1] >= 1 ? best[0] as Pleasure : null, down: worst[1] <= -1 ? worst[0] : null }
  if (fifth && before.stars === GROWN_STARS) return { before: { ...before }, after: { stars: MOST_STARS, points: Math.min(points, REPUTATION.need[MOST_STARS]) }, change, by, ...main, star: MOST_STARS }
  const star = before.stars < GROWN_STARS && points >= need ? before.stars + 1 : null
  // What is over counts towards the next star, but one shift never brings two.
  const after = star ? { stars: star, points: Math.min(points - need, REPUTATION.need[star] - 1) } : { stars: before.stars, points: Math.min(points, need) }
  return { before: { ...before }, after, change, by, ...main, star }
}
/** How far it is to the next star, 0 to 1. */
export const progress = ({ stars, points }: Reputation) => Math.min(1, points / REPUTATION.need[stars])

// ---- What it brings

/** What the shift needs to know about the reputation. */
export const guestsFor = (r: Reputation, room: Pick<Room, 'items'>) => ({ crowd: crowdOf(r, room).guests, sizes: REPUTATION.sizes[r.stars], patience: REPUTATION.patience[r.stars] })
/** Guests a minute in the next shift, and whether the reputation or the number of seats is what limits it. */
export function crowdOf(r: Reputation, room: Pick<Room, 'items'>): { guests: number; by: 'fame' | 'seats' } {
  const [from, to] = REPUTATION.crowd[r.stars], seats = room.items.reduce((sum, i) => sum + (isTable(i.kind) ? SEATS[i.kind] : 0), 0)
  const fame = from + (to - from) * progress(r), space = REPUTATION.seats.room + REPUTATION.seats.each * seats
  return space < fame ? { guests: space, by: 'seats' } : { guests: fame, by: 'fame' }
}
export type Unlock = Lockable | 'sasha' | 'critic'
/** What a star brings, in the order worth showing. */
export function unlocksAt(stars: number): Unlock[] {
  const people: Unlock[] = [...(stars === SASHA_STARS ? ['sasha' as const] : []), ...(stars === GROWN_STARS ? ['critic' as const] : [])]
  return [...people, ...(Object.keys(LOCKS) as Lockable[]).filter(k => LOCKS[k] === stars)]
}
