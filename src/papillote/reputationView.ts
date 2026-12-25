/** Everything on screen about the reputation: stars, what the next one brings, the change on the receipt and a new star. */
import { t } from '../i18n'
import { cookArt } from '../ui/art'
import { openCard } from '../ui/dialog'
import { img } from '../ui/dom'
import { amount } from '../ui/money'
import { sound } from '../ui/sound'
import { criticArt } from './criticArt'
import { inviteNote, openCritic } from './criticView'
import { crowdOf, GROWN_STARS, MOST_STARS, progress, REPUTATION, unlocksAt, type Settled, type Unlock } from './reputation'
import { pieceArt } from './roomArt'
import { criticComes, type PapilloteSave } from './save'
import type { ItemKind } from './types'

const STAR = 'M12 1.8L15.1 8.5L22.4 9.4L17 14.4L18.4 21.6L12 18L5.6 21.6L7 14.4L1.6 9.4L8.9 8.5Z'
const oneStar = (className = 'on') => `<svg viewBox="0 0 24 24" class="${className}"><path d="${STAR}"/></svg>`
/** All five stars, those not earned yet only as outlines. `fresh` is the one just earned. */
export const starRow = (stars: number, fresh?: number) => `<span class="star-row" role="img" aria-label="${t.papillote.break.reputation.of(stars)}">${
  Array.from({ length: MOST_STARS }, (_, i) => oneStar(`${i < stars ? 'on' : ''} ${i + 1 === fresh ? 'fresh' : ''}`)).join('')}</span>`
const bar = (share: number, className = '') => `<div class="bar"><i class="gold ${className}" style="width:${share * 100}%"></i></div>`

const PLAN = (inner: string) => `<svg viewBox="0 0 48 48"><path fill="#e0b880" stroke="#2c5243" stroke-width="4" d="M4 6H44V42H4Z"/><path fill="none" stroke="#2c5243" stroke-width="2.5" stroke-dasharray="4 3" d="${inner}"/><path fill="#2c5243" d="M37 35L27 33.500L30.200 30.300L21 21L24 18L33.300 27.300L36.500 24Z"/></svg>`
/** The picture of something a star brings. */
function icon(what: Unlock, size: number): string {
  switch (what) {
    case 'sasha': return img(cookArt(1), 'face')
    case 'critic': return img(criticArt(), 'face')
    case 'room1': return PLAN('M4 26H24V6')
    case 'room2': return PLAN('M4 30H32V6')
    default: {
      const a = pieceArt(what === 'fast' ? 'stove' : what, 60, what === 'fast' ? 2 : 1), k = size / Math.max(a.w, a.h)
      return `<img src="${a.src}" alt="" style="width:${a.w * k}px">`
    }
  }
}
export function unlockName(what: Unlock): string {
  const w = t.papillote.break
  return what in w.reputation.unlock ? w.reputation.unlock[what as keyof typeof w.reputation.unlock] : w.build.names[what as ItemKind]
}
const item = (what: Unlock, size: number) => `<li><i>${icon(what, size)}</i><span>${unlockName(what)}</span></li>`
const list = (stars: number, size: number) => `<ul class="unlocks">${unlocksAt(stars).map(x => item(x, size)).join('')}</ul>`

/** In the side panel of the break. While there is something else to look at first, only the stars. A tap opens the window below. */
export function reputationSheet(s: PapilloteSave, short = false): string {
  const w = t.papillote.break.reputation, { stars } = s.reputation
  const rest = stars < GROWN_STARS ? `<h4>${w.next}</h4>${list(stars + 1, 30)}` : `<p>${stars === MOST_STARS ? w.full : inviteNote(s)}</p>`
  return `<button class="sheet fame-sheet" data-build="reputation" aria-label="${w.more}: ${w.of(stars)}">${starRow(stars)}${bar(progress(s.reputation))}${short ? '' : rest}</button>`
}
/** What reputation is made of, how many guests it brings and what every star unlocks. From here the critic is invited, after which `changed` runs. */
export function openReputation(over: HTMLElement, s: PapilloteSave, changed: () => void) {
  const w = t.papillote.break.reputation, { stars, points } = s.reputation, { guests, by } = crowdOf(s.reputation, s.room)
  const row = (n: number) => `<section class="${n <= stars ? 'got' : n === stars + 1 ? 'next' : ''}"><b class="star-row">${n}${oneStar()}</b>${n === MOST_STARS ? `<p>${stars === MOST_STARS ? w.fifthGot : w.fifthRow}</p>${stars === GROWN_STARS ? `<button class="${criticComes(s) ? '' : 'call'}" data-critic>${criticComes(s) ? t.papillote.break.critic.due : t.papillote.break.critic.invite}</button>` : ''}` : list(n, 34)}${n <= stars ? `<em aria-label="${w.got}">✓</em>` : ''}</section>`
  const close = openCard(over, 'papillote-fame', `<h2>${w.title}</h2><div class="head">${starRow(stars)}${bar(progress(s.reputation))}<span>${stars < GROWN_STARS ? w.toNext(stars + 1, amount(REPUTATION.need[stars] - points)) : stars === MOST_STARS ? w.full : w.fifth}</span></div>
    <div class="ladder">${[2, 3, 4, 5].map(row).join('')}</div>
    <div class="why"><h3>${w.about}</h3><p>${w.aboutText}</p><ul>${(['wait', 'harmony', 'taste', 'decor'] as const).map(k => `<li><i style="width:${REPUTATION.weight[k] * 100}px"></i><b>${w.pleases[k]}</b><small>${w.weight[k]}</small></li>`).join('')}</ul>
    <p class="bad">${w.hungry}</p><p class="crowd">${w.crowd(Math.round(guests))}${by === 'seats' ? ` ${w.seats}` : ''}</p></div>`, () => { sound.page(); close(); openCritic(over, s, changed) })
}

/** On the receipt: the stars, how far the shift moved them, and why. */
export function changeHtml({ before, after, change: whole, up, down, star }: Settled): string {
  const w = t.papillote.break.reputation, was = progress(before), now = star ? 1 : progress(after), loss = now < was
  // At the ends of the scale only what really moved.
  // The fifth star does not come from points, so they would only confuse next to it.
  const fifth = star === MOST_STARS, change = star ? whole : after.points - before.points, sum = fifth ? '' : change ? `${change > 0 ? '+' : '−'}${amount(Math.abs(change))}` : w.steady
  return `<section class="fame-change ${star ? 'star' : ''} ${change < 0 && !fifth ? 'worse' : ''}"><div class="sum"><h3>${star ? w.newStar : w.title}</h3>${starRow(star ?? before.stars, star ?? undefined)}
    <div class="bar"><i class="gold" style="width:${Math.min(was, now) * 100}%"></i><i class="${loss ? 'loss' : 'gain'}" style="width:${Math.abs(now - was) * 100}%"></i></div><b>${sum}</b></div>
    ${up || down ? `<p>${up ? `<span class="up">${w.up[up]}</span>` : ''}${down ? `<span class="down">${w.down[down]}</span>` : ''}</p>` : ''}</section>`
}
/** A new star, with everything it brought. Shown on the break right after the shift. */
export function celebrate(over: HTMLElement, stars: number, onClose = () => {}) {
  const w = t.papillote.break.reputation, rays = Array.from({ length: 12 }, (_, i) => `<i style="transform:rotate(${i * 30}deg)"></i>`).join('')
  const close = openCard(over, 'papillote-star', `<div class="rays">${rays}</div>${starRow(stars, stars)}<h1>${w.newStarTitle(stars)}</h1>${unlocksAt(stars).length ? `<p>${w.newStarText}</p>${list(stars, 78)}` : `<p>${w.fifthText}</p>`}<button class="big" data-ok>${w.goOn}</button>`,
    () => { sound.page(); close() }, onClose)
  over.querySelector<HTMLElement>('.papillote-star .big')!.focus({ preventScroll: true })
  sound.tierUp()
}
