/** The rules of composing dishes in Papillote, the fourth venue. No drawing and no texts. */
import type { DishFacts, Harmony, MainId, MethodId, Parts, SeasoningId, SideId, StationKind } from './types'

export const PARTS = {
  main: ['beef', 'chicken', 'salmon', 'zucchini', 'mushroom', 'pear'],
  method: ['pan', 'baked', 'grilled', 'cold'],
  side: ['potato', 'rice', 'bread', 'salad', 'cream'],
  seasoning: ['butter', 'lemon', 'garlic', 'herbs', 'honey'],
} as const satisfies { [K in keyof Parts]: readonly Parts[K][] }
export type PartKind = keyof Parts
/** No two parts share a name, so one is enough to tell which it is. */
export type PartId = MainId | MethodId | SideId | SeasoningId
export const PART_KINDS = Object.keys(PARTS) as PartKind[]
export const PART_IDS: PartId[] = PART_KINDS.flatMap(k => [...PARTS[k]])
export const ALL_DISHES: Parts[] = PARTS.main.flatMap(main => PARTS.method.flatMap(method => PARTS.side.flatMap(side => PARTS.seasoning.map(seasoning => ({ main, method, side, seasoning })))))
/** Tells the parts of one dish from those of another. */
export const partsKey = (p: Parts) => PART_KINDS.map(k => p[k]).join('+')

// ---- Prices and times

/** What each part costs in ingredients; the method adds only the oil and the charcoal. */
const COST: Record<PartId, number> = {
  beef: 9, chicken: 6, salmon: 8, zucchini: 3, mushroom: 4, pear: 3,
  pan: 0, baked: 0, grilled: 1, cold: 0,
  potato: 1, rice: 1, bread: 1, salad: 2, cream: 2,
  butter: 1, lemon: 1, garlic: 1, herbs: 1, honey: 2,
}
const METHOD: Record<MethodId, { station: StationKind; seconds: number }> = {
  pan: { station: 'stove', seconds: 8 }, baked: { station: 'oven', seconds: 10 }, grilled: { station: 'grill', seconds: 9 }, cold: { station: 'board', seconds: 6 },
}
/** Meat takes longer. */
const SLOWER: Partial<Record<MainId, number>> = { beef: 2, chicken: 1 }

export const PRICING = {
  base: 0,
  /** Paid for each coin of ingredients, and for the time: long cooking has to pay off, because it blocks the station. */
  perCost: 1.2, perSecond: .72, perSecondSquared: .024,
  /** On top of that for stations that have to be bought. Guests wait longer for their dishes, which costs tips and tables, so without this they would not be worth buying. */
  method: { pan: 0, baked: 5.5, grilled: 4.5, cold: 0 } satisfies Record<MethodId, number>,
  harmony: { 1: 0.8, 2: 1, 3: 1.25 } satisfies Record<Harmony, number>,
  /** A named combination on top of its harmony. */
  special: 1.15,
}

// ---- Harmony

type Pairs<A extends string, B extends string> = Record<A, Record<B, Fit>>
/** How two parts go together: they fit, it does not matter, or they clash. */
export type Fit = 1 | 0 | -1
const MAIN_METHOD: Pairs<MainId, MethodId> = {
  beef: { pan: 1, baked: 1, grilled: 1, cold: 0 },
  chicken: { pan: 1, baked: 1, grilled: 1, cold: 0 },
  salmon: { pan: 0, baked: 1, grilled: 1, cold: 1 },
  zucchini: { pan: 1, baked: 0, grilled: 1, cold: 1 },
  mushroom: { pan: 1, baked: 1, grilled: 0, cold: -1 },
  pear: { pan: 0, baked: 1, grilled: 0, cold: 1 },
}
const MAIN_SIDE: Pairs<MainId, SideId> = {
  beef: { potato: 1, rice: 0, bread: 1, salad: 0, cream: 1 },
  chicken: { potato: 1, rice: 1, bread: 0, salad: 1, cream: 0 },
  salmon: { potato: 1, rice: 1, bread: 0, salad: 1, cream: 0 },
  zucchini: { potato: 0, rice: 1, bread: 1, salad: 0, cream: -1 },
  mushroom: { potato: 1, rice: 1, bread: 1, salad: -1, cream: 1 },
  pear: { potato: -1, rice: 1, bread: 1, salad: 0, cream: 1 },
}
const MAIN_SEASONING: Pairs<MainId, SeasoningId> = {
  beef: { butter: 1, lemon: -1, garlic: 1, herbs: 0, honey: -1 },
  chicken: { butter: 0, lemon: 1, garlic: 1, herbs: 0, honey: 1 },
  salmon: { butter: 1, lemon: 1, garlic: -1, herbs: 1, honey: 0 },
  zucchini: { butter: 0, lemon: 0, garlic: 1, herbs: 1, honey: -1 },
  mushroom: { butter: 1, lemon: -1, garlic: 1, herbs: 1, honey: -1 },
  pear: { butter: 1, lemon: 0, garlic: -1, herbs: -1, honey: 1 },
}
const METHOD_SIDE: Pairs<MethodId, SideId> = {
  pan: { potato: 1, rice: 1, bread: 0, salad: 0, cream: 1 },
  baked: { potato: 1, rice: 0, bread: 0, salad: 0, cream: 0 },
  grilled: { potato: 0, rice: 0, bread: 1, salad: 1, cream: -1 },
  cold: { potato: -1, rice: 0, bread: 1, salad: 1, cream: 1 },
}
const METHOD_SEASONING: Pairs<MethodId, SeasoningId> = {
  pan: { butter: 1, lemon: 0, garlic: 1, herbs: 0, honey: 0 },
  baked: { butter: 0, lemon: 0, garlic: 0, herbs: 1, honey: 1 },
  grilled: { butter: 0, lemon: 1, garlic: 1, herbs: 1, honey: 0 },
  cold: { butter: -1, lemon: 1, garlic: 0, herbs: 1, honey: 1 },
}
const SIDE_SEASONING: Pairs<SideId, SeasoningId> = {
  potato: { butter: 1, lemon: 0, garlic: 1, herbs: 1, honey: -1 },
  rice: { butter: 0, lemon: 1, garlic: 0, herbs: 1, honey: 0 },
  bread: { butter: 1, lemon: 0, garlic: 1, herbs: 0, honey: 1 },
  salad: { butter: -1, lemon: 1, garlic: 0, herbs: 1, honey: 1 },
  cream: { butter: 0, lemon: -1, garlic: 0, herbs: 1, honey: 1 },
}
const TABLES: [PartKind, PartKind, Record<string, Record<string, Fit>>][] = [
  ['main', 'method', MAIN_METHOD], ['main', 'side', MAIN_SIDE], ['main', 'seasoning', MAIN_SEASONING],
  ['method', 'side', METHOD_SIDE], ['method', 'seasoning', METHOD_SEASONING], ['side', 'seasoning', SIDE_SEASONING],
]

/** Two parts as they are remembered in the save, for example `beef+pan`, always in the order of `PART_KINDS`. */
export type PairKey = string
export interface Pair { key: PairKey; a: PartId; b: PartId; fit: Fit }
/** The six pairs in a dish. */
export const pairsOf = (p: Parts): Pair[] => TABLES.map(([x, y, table]) => ({ key: `${p[x]}+${p[y]}`, a: p[x], b: p[y], fit: table[p[x]][p[y]] }))
/** Every pair there is, for checking a save. */
export const PAIR_KEYS: PairKey[] = TABLES.flatMap(([x, y]) => PARTS[x].flatMap(a => PARTS[y].map(b => `${a}+${b}`)))

/** Weighed so that a clash spoils more than one good pair makes up for. */
const CLASH = 2
const harmonyFrom = (points: number): Harmony => points >= 4 ? 3 : points >= 1 ? 2 : 1
const points = (fits: Fit[]) => fits.reduce((sum: number, f) => sum + (f < 0 ? -CLASH : f), 0)
export const harmonyOf = (p: Parts): Harmony => harmonyFrom(points(pairsOf(p).map(x => x.fit)))

// ---- Named combinations

const dish = (main: MainId, method: MethodId, side: SideId, seasoning: SeasoningId): Parts => ({ main, method, side, seasoning })
/** All of them have three hearts from their pairs alone. In the order of the cookbook. */
export const SPECIALS = {
  svickova: dish('beef', 'baked', 'cream', 'herbs'),
  tartare: dish('beef', 'cold', 'bread', 'garlic'),
  stroganoff: dish('beef', 'pan', 'cream', 'butter'),
  barbecue: dish('beef', 'grilled', 'bread', 'garlic'),
  sundayChicken: dish('chicken', 'baked', 'potato', 'butter'),
  caesar: dish('chicken', 'grilled', 'salad', 'garlic'),
  lemonChicken: dish('chicken', 'pan', 'rice', 'lemon'),
  papillote: dish('salmon', 'baked', 'potato', 'lemon'),
  gravlax: dish('salmon', 'cold', 'bread', 'herbs'),
  sushi: dish('salmon', 'cold', 'rice', 'lemon'),
  bruschetta: dish('zucchini', 'grilled', 'bread', 'garlic'),
  stuffed: dish('zucchini', 'baked', 'rice', 'herbs'),
  pancakes: dish('zucchini', 'pan', 'potato', 'garlic'),
  scramble: dish('mushroom', 'pan', 'bread', 'butter'),
  risotto: dish('mushroom', 'pan', 'rice', 'butter'),
  kulajda: dish('mushroom', 'pan', 'cream', 'herbs'),
  pearCloud: dish('pear', 'baked', 'cream', 'honey'),
  breadPudding: dish('pear', 'baked', 'bread', 'butter'),
  ricePudding: dish('pear', 'baked', 'rice', 'honey'),
  pearSalad: dish('pear', 'cold', 'salad', 'honey'),
} satisfies Record<string, Parts>
export type SpecialId = keyof typeof SPECIALS
export const SPECIAL_IDS = Object.keys(SPECIALS) as SpecialId[]
const BY_PARTS = new Map(SPECIAL_IDS.map(id => [partsKey(SPECIALS[id]), id]))
export const specialOf = (p: Parts): SpecialId | null => BY_PARTS.get(partsKey(p)) ?? null

// ---- What follows from the parts

const costOf = (p: Parts) => PART_KINDS.reduce((sum, k) => sum + COST[p[k]], 0)
const secondsOf = (p: Parts) => METHOD[p.method].seconds + (SLOWER[p.main] ?? 0)
export const stationOf = (method: MethodId) => METHOD[method].station
/** What a guest pays for the dish if it has this harmony. */
function priceFor(p: Parts, harmony: Harmony, special = false): number {
  const { base, perCost, perSecond, perSecondSquared, method } = PRICING, s = secondsOf(p)
  return Math.round((base + method[p.method] + costOf(p) * perCost + s * perSecond + s * s * perSecondSquared) * PRICING.harmony[harmony] * (special ? PRICING.special : 1))
}
export function factsOf(p: Parts): DishFacts & { special: SpecialId | null } {
  const harmony = harmonyOf(p), special = specialOf(p)
  return { station: stationOf(p.method), price: priceFor(p, harmony, !!special), cost: costOf(p), seconds: secondsOf(p), harmony, special }
}

// ---- What the player has found out

/** The part of the save that remembers tasting: known pairs and named combinations found. Both only ever grow. */
export interface Known { tasted: PairKey[]; specials: SpecialId[] }

export interface Estimate {
  station: StationKind; cost: number; seconds: number
  /** `fit` is null until the pair has been tasted. */
  pairs: (Omit<Pair, 'fit'> & { fit: Fit | null })[]
  /** The lowest and the highest it can still turn out to be; the same once every pair is known. */
  harmony: [Harmony, Harmony]; price: [number, number]
  known: boolean
  /** Only once found. */
  special: SpecialId | null
}
/** What may be shown about a dish without giving away anything the player has not tasted. */
export function estimate(p: Parts, { tasted, specials }: Known): Estimate {
  const facts = factsOf(p), seen = pairsOf(p).map(x => ({ ...x, fit: tasted.includes(x.key) ? x.fit : null }))
  const known = seen.every(x => x.fit !== null), special = facts.special && specials.includes(facts.special) ? facts.special : null
  const harmony = ([-1, 1] as Fit[]).map(f => harmonyFrom(points(seen.map(x => x.fit ?? f)))) as [Harmony, Harmony]
  return {
    station: facts.station, cost: facts.cost, seconds: facts.seconds, pairs: seen, harmony, known, special,
    price: special ? [facts.price, facts.price] : [priceFor(p, harmony[0]), priceFor(p, harmony[1])],
  }
}
/** A portion for tasting costs its ingredients; a dish the player already knows all about costs nothing. */
export const tastingPrice = (p: Parts, k: Known) => estimate(p, k).known ? 0 : costOf(p)

/** Writes down a named combination once all its pairs are known, so nobody pays for something already figured out. Returns it if it is new. */
export function discover(k: Known, p: Parts): SpecialId | null {
  const special = specialOf(p)
  if (!special || k.specials.includes(special) || !estimate(p, k).known) return null
  k.specials.push(special)
  return special
}
/** Pays for a portion and remembers its pairs. Null when there is nothing to find out or not enough coins. */
export function taste(k: Known & { coins: number }, p: Parts): { harmony: Harmony; fresh: SpecialId | null } | null {
  const price = tastingPrice(p, k)
  if (!price || k.coins < price) return null
  k.coins -= price
  for (const { key } of pairsOf(p)) if (!k.tasted.includes(key)) k.tasted.push(key)
  return { harmony: harmonyOf(p), fresh: discover(k, p) }
}

// ---- Names given by the player

export const NAME_LENGTH = 28
/** One line without invisible characters, cut to length; undefined when nothing is left. It still has to be escaped when shown. */
export function cleanName(typed: unknown): string | undefined {
  if (typeof typed !== 'string') return undefined
  const line = typed.replace(/\s+/g, ' ').replace(/\p{C}/gu, '').trim()
  return [...line].slice(0, NAME_LENGTH).join('').trim() || undefined
}
