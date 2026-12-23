import { t } from '../i18n'
import type { Person } from '../net/protocol'

/** Players without a name are called by their seat, each in the language of the one who reads it. */
export const nameOf = (people: readonly Person[], seat: number) => people[seat]?.name || t.pair.player(seat + 1)
