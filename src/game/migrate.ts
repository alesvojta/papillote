/**
 * What saved games looked like in older versions, and how they turn into the current one. Nothing outside this file knows.
 * Only the shape changes here; `save.ts` and `net/shared.ts` then read it field by field. The versions:
 * 1 one player with the burger bar only, 2 the same with prices in Czech crowns,
 * 3 coins again; later the name, look, records, hats and further venues were added beside the fields of the burger bar,
 * 4 the player apart from the venues, and all venues equal.
 */
import { BISTRO_RECORD, PAPILLOTE_RECORD, SUSHI_RECORD, type RecordId } from './content'
import { GUIDE_STEPS } from '../papillote/save'

export const VERSION = 4
/** About 14 crowns to a coin. */
const CROWNS_PER_COIN = 14

/** From version 1, 2 or 3; null for anything else. */
function fromFlat(raw: any): any {
  if (![1, 2, 3].includes(raw?.version) || typeof raw.coins !== 'number') return null
  const { name, look, hats, records, venue, shifts, stock, recipes, upgrades, cooks, gramophone, playing } = raw
  const coins = raw.version === 2 ? Math.round(raw.coins / CROWNS_PER_COIN) : raw.coins
  /** A venue opened before it had music remembers a record nobody chose. */
  const heard = (own: any, record: RecordId) =>
    !own || typeof own !== 'object' || Array.isArray(own) || (Array.isArray(records) && records.includes(record)) ? own : { ...own, gramophone: undefined, playing: undefined }
  let papillote = heard(raw.papillote, PAPILLOTE_RECORD)
  // Whoever played there before it had a guide does not need it any more.
  if (papillote?.shifts >= 1 && !Array.isArray(papillote.guide)) papillote = { ...papillote, guide: GUIDE_STEPS }
  return {
    version: VERSION, player: { name, look, hats, records }, venue,
    venues: { burgers: { coins, shifts, stock, recipes, upgrades, cooks, gramophone, playing }, bistro: heard(raw.bistro, BISTRO_RECORD), sushi: heard(raw.sushi, SUSHI_RECORD), papillote },
  }
}
/** A game for one of any known version in the current shape, or null. */
export const upgradeSave = (raw: any): any => (raw?.version === VERSION ? raw : fromFlat(raw))

/** The same for a shared restaurant. It had no version of its own and held a whole game for one, of which only the burger bar was used. */
export function upgradeShared(raw: any): any {
  if (raw?.version !== undefined) return raw.version === VERSION ? raw : null
  const save = fromFlat(raw?.save)
  if (!save) return null
  const { id, room, seat, people, tiers, changes } = raw
  // Before the English version the Czech default was stored as a name.
  const person = (p: any) => (/^\s*Hráč [12]\s*$/.test(p?.name) ? { ...p, name: '' } : p)
  return { version: VERSION, id, room, seat, people: [person(people?.[0]), person(people?.[1])], burgers: save.venues.burgers, tiers, changes }
}

function versionIn(json: string | null): number | null {
  try {
    const raw = JSON.parse(json ?? 'null'), version = raw?.version ?? raw?.save?.version
    return Number.isInteger(version) ? version : null
  } catch {
    return null
  }
}
/** Stored by a version of the game that is newer than this one, so it must be neither read nor overwritten. */
export const isFromFuture = (json: string | null) => (versionIn(json) ?? 0) > VERSION
export const isOutdated = (json: string | null) => (versionIn(json) ?? VERSION) < VERSION
