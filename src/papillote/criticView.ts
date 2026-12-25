/** The critic on the break and on the receipt: the invitation and the verdict. */
import { t } from '../i18n'
import { openCard } from '../ui/dialog'
import { escapeHtml, img } from '../ui/dom'
import { sound } from '../ui/sound'
import { dishName } from './composeView'
import { CRITIC, heartsOf, judge, MARKS, type Mark } from './critic'
import { criticArt } from './criticArt'
import { DECOR } from './reputation'
import { canCook, canInvite, criticComes, invite, menuDishes, MENU_PLACES, type PapilloteSave } from './save'
import type { CriticVisit } from './types'

const percent = (share: number) => t.papillote.break.critic.percent(Math.floor(share * 100))
const MOST_HEARTS = CRITIC.dishes * 3

/** One sentence for the sheet about reputation: whether the critic comes, or what to do about it. */
export function inviteNote(s: PapilloteSave): string {
  const w = t.papillote.break, c = w.critic
  if (criticComes(s)) return c.coming
  return `${w.reputation.fifth} ${s.invited ? c.waits : canInvite(s) ? c.call : w.reputation.critic}`
}
/** What the critic looks at and the invitation. `changed` runs after inviting them or calling it off. */
export function openCritic(over: HTMLElement, s: PapilloteSave, changed: () => void) {
  const w = t.papillote.break.critic, comes = criticComes(s), can = canInvite(s)
  const wants: Record<Mark, string> = { wait: w.wants.wait(percent(CRITIC.wait)), harmony: w.wants.harmony(CRITIC.hearts, MOST_HEARTS), decor: w.wants.decor(CRITIC.decor) }
  const note = comes ? `<p class="ask yes">${w.coming}</p>` : can ? `<p class="ask">${w.free}</p>` : `<p class="ask no">${w.menu(menuDishes(s).filter(d => canCook(s, d)).length, MENU_PLACES.max)}</p>`
  const button = s.invited ? `<button class="plain" data-invite="off">${w.off}</button>` : can ? `<button class="big" data-invite="on">${w.send}</button>` : ''
  const close = openCard(over, 'papillote-critic', `<div class="portrait">${img(criticArt())}</div><div><h2>${w.title}</h2><p>${w.about}</p><ul>${MARKS.map(m => `<li>${wants[m]}</li>`).join('')}</ul>${note}${button}</div>`, node => {
    const on = node.dataset.invite === 'on'
    invite(s, on)
    if (on) sound.bell()
    else sound.page()
    close()
    changed()
  })
  over.querySelector<HTMLElement>('.papillote-critic [data-invite=on]')?.focus({ preventScroll: true })
}

/** On the receipt: what the critic thought of everything, and what to do better. */
export function verdictHtml(visit: CriticVisit, s: PapilloteSave): string {
  const w = t.papillote.break.critic, { passed, good, why } = judge(visit), hearts = heartsOf(visit), all = visit.dishes.length > 0 && visit.fed === visit.dishes.length
  const worst = s.dishes.find(d => d.id === [...visit.dishes].sort((a, b) => a.hearts - b.hearts)[0]?.id)
  const value: Record<Mark, string> = { wait: percent(visit.wait), harmony: all ? `${hearts}/${MOST_HEARTS}` : '–', decor: visit.seated ? `${Math.min(DECOR.full, visit.decor)}/${DECOR.full}` : '–' }
  const text = why ? w.why[why]({
    fed: visit.fed, dishes: visit.dishes.length, wait: percent(visit.wait), hearts, decor: visit.decor, weakest: worst ? escapeHtml(dishName(worst, s)) : '',
    needsWait: percent(CRITIC.wait), needsHearts: CRITIC.hearts, needsDecor: CRITIC.decor,
  }) : w.passedText
  return `<section class="verdict ${passed ? 'passed' : ''}">${img(criticArt())}<div><h3>${passed ? w.passed : w.failed}</h3>
    <ul>${MARKS.map(m => `<li class="${good[m] ? 'yes' : 'no'}">${w.mark[m]} <b>${value[m]}</b></li>`).join('')}</ul><p>${text}</p></div></section>`
}
