/**
 * Where characters stand to use each part of the kitchen, and how they get there.
 * All stands share one open aisle, so straight lines never cross furniture.
 * Coordinates are in the 1280×720 stage.
 */
export interface Point { x: number; y: number }

/** One kitchen; the number of starting points says how many players it is for. */
export interface Stands {
  start: Point[]
  tables: Point[]
  plate(slot: number): Point
  pass: Point
  bin: Point
  crate: Point
  /** The hired waiter's own spots, beside the player's. */
  waiter?: { home: Point; plate(slot: number): Point }
}
export const SOLO: Stands = {
  start: [{ x: 420, y: 350 }],
  tables: [{ x: 325, y: 405 }],
  plate: slot => ({ x: 456 + slot * 66, y: 405 }),
  pass: { x: 500, y: 272 },
  bin: { x: 196, y: 250 },
  crate: { x: 620, y: 370 },
  waiter: { home: { x: 600, y: 272 }, plate: slot => ({ x: 474 + slot * 66, y: 390 }) },
}
/** Two tables above each other on the left, plates below, an open floor in the middle. */
export const DUO: Stands = {
  start: [{ x: 380, y: 340 }, { x: 380, y: 440 }],
  tables: [{ x: 256, y: 300 }, { x: 256, y: 480 }],
  plate: slot => ({ x: 320 + slot * 88, y: 484 }),
  pass: { x: 500, y: 272 },
  bin: { x: 602, y: 484 },
  crate: { x: 612, y: 370 },
}

/** Moves `from` toward `to` by at most `step`. Returns true on arrival. */
export function walk(from: Point, to: Point, step: number): boolean {
  const dx = to.x - from.x, dy = to.y - from.y
  const dist = Math.hypot(dx, dy)
  if (dist <= step) {
    from.x = to.x
    from.y = to.y
    return true
  }
  from.x += dx / dist * step
  from.y += dy / dist * step
  return false
}
