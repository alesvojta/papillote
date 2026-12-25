/** The break in Papillote: the room to build in, and windows for the menu, composing dishes and the staff. */
import type { Papillote, Save } from '../game/save'
import { t } from '../i18n'
import { playerArt } from '../ui/art'
import { openCard } from '../ui/dialog'
import { el, img } from '../ui/dom'
import { money } from '../ui/money'
import { openSettings, settingsButton } from '../ui/settings'
import { shopButton, streetButton } from '../ui/shop'
import { sound, unlock } from '../ui/sound'
import { BUILD_EVENT, readyHtml, roomPart } from './buildView'
import { noteSteps } from './guide'
import { BreakGuide } from './guideView'
import { comingHtml, composePart, menuPart } from './menuView'
import { canCook, criticComes, menuDishes, missingToOpen, type Missing } from './save'
import { staffPart } from './staffView'

export const WINDOWS = ['menu', 'compose', 'staff'] as const
export type WindowId = (typeof WINDOWS)[number]
/** What a part of the break gets to work with. */
export interface PartContext {
  player: Save
  save: Papillote
  /** Call it after every change of the saved game: stores it and refreshes the purse, with a notice if there is one. Notices are HTML, so escape names of dishes. */
  changed(notice?: string): void
  /** Only shows a notice in the header and in the open window, such as why something cannot be done. */
  say(notice: string): void
  /** Goes to another window, closing the one that is open. */
  open(window: WindowId): void
}
/** Draws one part of the break into its place and handles its clicks. What it returns runs when the place goes away. */
export type Part = (host: HTMLElement, context: PartContext) => (() => void) | void
export type Parts = Partial<Record<'room' | WindowId, Part>>
/** The parts there are. A window without one cannot be opened. */
const PARTS: Parts = { room: roomPart, menu: menuPart, compose: composePart, staff: staffPart }

export class PapilloteBreakView {
  readonly root = el('break papillote-break', '<header></header><section class="room"></section><footer><div class="goods"></div><nav></nav></footer>')
  private header = this.root.querySelector('header')!
  private notice = ''
  private save: Papillote
  private leaveRoom: (() => void) | void = undefined
  private closeWindow: (() => void) | null = null
  private guide: BreakGuide

  /** Without `onOpen` the shift cannot be started. */
  constructor(
    private player: Save, private onChange: () => void, private onOpen: (() => void) | null, private onTitle: () => void,
    private onShop: (which: 'shop' | 'street', over: HTMLElement, redraw: () => void) => void, private parts: Parts = PARTS,
  ) {
    this.save = player.papillote!
    this.root.addEventListener('click', e => this.act(e.target as HTMLElement))
    this.render()
    this.guide = new BreakGuide(this.root, this.save, () => { this.onChange(); this.renderHeader() })
  }
  destroy() {
    this.guide.destroy()
    this.closeWindow?.()
    this.leaveRoom?.()
    this.root.remove()
  }

  private act(from: HTMLElement) {
    // The parts have buttons of their own.
    const node = from.closest<HTMLElement>('header [data-do], nav [data-do], .goods [data-do]')
    if (!node) return
    unlock()
    const { do: what, window, missing } = node.dataset
    this.notice = ''
    switch (what) {
      case 'title': sound.page(); return this.onTitle()
      case 'shop': case 'street': sound.page(); return this.onShop(what, this.root, () => this.renderHeader())
      case 'settings': sound.page(); return openSettings({ venue: 'papillote', onLanguage: () => { this.notice = ''; this.render() } })
      case 'window': sound.page(); return this.openWindow(window as WindowId)
      case 'fix': sound.page(); return this.fix(missing as Missing)
      case 'open': {
        const [missing] = missingToOpen(this.save)
        if (!missing) { sound.page(); return this.onOpen!() }
        sound.refused()
        this.say(`${t.papillote.break.missing[missing]}<button data-do="fix" data-missing="${missing}">${t.papillote.break.build.fix}</button>`)
      }
    }
  }

  /** Goes to where the player gets what is missing. */
  private fix(missing: Missing) {
    this.renderHeader()
    if (missing === 'menu') this.openWindow(this.save.dishes.length ? 'menu' : 'compose')
    else this.root.querySelector('.room')!.dispatchEvent(new CustomEvent(BUILD_EVENT, { detail: missing }))
  }
  private say(notice: string) {
    this.notice = notice
    this.renderHeader()
  }
  private context(): PartContext {
    return {
      player: this.player, save: this.save, say: notice => this.say(notice),
      open: id => { this.closeWindow?.(); this.openWindow(id) },
      changed: (notice = '') => { noteSteps(this.save); this.onChange(); this.say(notice) },
    }
  }
  private openWindow(id: WindowId) {
    let leave: (() => void) | void
    this.closeWindow = openCard(this.root, `papillote-window ${id}-window`, `<div class="window-top"><h2>${t.papillote.break.windows[id]}</h2><p></p><div class="coins"></div></div><div class="content"></div>`, () => {}, () => {
      this.closeWindow = null
      leave?.()
      this.renderHeader()
      this.guide.left(id)
    })
    this.notice = ''
    this.renderHeader()
    leave = this.parts[id]!(this.root.querySelector('.papillote-window .content')!, this.context())
  }

  /** Everything anew, the room included. */
  private render() {
    this.leaveRoom?.()
    const room = this.root.querySelector<HTMLElement>('.room')!
    room.innerHTML = ''
    room.ariaLabel = t.papillote.break.room
    this.root.querySelector('nav')!.innerHTML = WINDOWS.map(id =>
      `<button data-do="window" data-window="${id}" ${this.parts[id] ? '' : 'disabled'}>${t.papillote.break.windows[id]}${id === 'menu' ? comingHtml(this.save) : ''}</button>`).join('')
    this.renderHeader()
    this.leaveRoom = this.parts.room?.(room, this.context())
  }
  private renderHeader() {
    const s = this.save, focused = this.header.contains(document.activeElement) ? (document.activeElement as HTMLElement).dataset.do : null
    this.header.innerHTML = `<button class="me" data-do="title" title="${t.break.slots}" aria-label="${t.break.slots}">${img(playerArt(this.player.look))}</button><div><h1>${t.break.title}</h1><span class="day">${t.papillote.break.day(s.shifts + 1)}${criticComes(s) ? ` · ${t.papillote.break.critic.due}` : ''}</span></div>
      <p>${this.notice}</p>${streetButton(this.player)}${shopButton(this.player)}${settingsButton()}<div class="coins">${money(s.coins)}</div><button class="big" data-do="open" ${this.onOpen ? '' : 'disabled'}>${t.papillote.break.open}</button>`
    this.root.querySelector('.goods')!.innerHTML = readyHtml(s)
    const menu = this.root.querySelector<HTMLElement>('nav [data-window=menu]'), alert = menuDishes(s).some(d => !canCook(s, d))
    menu?.classList.toggle('alert', alert)
    if (menu) menu.title = alert ? t.papillote.menu.alert : t.papillote.menu.coming
    const top = this.root.querySelector('.window-top')
    if (top) {
      top.querySelector('p')!.innerHTML = this.notice
      top.querySelector('.coins')!.innerHTML = money(s.coins)
    }
    if (focused) this.header.querySelector<HTMLElement>(`[data-do="${focused}"]`)?.focus({ preventScroll: true })
  }
}
