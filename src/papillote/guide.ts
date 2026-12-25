/**
 * The guide for new owners of Papillote: which step comes next. It follows from the saved game, so it survives a reload and
 * any order of doing things. What it says and where it points is in `guideView.ts`. No drawing.
 */
import { available, PRICE } from './build'
import { stationOf, tastingPrice } from './dishes'
import { canCook, GUIDE_STEPS, isStation, menuDishes, missingToOpen, type GuideStep, type PapilloteSave } from './save'
import type { ItemKind, MainId, MethodId } from './types'

// ---- What comes next

/** Steps of the guide, and besides them what brings a player who took something apart back on the way: `place`, `offer` and `cook`. */
export type Hint = GuideStep | 'open' | 'place' | 'offer' | 'cook'
const BEFORE: GuideStep[] = ['build', 'first', 'second', 'menu'], AFTER: GuideStep[] = ['again', 'taste']

/** Whether the player has done what the step is about. Looking at the menu leaves no trace, so its window reports that itself. */
function isDone(s: PapilloteSave, step: GuideStep): boolean {
  switch (step) {
    // Whoever goes on to the dishes without all the tables knows what they are doing.
    case 'build': return !s.boxes.length || (s.dishes.length > 0 && missingToOpen(s).every(m => m === 'menu'))
    case 'first': return s.dishes.length > 0
    case 'second': return s.dishes.length > 1
    case 'again': return s.shifts === 1 && s.fresh.length > 0
    case 'taste': return s.tasted.length > 0
    default: return false
  }
}
/** Call it after every change: what has been done once is never taught again, even if the player undoes it. */
export function noteSteps(s: PapilloteSave) {
  for (const step of [...BEFORE, ...AFTER]) if (isDone(s, step)) endStep(s, step)
}
export function endStep(s: PapilloteSave, step: GuideStep) { s.guide = GUIDE_STEPS.filter(x => x === step || s.guide.includes(x)) }

/** The step being taught now, null when there is none. */
export function stepOf(s: PapilloteSave): GuideStep | null {
  const next = (steps: GuideStep[]) => steps.find(x => !s.guide.includes(x)) ?? null
  if (s.shifts === 0) return next(BEFORE)
  return s.shifts === 1 ? next(AFTER.filter(x => x === 'again' ? secondStation(s) : canTaste(s))) : null
}
/** What the guide says on the break, null once it is over. Until the first shift there is always something that leads to it. */
export function hintOf(s: PapilloteSave): Hint | null {
  // Whoever is through with the guide, or has turned it off, sees nothing more of it.
  if (s.guide.length === GUIDE_STEPS.length) return null
  const step = stepOf(s)
  if (step === 'second' && !s.dishes.length) return 'first'
  if (step || s.shifts) return step
  const missing = missingToOpen(s), has = (test: (k: ItemKind) => boolean) => s.room.items.some(i => test(i.kind))
  if (!missing.length) return 'open'
  if (missing.includes('pass') || missing.includes('table') || !has(isStation)) return 'place'
  if (s.dishes.some(d => canCook(s, d))) return 'offer'
  // What the dishes need may still wait in a box. Buying it could be too dear, but something else can always be composed.
  return s.dishes.some(d => s.boxes.includes(stationOf(d.method))) ? 'place' : 'cook'
}

/** The station worth having twice: with one stove everybody waits for it. */
export function secondStation(s: PapilloteSave): 'stove' | 'board' | null {
  const kind = (['stove', 'board'] as const).find(k => menuDishes(s).some(d => stationOf(d.method) === k))
  return kind && s.coins >= PRICE[kind] && available(s, kind) && s.room.items.filter(i => i.kind === kind).length < 2 ? kind : null
}
export const canTaste = (s: PapilloteSave) => menuDishes(s).some(d => { const price = tastingPrice(d, s); return price > 0 && s.coins >= price })
/** Ways of cooking there is a station for. */
export const waysIn = (s: PapilloteSave) => (['pan', 'cold', 'baked', 'grilled'] as MethodId[]).filter(method => canCook(s, { method }))
/** A second dish as different from the first one as the free parts allow. */
export function suggestion(s: PapilloteSave): { main: MainId; method: MethodId } {
  const ways = waysIn(s), ideas = (['pan', 'cold'] as const).filter(m => !ways.length || ways.includes(m))
  return {
    main: s.dishes.some(d => d.main === 'zucchini') ? 'chicken' : 'zucchini',
    method: ideas.find(m => !s.dishes.some(d => d.method === m)) ?? ideas[0] ?? ways[0],
  }
}
