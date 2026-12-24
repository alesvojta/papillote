/** The stars of one dish on its card during the break: one button for each tier, and what the chosen one means. */
import { TIER, TIERS, type Tier } from '../game/content'
import type { Mastery } from '../game/mastery'
import { t } from '../i18n'

type Texts = Record<Tier, string>
/** `data` says which dish it is. `tier` is the chosen one; in the game for two each player has their own. */
export function starButtons(m: Mastery, data: string, { tier = m.tier, names = t.tier as Texts, infos = t.tierInfo as Texts, toNext = t.break.toNext } = {}): string {
  const stars = TIERS.map(k => `<button class="star ${k === tier ? 'chosen' : ''}" data-do="tier" ${data} data-tier="${k}"
    title="${names[k]}: ${infos[k]}" aria-label="${names[k]}" ${k <= m.unlocked ? '' : 'disabled'}>${k}★</button>`).join('')
  return `<div class="line stars">${stars}<small>${m.unlocked < 4 ? toNext(TIER[m.unlocked].toNext - m.progress) : ''}</small></div>
    <div class="tier-info"><b>${names[tier]}</b>: ${infos[tier]}</div>`
}
