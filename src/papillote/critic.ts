/** The critic of Papillote: what they expect and how they judge. No drawing. Every number is in `CRITIC`. */
import type { CriticVisit } from './types'

export const CRITIC = {
  /** Seconds after the opening. The first rush has just begun, and there is still time for the whole visit. */
  comes: 40,
  /** Dishes they order, all at once and each a different one. */
  dishes: 3,
  /** How many seconds they put up with waiting, all of it together. */
  patience: 42,
  /** What a star takes: the share of patience left, hearts of all the dishes together, and kinds of decoration by their table. */
  wait: 0.5, hearts: 8, decor: 2,
}
/** What they judge. */
export type Mark = 'wait' | 'harmony' | 'decor'
export const MARKS: Mark[] = ['wait', 'harmony', 'decor']
/** Why there is no star: they got no table or not all dishes, or something they judge was not good enough. */
export type Fault = 'table' | 'hungry' | Mark
export interface Verdict { passed: boolean; good: Record<Mark, boolean>; /** The first thing to put right. */ why: Fault | null }

export const heartsOf = (v: CriticVisit) => v.dishes.reduce((sum, d) => sum + d.hearts, 0)
export function judge(v: CriticVisit): Verdict {
  const fed = v.dishes.length > 0 && v.fed === v.dishes.length
  // They cannot praise dishes they have not tasted.
  const good = { wait: fed && v.wait >= CRITIC.wait, harmony: fed && heartsOf(v) >= CRITIC.hearts, decor: v.decor >= CRITIC.decor }
  const why = !v.seated ? 'table' : !fed ? 'hungry' : MARKS.find(m => !good[m]) ?? null
  return { passed: !why, good, why }
}
