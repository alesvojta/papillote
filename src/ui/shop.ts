/** Everything beside the daily shopping: a card with tabs for cooks, hats and records, and the street, which is the same card with a single page. Only in the game for one. */
import { venueOf, type Save } from '../game/save'
import { t } from '../i18n'
import { music } from '../music/player'
import { gramophonePage } from './gramophone'
import { openCard } from './dialog'
import { img } from './dom'
import { money } from './money'
import { shopArt } from './art'
import { sound } from './sound'
import { staffPage } from './staff'
import { streetPage } from './street'
import { wardrobePage } from './wardrobe'

/** One tab. It is made anew for every drawing, so it always shows the current state. */
export interface Page {
  id: 'cooks' | 'wardrobe' | 'gramophone' | 'street'
  title: string
  icon: string
  /** What the player could buy now or has not looked at yet. A dot points to it until they open the tab. */
  offers: string[]
  html: string
  /** Shown instead of the purse of this venue. */
  coins?: string
  /** What a click did: something bought, something changed for free, the player went elsewhere, or nothing. */
  act(button: HTMLElement): Result | Promise<Result>
}
export type Result = 'bought' | 'changed' | 'left' | 'refused' | 'shown' | null

/** `redraw` is for what changes by itself, such as a sample coming to its end. */
const pagesOf = (which: 'shop' | 'street', s: Save, redraw = () => {}): Page[] =>
  (which === 'street' ? [streetPage(s)] : [staffPage(s), wardrobePage(s), gramophonePage(s, redraw)]).filter(p => p !== null)

/** Offers already looked at. Lasts until the game is loaded again. */
const seen = new WeakMap<Save, Set<string>>()
const hasNews = (s: Save, p: Page) => p.offers.some(o => !seen.get(s)?.has(o))
/** The tab opened last. */
let last: Page['id'] = 'cooks'

export const shopButton = (s: Save) =>
  `<button class="shop-button" data-do="shop">${img(shopArt())}${t.shop.title}${pagesOf('shop', s).some(p => hasNews(s, p)) ? '<i></i>' : ''}</button>`

/** The way to the street; nothing until there is something to see. */
export const streetButton = (s: Save) => pagesOf('street', s).map(p =>
  `<button class="shop-button only" data-do="street" title="${p.title}" aria-label="${p.title}">${img(p.icon)}${hasNews(s, p) ? '<i></i>' : ''}</button>`).join('')

/** What tells the buttons of one card apart, whatever they do at the moment. */
const KEYS = ['tab', 'hat', 'part', 'value', 'record', 'channel', 'cook', 'recipe']

/** `onMove` follows once the player is in another venue, `onClose` however the shop closes. */
export function openShop(which: 'shop' | 'street', over: HTMLElement, s: Save, { store, onMove, onClose }: { store(): void; onMove(): void; onClose(): void }) {
  let page: Page
  const html = () => {
    const pages = pagesOf(which, s, redraw)
    page = pages.find(p => p.id === last) ?? pages[0]
    seen.set(s, new Set([...seen.get(s) ?? [], ...page.offers]))
    return `<div class="shop-top">${which === 'street' ? `<h2>${img(page.icon)}${page.title}</h2>` : pages.map(p => `<button data-tab="${p.id}" aria-pressed="${p === page}">${img(p.icon)}${p.title}${hasNews(s, p) ? '<i></i>' : ''}</button>`).join('')}
      <div class="coins">${page.coins ?? money(venueOf(s, s.venue)!.coins)}</div></div><div class="shop-page ${page.id}-page">${page.html}</div>`
  }
  let open = true
  const redraw = () => { if (open) content.innerHTML = html() }
  const close = openCard(over, 'shop', `<div class="content">${html()}</div>`, async button => {
    const d = button.dataset
    if (d.tab) {
      last = d.tab as Page['id']
      music.stopSample()
      sound.page()
    } else {
      const result = await page.act(button)
      if (!result) return
      if (result === 'left') { close(); return onMove() }
      if (result === 'refused') return sound.refused()
      if (result === 'bought') sound.buy()
      if (result === 'changed') sound.tap()
      if (result !== 'shown') store()
    }
    if (!open) return
    redraw()
    // The button was drawn anew, so the keyboard has to find it again.
    const buttons = [...content.querySelectorAll<HTMLElement>('button:not(:disabled)')]
    ;(buttons.find(b => KEYS.every(k => b.dataset[k] === d[k])) ?? buttons[0]).focus({ preventScroll: true })
  }, () => {
    open = false
    music.stopSample()
    onClose()
  })
  const content = over.querySelector<HTMLElement>('.shop .content')!
}
