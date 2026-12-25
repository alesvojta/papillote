/** Kinds of guests in Papillote and what each of them likes. No drawing and no texts; the numbers are in `content.ts`. */
import { TASTE } from './content'
import { estimate, factsOf, type Known } from './dishes'
import type { GuestKind, MainId, Parts } from './types'

export const GUEST_KINDS: GuestKind[] = ['meat', 'veggie', 'sweet', 'hurry', 'gourmet']
/** The two kinds that will come most in the next shift, the more frequent first. */
export type Coming = [GuestKind, GuestKind]

const MEAT: MainId[] = ['beef', 'chicken'], VEGETABLES: MainId[] = ['zucchini', 'mushroom']
/** Whether a guest of this kind finds what they like in the dish. */
export function suits(kind: GuestKind, p: Parts): boolean {
  switch (kind) {
    case 'meat': return MEAT.includes(p.main)
    case 'veggie': return VEGETABLES.includes(p.main)
    case 'sweet': return p.main === 'pear'
    case 'hurry': return factsOf(p).seconds <= TASTE.quick
    case 'gourmet': return factsOf(p).harmony === 3
  }
}
/** The same as far as the player can know: null when only tasting would tell. */
export function seemsToSuit(kind: GuestKind, p: Parts, known: Known): boolean | null {
  if (kind !== 'gourmet') return suits(kind, p)
  const [low, high] = estimate(p, known).harmony
  return low === 3 ? true : high < 3 ? false : null
}
/** Main ingredients nobody of this kind eats, as long as there is anything else. */
const AVOIDS: Partial<Record<GuestKind, MainId[]>> = { veggie: ['beef', 'chicken', 'salmon'] }

/** What a guest orders: something they like, or anything else rather than nothing. */
export function pick<T extends { parts: Parts }>(kind: GuestKind, menu: readonly T[], rng: () => number): { dish: T; suits: boolean } {
  const liked = menu.filter(d => suits(kind, d.parts)), eatable = menu.filter(d => !AVOIDS[kind]?.includes(d.parts.main))
  const from = liked.length ? liked : eatable.length ? eatable : menu
  return { dish: from[Math.floor(rng() * from.length)], suits: liked.length > 0 }
}

// ---- Who comes

/** How often each kind comes, out of 1. */
export const sharesOf = ([most, many]: Coming): Record<GuestKind, number> => {
  const { most: a, many: b } = TASTE.shares, rest = (1 - a - b) / (GUEST_KINDS.length - 2)
  return Object.fromEntries(GUEST_KINDS.map(k => [k, k === most ? a : k === many ? b : rest])) as Record<GuestKind, number>
}
export function drawKind(shares: Partial<Record<GuestKind, number>>, rng: () => number): GuestKind {
  const all = GUEST_KINDS.filter(k => shares[k]), sum = all.reduce((n, k) => n + shares[k]!, 0)
  let at = rng() * sum
  return all.find(k => (at -= shares[k]!) < 0) ?? all[all.length - 1] ?? GUEST_KINDS[0]
}
/** Who comes after a shift where `last` came: always mostly somebody else, so that the menu has a reason to change. */
export function nextComing([last]: Coming, rng: () => number): Coming {
  const one = (list: GuestKind[]) => list[Math.floor(rng() * list.length)], most = one(GUEST_KINDS.filter(k => k !== last))
  return [most, one(GUEST_KINDS.filter(k => k !== most))]
}
