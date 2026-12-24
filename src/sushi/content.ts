/** Everything tunable in the sushi bar Kolem dokola, the third venue. */
import type { Tier } from '../game/content'

export type Kind = 'cucumber' | 'salmon' | 'avocado' | 'shrimp' | 'tuna'

/**
 * `price` = one plate, `sweep` = seconds the knife takes to cross the roll,
 * `cost` = coins to learn it; 0 = known from the start. A new kind pays off only because it sells for clearly more
 * than those before it: more kinds are harder to guess.
 */
export const ROLLS: Record<Kind, { price: number; sweep: number; cost: number }> = {
  cucumber: { price: 8, sweep: 4.8, cost: 0 },
  salmon: { price: 10, sweep: 4.4, cost: 0 },
  avocado: { price: 14, sweep: 4, cost: 600 },
  shrimp: { price: 18, sweep: 3.6, cost: 800 },
  tuna: { price: 23, sweep: 3.2, cost: 1000 },
}
export const KINDS = Object.keys(ROLLS) as Kind[]
export const FIRST_KINDS = KINDS.filter(k => ROLLS[k].cost === 0)

/**
 * The stars of a roll. `speed` = how many times faster the knife goes, which also gets the roll done sooner, so the pay grows less
 * than elsewhere. `uneven` = the marks lie anywhere on the roll instead of nearly the same distance apart.
 */
export const ROLL_TIER: Record<Tier, { pay: number; speed: number; uneven: boolean }> = {
  1: { pay: 1, speed: 1, uneven: false },
  2: { pay: 1.15, speed: 1, uneven: true },
  3: { pay: 1.3, speed: 1.3, uneven: false },
  4: { pay: 1.55, speed: 1.5, uneven: true },
}

/** Every roll needs rice, seaweed and its own filling. The sushi bar has its own stock. */
export type SushiStockId = 'rice' | 'nori' | Kind
/** Coins for as much as one roll takes. */
export const SUSHI_STOCK_PRICE: Record<SushiStockId, number> = { rice: 3, nori: 3, cucumber: 4, salmon: 8, avocado: 10, shrimp: 14, tuna: 18 }
export const SUSHI_STOCK_IDS = Object.keys(SUSHI_STOCK_PRICE) as SushiStockId[]
export const rollNeeds = (k: Kind): SushiStockId[] => ['rice', 'nori', k]

/**
 * Prices of the levels. `UPGRADE_STEP` says what each level brings. Covers cost more than any kind,
 * because they save plates only once there are many kinds.
 */
export type SushiUpgradeId = 'cat' | 'stools' | 'covers' | 'knife'
export const SUSHI_UPGRADES: Record<SushiUpgradeId, number[]> = {
  cat: [500, 1000],
  stools: [700, 1500],
  covers: [1100],
  knife: [600],
}
export const SUSHI_UPGRADE_IDS = Object.keys(SUSHI_UPGRADES) as SushiUpgradeId[]
/** `stackBonus` = bonus for each plate on the stack of a guest who got everything, as a share of what they ate. */
export const START = { seats: 4, laps: 3, tolerance: 0.025, stackBonus: 0.06 }
/** Stack bonus, seats, laps a plate stays fresh and the reach of a precise cut. */
export const UPGRADE_STEP: Record<SushiUpgradeId, number> = { cat: 0.02, stools: 1, covers: 1, knife: 0.01 }

/** How far the sushi bar has grown. */
export interface Setup {
  kinds: Kind[]
  seats: number
  /** Laps a plate stays on the belt. */
  laps: number
  /** How far from a mark a cut is still precise, as a share of the roll's length. */
  tolerance: number
  stackBonus: number
}

export const PACE = {
  shiftLength: 180, closingSoon: 30,
  /** Seconds a plate takes around the belt. */
  lap: 18,
  /** Places for plates on the belt. */
  places: 12,
  /** One plate more than there are cuts. */
  cuts: 3,
  /** How far a mark may stray from an even spacing. */
  stray: 0.07,
  /** Uneven marks keep this far from each other, so that even the fastest knife can cut them all in one go, and from the ends of the roll. */
  apart: 0.14, margin: 0.1,
  /** A second tap this soon after a cut is a slip of the finger. */
  cutPause: 0.2,
  /** Share of the price with one star, whatever the roll's tier. */
  crookedPay: 0.6,
  /** Seconds between two guests, when a seat is free. */
  gap: 3,
  smallest: 2, biggest: 5,
  /** Seconds a guest waits for one plate. */
  patience: 24,
  eat: 2.5,
  /** Seconds one plate takes a guest, waiting included; near closing time guests want only what they can manage. */
  perPlate: 10,
  /** How many times more an ingredient costs in the middle of a shift. */
  emergencyMarkup: 3,
}

/** The belt on the stage: the middle line of a rounded rectangle, followed clockwise from the top left. */
export const BELT = { x: 190, y: 280, w: 620, h: 354, r: 78 }
const across = BELT.w - 2 * BELT.r, down = BELT.h - 2 * BELT.r, arc = Math.PI * BELT.r / 2
const LENGTH = 2 * (across + down) + 4 * arc
/** The point at a share of the way around. */
export function beltPoint(share: number): { x: number; y: number } {
  let d = (((share % 1) + 1) % 1) * LENGTH
  const { x, y, w, h, r } = BELT, right = x + w, bottom = y + h
  const turn = (cx: number, cy: number, from: number) => {
    const a = from + d / r
    return { x: cx + r * Math.cos(a), y: cy + r * Math.sin(a) }
  }
  if (d < across) return { x: x + r + d, y }
  if ((d -= across) < arc) return turn(right - r, y + r, -Math.PI / 2)
  if ((d -= arc) < down) return { x: right, y: y + r + d }
  if ((d -= down) < arc) return turn(right - r, bottom - r, 0)
  if ((d -= arc) < across) return { x: right - r - d, y: bottom }
  if ((d -= across) < arc) return turn(x + r, bottom - r, Math.PI / 2)
  if ((d -= arc) < down) return { x, y: bottom - r - d }
  return (d -= down, turn(x + r, y + r, Math.PI))
}
/** Where guests sit; `belt` is the spot on the belt they reach to. */
export const SEATS: { x: number; y: number; side: 'top' | 'left' | 'right'; belt: number }[] = [
  ...[250, 418, 582, 750].map(x => ({ x, y: 186, side: 'top' as const, belt: Math.min(across, Math.max(0, x - BELT.x - BELT.r)) / LENGTH })),
  { x: 914, y: 452, side: 'right', belt: (across + arc + 500 - BELT.y - BELT.r) / LENGTH },
  { x: 86, y: 452, side: 'left', belt: (2 * across + down + 3 * arc + BELT.y + BELT.h - BELT.r - 500) / LENGTH },
]
/** New plates land as close as possible to the middle of the bottom side, in front of the board. */
export const DROP = (across + down + 2 * arc + across / 2) / LENGTH
