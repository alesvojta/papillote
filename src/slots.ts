/** Three games for one and three shared restaurants in this browser, plus moving them between devices as files. */
import { isFromFuture, isOutdated } from './game/migrate'
import { parseSave, type Save } from './game/save'
import { parseShared, type Seat, type Shared } from './net/shared'
import { read, remove, write } from './storage'

export const SLOTS = [1, 2, 3] as const
export type Slot = (typeof SLOTS)[number]

function shelf<T>(prefix: string, parse: (json: string | null) => T | null) {
  const key = (slot: Slot) => `${prefix}.${slot}`, isNewer = (slot: Slot) => isFromFuture(read(key(slot)))
  const load = (slot: Slot) => parse(read(key(slot)))
  return {
    load, parse,
    /** Holds a game from a newer version, which another tab with a newer page may have stored. It is never written over. */
    isNewer,
    store: (slot: Slot, game: T) => { if (!isNewer(slot)) write(key(slot), JSON.stringify(game)) },
    remove: (slot: Slot) => remove(key(slot)),
    free: () => SLOTS.find(s => !load(s) && !isNewer(s)),
    /**
     * Rewrites games stored by older versions, each in one step that either happens whole or not at all. What cannot be read,
     * or does not fit in a full storage, stays as it is; the old form is read just as well, and the next start tries again.
     */
    upgrade() {
      for (const slot of SLOTS) {
        const old = read(key(slot)), game = parse(old), now = JSON.stringify(game)
        if (!isOutdated(old) || !game || JSON.stringify(parse(now)) !== now) continue
        try { write(key(slot), now) } catch { /* Full. */ }
      }
    },
  }
}
export const solo = shelf<Save>('save', parseSave)
export const shared = shelf<Shared>('shared', parseShared)
// The keys already have their new names, `storage.ts` takes care of that on import.
solo.upgrade()
shared.upgrade()

/** Where this device keeps the given seat of a restaurant. */
export const slotOf = (id: string, seat: Seat) => SLOTS.find(s => { const g = shared.load(s); return g?.id === id && g.seat === seat })

export function exportGame(game: Save | Shared, name: string) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(game)], { type: 'application/json' }))
  const link = document.createElement('a')
  link.href = url
  link.download = `${name}.json`
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
