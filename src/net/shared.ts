/** A shared restaurant as each of the two devices keeps it. */
import { RECIPE_IDS, RECORD_IDS, type Tier } from '../game/content'
import type { Tiers } from '../game/break'
import { upgradeShared, VERSION } from '../game/migrate'
import { newLook, newSharedBurgers, readBurgers, readLook, readName, type Burgers } from '../game/save'
import type { Person } from './protocol'

/** The part both devices must agree on. */
export interface Copy {
  /** The restaurant is a burger bar, always without hired cooks and with every record for free. */
  burgers: Burgers
  /** Each player's own choice of tiers. */
  tiers: [Tiers, Tiers]
  /** Changes made during breaks; tells apart two copies with the same number of shifts. */
  changes: number
}
export type Seat = 0 | 1
export interface Shared extends Copy {
  version: typeof VERSION
  id: string
  /** The secret name of the room where the two meet. A new invitation changes it. */
  room: string
  /** 0 founded the restaurant and computes the shifts, 1 joined. */
  seat: Seat
  people: [Person, Person]
}

export const secret = () => [...crypto.getRandomValues(new Uint8Array(16))].map(b => b.toString(16).padStart(2, '0')).join('')
const isSecret = (x: unknown): x is string => typeof x === 'string' && /^[0-9a-f]{32}$/.test(x)

/** Before the other player comes. An empty name is shown as the seat, in the language of each device. */
const nameless = (): Person => ({ name: '', look: newLook() })

export function found(me: Person): Shared {
  return { version: VERSION, id: secret(), room: secret(), seat: 0, people: [readPerson(me), nameless()], burgers: newSharedBurgers(), tiers: [{}, {}], changes: 0 }
}

/** The copy with more shifts wins, then the one with more changes since. */
export const isNewer = (a: Copy, b: Copy) =>
  a.burgers.shifts !== b.burgers.shifts ? a.burgers.shifts > b.burgers.shifts : a.changes > b.changes

export const copyOf = ({ burgers, tiers, changes }: Copy): Copy => ({ burgers, tiers, changes })
/**
 * A copy as it travels to the other device: in the shape of version 3. A page can stay open or cached for days, so for a while
 * the two devices may run different versions of the game, and this shape is read by all of them. It does not change with `VERSION`.
 */
export const toSend = ({ burgers, tiers, changes }: Copy) => ({ save: { version: 3, ...burgers }, tiers, changes })
export const mate = (s: Shared) => s.people[1 - s.seat]

// ---- Reading what came from a file or from the other browser, in any shape known so far

export const readPerson = (x: any): Person => ({ name: readName(x?.name).trim(), look: readLook(x?.look) })
export function readCopy(raw: any): Copy | null {
  const x = upgradeShared(raw), burgers = readBurgers(x?.burgers, RECORD_IDS)
  if (!burgers) return null
  burgers.cooks = []
  const tiers = [0, 1].map(i => {
    const own: Tiers = {}
    for (const r of RECIPE_IDS) {
      const tier = x.tiers?.[i]?.[r]
      if (Number.isInteger(tier) && tier >= 1 && tier <= burgers.recipes[r].unlocked) own[r] = tier as Tier
    }
    return own
  }) as Copy['tiers']
  return { burgers, tiers, changes: Number.isSafeInteger(x.changes) && x.changes > 0 ? x.changes : 0 }
}
export function readShared(raw: any): Shared | null {
  const x = upgradeShared(raw), copy = readCopy(x)
  if (!copy || !isSecret(x.id) || !isSecret(x.room) || (x.seat !== 0 && x.seat !== 1)) return null
  return { version: VERSION, ...copy, id: x.id, room: x.room, seat: x.seat, people: [readPerson(x.people?.[0]), readPerson(x.people?.[1])] }
}
export function parseShared(json: string | null): Shared | null {
  try { return json ? readShared(JSON.parse(json)) : null } catch { return null }
}
