/** The stars of one dish: which tier the player cooks it at, and how far the next one is. The same in all venues. */
import { TIER, type Tier } from './content'
import { int } from './int'

export interface Mastery {
  /** Tier chosen for the next shift. */
  tier: Tier
  /** Highest unlocked tier. */
  unlocked: Tier
  /** Dishes made at the highest unlocked tier. */
  progress: number
}
export const newMastery = (): Mastery => ({ tier: 1, unlocked: 1, progress: 0 })
/** One for each dish of a venue. */
export const masteryOf = <K extends string>(ids: readonly K[]) => Object.fromEntries(ids.map(k => [k, newMastery()])) as Record<K, Mastery>

export function choose(m: Mastery, tier: Tier): boolean {
  if (!(tier in TIER) || tier > m.unlocked) return false
  m.tier = tier
  return true
}
/** Counts a dish toward the next star. Returns true when a tier unlocks. */
export function practise(m: Mastery, tier: Tier): boolean {
  if (tier !== m.unlocked || m.unlocked === 4) return false
  if (++m.progress < TIER[tier].toNext) return false
  m.unlocked = (m.unlocked + 1) as Tier
  m.progress = 0
  return true
}
/** Whatever a file contained; a dish nobody has cooked yet starts from the first star. */
export function readMastery(raw: any): Mastery {
  const unlocked = int(raw?.unlocked, 1, 4, 1) as Tier
  return { tier: int(raw?.tier, 1, unlocked, 1) as Tier, unlocked, progress: int(raw?.progress, 0) }
}
