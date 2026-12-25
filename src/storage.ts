/**
 * Everything the game keeps in this browser goes through here, under the name of the game. Until version 4 the keys began
 * with its working title, so those are renamed before anything is read. This happens on import.
 */
const NAME = 'papillote.', WORKING_TITLE = 'undercooked.'

const KEYS = [
  ...['save', 'shared'].flatMap(shelf => [1, 2, 3].map(slot => `${shelf}.${slot}`)),
  'muted', 'muted.music', 'volume.effects', 'volume.music', 'language',
]
/** The old value is removed only once the new one is safely stored. One already stored under the new key is never overwritten. */
export function migrate(store: Storage = localStorage) {
  for (const key of KEYS) {
    const old = store.getItem(WORKING_TITLE + key)
    if (old === null) continue
    try {
      if (store.getItem(NAME + key) === null) store.setItem(NAME + key, old)
      if (store.getItem(NAME + key) === old) store.removeItem(WORKING_TITLE + key)
    } catch {
      // No room for a copy: free the old one first, and put it back if even that does not help.
      store.removeItem(WORKING_TITLE + key)
      try { store.setItem(NAME + key, old) } catch { store.setItem(WORKING_TITLE + key, old) }
    }
  }
}
migrate()

export const read = (key: string) => localStorage.getItem(NAME + key)
export const write = (key: string, value: string) => localStorage.setItem(NAME + key, value)
export const remove = (key: string) => localStorage.removeItem(NAME + key)
