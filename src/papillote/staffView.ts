/** The staff window of the break: paid training, and what the player has practised. Also the lines about practice for the receipt. */
import { t } from '../i18n'
import { cookArt, playerArt, sprite, waiterArt } from '../ui/art'
import { el, img } from '../ui/dom'
import { amount, money } from '../ui/money'
import { sound, unlock } from '../ui/sound'
import type { Part } from './breakView'
import { signArt } from './roomArt'
import { SKILLS } from './content'
import {
  PRACTICE, PRACTICE_KINDS, practiceState, SASHA_STARS, STAFF_IDS, staffOf, staffSkills, train, TRAINED, trainingPrice, TRAINING_LEVELS, TRAINING_STEP,
  type PapilloteSave, type PracticeKind,
} from './save'
import type { Skills, StaffId } from './types'

const shoeArt = () => sprite('papillote_shoe', [
  ['M-44 16H46Q52 16 52 24V30H-44Z', '#fffaf0'], ['M-44-30Q-28-22-14-32L6-8Q18 2 36 2Q50 4 50 18H-44Z', '#c9604b'],
  ['M-44-30Q-28-22-14-32L-9-26Q-26-14-44-20Z', '#8a3a2c', 1], ['M-2-22L7-27L11-21L2-16ZM7-11L16-16L20-10L11-5Z', '#fffaf0', 1], ['M28 3Q50 4 50 18H30Q34 10 28 3Z', '#dd7a64', 1],
])
const iconOf = (k: keyof Skills) => (k === 'walk' ? shoeArt() : signArt(({ cook: 'cook', table: 'order', hands: 'carry' } as const)[k]))
const portrait = (id: StaffId) => (id === 'rene' ? waiterArt() : cookArt(id === 'vendy' ? 0 : 1))
const nameOf = (id: StaffId) => (id === 'rene' ? 'René' : t.cooks.names[id === 'vendy' ? 0 : 1])
const percent = (part: number) => Math.round(part * 100)

const levels = (n: number, of: number) => `<span class="levels" role="img" aria-label="${t.papillote.break.staff.levelOf(n, of)}">${Array.from({ length: of }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</span>`
const stepOf = (k: keyof Skills) => (TRAINING_STEP[k] as Partial<Skills>)[k] ?? 0
/** What a skill is like after so many levels of training. */
const trained = (k: keyof Skills, level: number) => {
  const w = t.papillote.break.staff
  return k === 'hands' ? w.plates(SKILLS.rene.hands + level * TRAINING_STEP.hands.hands, percent(level * TRAINING_STEP.hands.table)) : level ? w.faster(percent(level * stepOf(k))) : w.untrained
}

function trainingHtml(s: PapilloteSave, id: StaffId, k: keyof Skills): string {
  const w = t.papillote.break.staff, level = s.training[id][k] ?? 0, price = trainingPrice(s, id, k), poor = price !== null && s.coins < price
  return `<div class="training">${img(iconOf(k))}<b>${w.skill[k]}</b>${levels(level, TRAINING_LEVELS)}${price === null ? `<span class="finished">${w.done}</span>`
    : `<button data-train="${k}" data-who="${id}" aria-label="${w.buy}: ${nameOf(id)}, ${w.skill[k]}, ${price}" ${poor ? 'class="poor" aria-disabled="true"' : ''}>${w.buy} ${money(price)}</button>`}
    <p>${price === null ? `<strong>${trained(k, level)}</strong>` : `${w.now} ${trained(k, level)}<br>${w.then} <strong>${trained(k, level + 1)}</strong>`}</p></div>`
}
function personHtml(s: PapilloteSave, id: StaffId): string {
  const w = t.papillote.break.staff, here = staffOf(s).includes(id)
  return `<section class="person ${here ? '' : 'later'}"><header>${img(portrait(id))}<div><h3>${nameOf(id)}</h3>${here ? `<small>${w.roles[id]}</small>` : ''}</div></header>${
    here ? TRAINED[id].map(k => trainingHtml(s, id, k)).join('')
      : `<div class="when"><span aria-hidden="true">${'★'.repeat(SASHA_STARS)}</span><p>${w.later(SASHA_STARS)}</p><p>${w.laterMore}</p></div>`}</section>`
}
function practiceCell(s: PapilloteSave, kind: PracticeKind): string {
  const w = t.papillote.break.staff, { level, share, left } = practiceState(s, kind), max = PRACTICE.goals[kind].length
  return `<div class="skill">${img(iconOf(kind))}<b>${w.skill[kind]}</b>${levels(level, max)}<p><strong>${level ? w.faster(percent(level * PRACTICE.step)) : w.untrained}</strong></p>
    <div class="bar"><i class="${left ? '' : 'gold'}" style="width:${share * 100}%"></i></div><small>${left ? w.left[kind](left, amount(left)) : w.mastered}</small></div>`
}

export const staffPart: Part = (host, { player, save: s, changed, say }) => {
  const root = el('papillote-staff')
  const render = () => {
    const w = t.papillote.break.staff
    root.innerHTML = `<div class="people">${STAFF_IDS.map(id => personHtml(s, id)).join('')}</div>
      <section class="you">${img(playerArt(player.look))}<div class="about"><h3>${w.you}</h3><p>${w.youAbout}</p></div>${PRACTICE_KINDS.map(k => practiceCell(s, k)).join('')}</section>`
  }
  root.addEventListener('click', e => {
    const button = (e.target as HTMLElement).closest<HTMLElement>('[data-train]')
    if (!button) return
    unlock()
    const w = t.papillote.break.staff, id = button.dataset.who as StaffId, k = button.dataset.train as 'walk' | 'cook' | 'hands', price = trainingPrice(s, id, k)
    if (price === null) return
    if (!train(s, id, k)) {
      sound.refused()
      return say(w.short(money(price - s.coins)))
    }
    sound.buy()
    changed(w.trained[k](nameOf(id), k === 'hands' ? staffSkills(s, id).hands : percent(s.training[id][k]! * stepOf(k))))
    render()
    // The button may be gone with the last level.
    const next = root.querySelector<HTMLElement>(`[data-who=${id}][data-train=${k}]`) ?? root.querySelector<HTMLElement>('[data-train]') ?? host.closest('.card')?.querySelector<HTMLElement>('.close')
    next?.focus({ preventScroll: true })
  })
  render()
  host.append(root)
}

/** For the receipt: what the player practised in the shift between the two saved games. Empty when there is nothing to tell. */
export function practiceHtml(before: Pick<PapilloteSave, 'practice'>, after: Pick<PapilloteSave, 'practice'>): string {
  const w = t.papillote.break.staff
  let up = false
  const cells = PRACTICE_KINDS.flatMap(kind => {
    const was = practiceState(before, kind), now = practiceState(after, kind), gain = Math.round(after.practice[kind] - before.practice[kind])
    if (gain <= 0 || !was.left) return []
    const better = now.level > was.level, old = better ? 0 : was.share * 100
    up ||= better
    return `<div class="${better ? 'up' : ''}">${img(iconOf(kind))}<b>${w.skill[kind]}</b><small>${better ? w.faster(percent(now.level * PRACTICE.step)) : w.gained[kind](gain, amount(gain))}</small>
      <div class="bar"><i style="width:${old}%"></i><i class="gold" style="width:${now.share * 100 - old}%"></i></div></div>`
  })
  return cells.length ? `<section class="practice-gain"><h3>${up ? w.levelUp : w.you}</h3><div>${cells.join('')}</div></section>` : ''
}
