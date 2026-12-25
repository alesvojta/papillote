/** Two windows of the break in Papillote: what is on the menu and who comes next, and composing dishes with buying their parts. */
import { t } from '../i18n'
import { ask } from '../ui/dialog'
import { el, escapeHtml, img } from '../ui/dom'
import { amount, money } from '../ui/money'
import { sound, unlock } from '../ui/sound'
import type { Part, PartContext } from './breakView'
import { ComposeView, dishName, dishPicture, heartsHtml, openRename } from './composeView'
import { PART_PRICE, TASTE } from './content'
import { estimate, stationOf } from './dishes'
import { buyParts, buyPlace, deleteDish, obstacleTo, offer, placePrice, renameDish, savedDish, saveDish, withdraw } from './menu'
import { canCook, isStation, MENU_PLACES, menuDishes, type PapilloteSave } from './save'
import { tasteArt } from './tasteArt'
import { GUEST_KINDS, seemsToSuit } from './tastes'
import type { Dish, GuestKind, Parts } from './types'

const PENCIL = '<svg viewBox="0 0 24 24"><path d="M3 21L4.5 15L16 3.500Q18 2 20 4Q22 6 20.500 8L9 19.500Z"/></svg>'
const BIN = '<svg viewBox="0 0 24 24"><path d="M9 2H15V4H21V7H3V4H9ZM5 9H19L17.500 22H6.500Z"/></svg>'

/** Signs of the guests who like the dish; those who may like it are pale, with a question mark. */
const likedBy = (d: Parts, s: PapilloteSave) => {
  const found = GUEST_KINDS.map(k => [k, seemsToSuit(k, d, s)] as const).filter(([, yes]) => yes !== false)
  return `<span class="liked">${found.map(([k, yes]) => `<i class="${yes ? '' : 'maybe'}" title="${t.papillote.menu.kind[k]}">${img(tasteArt(k))}</i>`).join('')}</span>`
}
/** The hearts and the price as far as the player knows them, or what is missing in the room. */
function worth(d: Dish, s: PapilloteSave) {
  if (!canCook(s, d)) return `<span class="missing">${t.papillote.menu.missing(stationOf(d.method))}</span>`
  const { harmony, price: [low, high] } = estimate(d, s)
  return `<span class="worth">${heartsHtml(harmony)}<b>${low === high ? money(low) : `${amount(low)}–${money(high)}`}</b></span>`
}
const face = (d: Dish, s: PapilloteSave) => `<span class="pic">${img(dishPicture(d, s))}${likedBy(d, s)}</span><span class="about"><span class="dish-name">${escapeHtml(dishName(d, s))}</span>${worth(d, s)}</span>`

/** The two kinds that come most, small enough for the button that leads to the menu. */
export const comingHtml = ({ coming }: PapilloteSave) => `<span class="coming" role="img" aria-label="${t.papillote.menu.coming}: ${coming.map(k => t.papillote.menu.kind[k]).join(', ')}">${coming.map(k => img(tasteArt(k))).join('')}</span>`

function guests(s: PapilloteSave) {
  const w = t.papillote.menu, order = [...s.coming, ...GUEST_KINDS.filter(k => !s.coming.includes(k))], served = menuDishes(s).filter(d => canCook(s, d))
  const card = (k: GuestKind, i: number) => {
    const opinions = served.map(d => seemsToSuit(k, d, s)), sure = opinions.filter(x => x).length, maybe = opinions.includes(null)
    return `<li class="${['most', 'many'][i] ?? 'few'}">${img(tasteArt(k))}<div><b>${w.kind[k]}<em>${w.often[(['most', 'many'] as const)[i] ?? 'few']}</em></b><span>${w.likes[k]}</span>
      <small class="${sure ? 'yes' : maybe ? 'maybe' : 'no'}">${sure ? w.has(sure) : maybe ? w.perhaps : w.none}</small></div></li>`
  }
  return `<aside><h3>${w.coming}</h3><ol>${order.map(card).join('')}</ol><p>${w.reward(`<span>${money(TASTE.extra)}</span>`)}</p></aside>`
}
function places(s: PapilloteSave) {
  const w = t.papillote.menu, dishes = menuDishes(s), price = placePrice(s)
  return Array.from({ length: MENU_PLACES.max }, (_, i) => {
    const d = dishes[i]
    if (d) return `<button class="place" data-do="toggle" data-dish="${d.id}" title="${w.withdraw}">${face(d, s)}</button>`
    if (i < s.menuSize) return `<div class="place free">${w.free}</div>`
    return i === s.menuSize && price !== null ? `<button class="place buy ${s.coins < price ? 'poor' : ''}" data-do="place"><span>${w.place}</span><b>${money(price)}</b></button>` : `<div class="place later">${w.later}</div>`
  }).join('')
}
function list(s: PapilloteSave) {
  const w = t.papillote.menu
  if (!s.dishes.length) return `<p class="nothing">${w.nothing}</p>`
  return s.dishes.map(d => {
    const on = s.menu.includes(d.id)
    return `<div class="dish-row"><button class="main ${canCook(s, d) ? '' : 'cannot'}" data-do="toggle" data-dish="${d.id}" aria-pressed="${on}" title="${on ? w.withdraw : w.offer}">${face(d, s)}${on ? `<em>${w.on}</em>` : ''}</button>
      <button data-do="rename" data-dish="${d.id}" title="${t.papillote.dishes.rename}" aria-label="${t.papillote.dishes.rename}">${PENCIL}</button><button data-do="delete" data-dish="${d.id}" title="${w.remove}" aria-label="${w.remove}">${BIN}</button></div>`
  }).join('')
}

export const menuPart: Part = (host, { save: s, changed, say, open }) => {
  const root = el('papillote-menu')
  host.append(root)
  const draw = () => {
    const w = t.papillote.menu, top = root.querySelector('.dish-list')?.scrollTop ?? 0, active = root.contains(document.activeElement) ? (document.activeElement as HTMLElement).dataset : null
    root.innerHTML = `${guests(s)}<section><h3>${w.menu}</h3><div class="places">${places(s)}</div>
      <h3>${w.dishes}<button data-do="compose">${w.compose}</button></h3><div class="dish-list">${list(s)}</div></section>`
    root.querySelector('.dish-list')!.scrollTop = top
    if (active?.do) root.querySelector<HTMLElement>(`[data-do=${active.do}]${active.dish ? `[data-dish="${active.dish}"]` : ''}`)?.focus({ preventScroll: true })
  }
  const act = async (e: Event) => {
    const node = (e.target as HTMLElement).closest<HTMLElement>('[data-do]')
    if (!node) return
    unlock()
    const w = t.papillote.menu, d = s.dishes.find(x => x.id === Number(node.dataset.dish)), refuse = (why: string) => { sound.refused(); say(why) }
    switch (node.dataset.do) {
      case 'compose': sound.page(); return open('compose')
      case 'place':
        if (!buyPlace(s)) return refuse(w.poor)
        sound.buy()
        changed(w.bought)
        break
      case 'toggle': {
        if (!d) return
        if (s.menu.includes(d.id)) withdraw(s, d)
        else if (!offer(s, d)) return refuse(obstacleTo(s, d) === 'station' ? w.cannot(escapeHtml(dishName(d, s)), stationOf(d.method)) : w.full)
        sound.tap()
        changed()
        break
      }
      case 'rename': sound.page(); return void openRename(d!, s, name => { renameDish(d!, name); sound.tap(); changed(); draw() })
      case 'delete':
        if (!await ask({ title: w.deleteTitle(dishName(d!, s)), text: w.deleteText, yes: w.deleteYes, danger: true })) return
        deleteDish(s, d!)
        changed()
        break
    }
    draw()
  }
  root.addEventListener('click', act)
  draw()
}

export const composePart: Part = (host, { save: s, changed, say }: PartContext) => {
  const view = new ComposeView({
    known: s, get owned() { return s.parts }, stations: s.room.items.map(i => i.kind).filter(isStation), prices: PART_PRICE, corner: parts => `<span class="papillote-liked"><small>${t.papillote.menu.likedBy}</small>${likedBy(parts, s)}</span>`,
    onChange: () => changed(),
    onBuy: dish => {
      const ok = buyParts(s, dish)
      ok ? changed() : say(t.papillote.menu.poor)
      return ok
    },
    saved: parts => savedDish(s, parts),
    onRename: (dish, name) => { renameDish(dish, name); changed() },
    onSave: dish => {
      const w = t.papillote.menu, saved = saveDish(s, dish)
      if (!saved) return say(w.tooMany)
      changed(s.menu.includes(saved.id) ? w.saved : canCook(s, saved) ? w.savedOnly : `${w.savedAside} ${w.cannot(escapeHtml(dishName(saved, s)), stationOf(saved.method))}`)
    },
  })
  host.append(view.root)
}
