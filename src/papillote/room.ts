/** Finding the way around the room, without any drawing. The shift walks by it and building checks rooms with it. */
import type { Point } from '../game/movement'
import { doorOf, FOOTPRINT, SEATS, type ItemKind, type Placed, type Room, type TableKind } from './types'

/** One square of the room. People stand in the middle of it, so it is also a point. */
export interface Square { x: number; y: number }

export const isTable = (kind: ItemKind): kind is TableKind => kind in SEATS
/** People walk over carpets and under pictures. */
export const isSolid = (kind: ItemKind) => kind !== 'carpet' && kind !== 'picture'
/** Things somebody has to get to. */
export const isUsed = (kind: ItemKind) => isTable(kind) || ['stove', 'oven', 'grill', 'board', 'pass'].includes(kind)

/** All squares a thing takes up. */
export function squaresOf({ kind, x, y }: Pick<Placed, 'kind' | 'x' | 'y'>): Square[] {
  const { w, h } = FOOTPRINT[kind]
  return Array.from({ length: w * h }, (_, i) => ({ x: x + i % w, y: y + Math.floor(i / w) }))
}
/** Chairs of a table, row by row, the left one first. */
export const chairsOf = (table: Pick<Placed, 'kind' | 'x' | 'y'>): Square[] =>
  squaresOf(table).filter(s => s.x === table.x || s.x === table.x + FOOTPRINT[table.kind].w - 1)

const SIDES = [[0, -1], [1, 0], [0, 1], [-1, 0]], CORNERS = [[1, -1], [1, 1], [-1, 1], [-1, -1]]

/** The floor of one room as it stands. After anything moves, make a new one. */
export class Floor {
  readonly door: Square
  /** Free squares one can walk to from the door. */
  readonly squares: Square[]
  private readonly cols: number
  private readonly rows: number
  private readonly free: boolean[]
  private readonly reached: Set<number>

  constructor(room: Room) {
    this.cols = room.cols
    this.rows = room.rows
    this.free = Array(room.cols * room.rows).fill(true)
    for (const item of room.items) if (isSolid(item.kind)) for (const s of squaresOf(item)) if (this.inside(s)) this.free[this.index(s)] = false
    this.door = doorOf(room)
    const { cost } = this.spread(this.isFree(this.door) ? [this.door] : [])
    this.squares = cost.flatMap((c, i) => c < Infinity ? [this.square(i)] : [])
    this.reached = new Set(this.squares.map(s => this.index(s)))
  }
  isFree(s: Square) { return this.inside(s) && this.free[this.index(s)] }
  /** Squares next to a thing from which people use it. Empty when nobody can get there from the door. */
  beside(item: Pick<Placed, 'kind' | 'x' | 'y'>): Square[] { return this.around(squaresOf(item)) }
  /** Reachable squares sharing a side with any of these. */
  around(squares: Square[]): Square[] {
    const found = new Set(squares.flatMap(s => SIDES.map(([x, y]) => ({ x: s.x + x, y: s.y + y }))).filter(s => this.inside(s)).map(s => this.index(s)))
    return [...found].filter(i => this.reached.has(i)).map(i => this.square(i))
  }
  /**
   * The shortest way to the nearest of the targets, both ends included. People go diagonally too, but never cut a corner.
   * `from` may lie anywhere between two squares, so a walk can change its aim at any moment. `extra` makes some targets
   * less welcome, in squares walked. Null when there is no way.
   */
  path(from: Point, to: Square[], extra: (s: Square) => number = () => 0): Square[] | null {
    const { cost, next } = this.spread(to.filter(s => this.isFree(s)), extra)
    const total = (s: Square) => Math.hypot(s.x - from.x, s.y - from.y) + cost[this.index(s)]
    const start = [Math.floor(from.x), Math.ceil(from.x)].flatMap(x => [Math.floor(from.y), Math.ceil(from.y)].map(y => ({ x, y })))
      .filter(s => this.isFree(s)).sort((a, b) => total(a) - total(b))[0]
    if (!start || total(start) === Infinity) return null
    const way = [start]
    for (let i = next[this.index(start)]; i >= 0; i = next[i]) way.push(this.square(i))
    return way
  }

  /** Squares walked from anywhere to the nearest of the targets, `Infinity` when there is no way. */
  distanceTo(to: Square[]): (from: Square) => number {
    const { cost } = this.spread(to.filter(s => this.isFree(s)))
    return s => cost[this.index(s)]
  }

  /** How far each square is from the nearest target, and which square leads there. */
  private spread(to: Square[], extra: (s: Square) => number = () => 0) {
    const cost: number[] = Array(this.free.length).fill(Infinity), next: number[] = Array(this.free.length).fill(-1)
    const queue = to.map(s => this.index(s))
    to.forEach((s, i) => { cost[queue[i]] = extra(s) })
    for (let i = queue.shift(); i !== undefined; i = queue.shift()) {
      const s = this.square(i)
      const reach = (x: number, y: number, step: number) => {
        const n = this.index({ x, y })
        if (cost[i] + step >= cost[n] - 1e-9) return
        cost[n] = cost[i] + step
        next[n] = i
        if (!queue.includes(n)) queue.push(n)
      }
      for (const [x, y] of SIDES) if (this.isFree({ x: s.x + x, y: s.y + y })) reach(s.x + x, s.y + y, 1)
      for (const [x, y] of CORNERS) {
        if ([{ x: s.x + x, y: s.y + y }, { x: s.x + x, y: s.y }, { x: s.x, y: s.y + y }].every(c => this.isFree(c))) reach(s.x + x, s.y + y, Math.SQRT2)
      }
    }
    return { cost, next }
  }
  private inside({ x, y }: Square) { return x >= 0 && y >= 0 && x < this.cols && y < this.rows }
  private index({ x, y }: Square) { return y * this.cols + x }
  private square(i: number): Square { return { x: i % this.cols, y: Math.floor(i / this.cols) } }
}

/** Things nobody can get to from the door; the room works only when there are none. Everything counts when the door is blocked. */
export function cutOff(room: Room): Placed[] {
  const floor = new Floor(room)
  return room.items.filter(i => isUsed(i.kind) && !floor.beside(i).length)
}

/** Moves a person along the way ahead, using up what they reach. Returns how far they got. */
export function follow(person: { at: Point; path: Point[] }, step: number): number {
  let left = step
  while (person.path.length && left > 0) {
    const [to] = person.path, x = to.x - person.at.x, y = to.y - person.at.y, far = Math.hypot(x, y)
    if (far > left) {
      person.at = { x: person.at.x + x / far * left, y: person.at.y + y / far * left }
      return step
    }
    person.at = { ...to }
    person.path.shift()
    left -= far
  }
  return step - left
}
