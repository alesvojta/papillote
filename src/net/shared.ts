/** A shared restaurant as each of the two devices keeps it. */
import { RECIPE_IDS, type Tier } from '../game/content'
import type { Tiers } from '../game/break'
import { newSave, newSharedSave, parseSave, readSharedRecords, type Save } from '../game/save'
import type { Person } from './protocol'

/** The part both devices must agree on. */
export interface Copy {
  save: Save
  /** Each player's own choice of tiers. */
  tiers: [Tiers, Tiers]
  /** Changes made during breaks; tells apart two copies with the same number of shifts. */
  changes: number
}
export type Seat = 0 | 1
export interface Shared extends Copy {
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
const nameless = (): Person => ({ name: '', look: newSave().look })

export function found(me: Person): Shared {
  return { id: secret(), room: secret(), seat: 0, people: [readPerson(me), nameless()], save: newSharedSave(), tiers: [{}, {}], changes: 0 }
}

/** The copy with more shifts wins, then the one with more changes since. */
export const isNewer = (a: Copy, b: Copy) =>
  a.save.shifts !== b.save.shifts ? a.save.shifts > b.save.shifts : a.changes > b.changes

export const copyOf = ({ save, tiers, changes }: Copy): Copy => ({ save, tiers, changes })
export const mate = (s: Shared) => s.people[1 - s.seat]

// ---- Reading what came from a file or from the other browser

export function readPerson(x: any): Person {
  const { name, look } = parseSave(JSON.stringify({ ...newSave(), name: x?.name, look: x?.look }))!
  // Restaurants from before the English version have the Czech default stored as a name.
  return { name: name.trim().replace(/^Hráč [12]$/, ''), look }
}
export function readCopy(x: any): Copy | null {
  // Without the other venues and hats from the start, so that nothing they bring gets in either.
  const save = parseSave(JSON.stringify({ ...x?.save, bistro: null, sushi: null, papillote: null, hats: [] }))
  if (!save) return null
  save.cooks = []
  readSharedRecords(save, x.save)
  const tiers = [0, 1].map(i => {
    const own: Tiers = {}
    for (const r of RECIPE_IDS) {
      const tier = x.tiers?.[i]?.[r]
      if (Number.isInteger(tier) && tier >= 1 && tier <= save.recipes[r].unlocked) own[r] = tier as Tier
    }
    return own
  }) as Copy['tiers']
  return { save, tiers, changes: Number.isSafeInteger(x.changes) && x.changes > 0 ? x.changes : 0 }
}
export function readShared(x: any): Shared | null {
  const copy = readCopy(x)
  if (!copy || !isSecret(x.id) || !isSecret(x.room) || (x.seat !== 0 && x.seat !== 1)) return null
  return { ...copy, id: x.id, room: x.room, seat: x.seat, people: [readPerson(x.people?.[0]), readPerson(x.people?.[1])] }
}
export function parseShared(json: string | null): Shared | null {
  try { return json ? readShared(JSON.parse(json)) : null } catch { return null }
}
