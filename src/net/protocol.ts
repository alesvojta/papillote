/** What the two browsers tell each other during a shift. The host computes it, the guest watches and sends commands. */
import { POWERUPS, RECIPES, STOCK_PRICE, type PowerupId, type RecipeId, type StockId } from '../game/content'
import type { Look, Save } from '../game/save'
import type { GameEvent, Order, Plate, Player, ShiftSource, Stats, Target } from '../game/shift'

export interface Person { name: string; look: Look }

/** Why the kitchen stands still. */
export type Halt =
  | { why: 'offline' | 'replaced' | 'wait' }
  | { why: 'paused' | 'hidden'; who: number }
  | { why: 'count'; left: number }
  | null

export type Command =
  | { do: 'send'; target: Target }
  | { do: 'cook'; recipe: RecipeId }
  | { do: 'pick'; item: number }
  | { do: 'use'; powerup: PowerupId }
  | { do: 'peek' | 'leave' }

/** Everything that changes in steps. Sent whole a few times a second and after every event. */
export interface State {
  timeLeft: number; orders: Order[]; plates: Plate[]; players: Player[]
  espresso: number; bell: number; stats: Stats; over: boolean
  save: Pick<Save, 'coins' | 'stock' | 'powerups'>
  /** The guest's latest command already included here. */
  ack: number
}
/** Sent many times a second, so kept small. */
export interface Motion { at: number; spots: number[]; halt: Halt }

/** The shift as one player's screen sees it, with the other player in it. */
export interface DuoShift extends ShiftSource {
  readonly me: 0 | 1
  readonly people: Person[]
  readonly halt: Halt
  pause(): void
  resume(): void
}
export interface FromHost { state?: State; motion?: Motion; events?: GameEvent[] }

const has = <T extends object>(o: T, k: unknown): k is keyof T => typeof k === 'string' && Object.hasOwn(o, k)
const id = (x: unknown): x is number => Number.isSafeInteger(x)

function readTarget(x: any): Target | null {
  switch (x?.kind) {
    case 'pass': case 'bin': return { kind: x.kind }
    case 'counter': return [0, 1, 2].includes(x.slot) ? { kind: 'counter', slot: x.slot } : null
    case 'plate': return id(x.id) ? { kind: 'plate', id: x.id } : null
    case 'crate': return has(STOCK_PRICE, x.stock) ? { kind: 'crate', stock: x.stock as StockId } : null
    case 'table': {
      const target: Target = { kind: 'table' }
      if (has(RECIPES, x.recipe)) target.recipe = x.recipe
      if (id(x.order)) target.order = x.order
      if (x.spot === 0 || x.spot === 1) target.spot = x.spot
      return target
    }
    default: return null
  }
}
/** Rebuilds a command from the other browser, or refuses it. */
export function readCommand(x: any): Command | null {
  switch (x?.do) {
    case 'send': {
      const target = readTarget(x.target)
      return target && { do: 'send', target }
    }
    case 'cook': return has(RECIPES, x.recipe) ? { do: 'cook', recipe: x.recipe } : null
    case 'pick': return id(x.item) ? { do: 'pick', item: x.item } : null
    case 'use': return has(POWERUPS, x.powerup) ? { do: 'use', powerup: x.powerup } : null
    case 'peek': case 'leave': return { do: x.do }
    default: return null
  }
}
