/** Saved games for tests: with some parts replaced, and as older versions of the game stored them. */
import type { PlayerSave, Save, Venues } from '../src/game/save'

/** The replacement may also be nonsense, as in a damaged file. */
export const withVenues = (s: Save, venues: { [V in keyof Venues]?: unknown }) => ({ ...s, venues: { ...s.venues, ...venues } }) as Save
export const withPlayer = (s: Save, player: { [K in keyof PlayerSave]?: unknown }) => ({ ...s, player: { ...s.player, ...player } }) as Save
/** Version 3 had the player and the burger bar together at the top level. */
export const version3 = ({ player, venue, venues: { burgers, ...others } }: Save) => ({ ...player, ...burgers, ...others, venue, version: 3 })
