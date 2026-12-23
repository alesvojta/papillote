/** Three games for one and three shared restaurants in this browser, plus moving them between devices as files. */
import { parseSave, type Save } from './game/save'
import { parseShared, type Seat, type Shared } from './net/shared'

export const SLOTS = [1, 2, 3] as const
export type Slot = (typeof SLOTS)[number]

function shelf<T>(prefix: string, parse: (json: string | null) => T | null) {
  // The working title of the game; renaming the key would lose saved games.
  const key = (slot: Slot) => `undercooked.${prefix}.${slot}`
  return {
    load: (slot: Slot) => parse(localStorage.getItem(key(slot))),
    store: (slot: Slot, game: T) => localStorage.setItem(key(slot), JSON.stringify(game)),
    remove: (slot: Slot) => localStorage.removeItem(key(slot)),
    parse,
  }
}
export const solo = shelf<Save>('save', parseSave)
export const shared = shelf<Shared>('shared', parseShared)

/** Where this device keeps the given seat of a restaurant. */
export const slotOf = (id: string, seat: Seat) => SLOTS.find(s => { const g = shared.load(s); return g?.id === id && g.seat === seat })
export const freeSlot = () => SLOTS.find(s => !shared.load(s))

export function exportGame(game: Save | Shared, name: string) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(game)], { type: 'application/json' }))
  const link = document.createElement('a')
  link.href = url
  link.download = `${name}.json`
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
