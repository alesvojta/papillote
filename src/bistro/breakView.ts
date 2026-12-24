/** The break in the bistro: learn dishes, buy ingredients and let the place grow. */
import { PACK } from '../game/break'
import type { RecordId, Tier } from '../game/content'
import { buyRecord, chooseRecord, type Bistro, type Save } from '../game/save'
import { t } from '../i18n'
import { music } from '../music/player'
import { playerArt, waiterArt } from '../ui/art'
import { el, img } from '../ui/dom'
import { gramophoneButton, gramophoneCard, gramophoneSwitch } from '../ui/gramophone'
import { openHow } from '../ui/howTo'
import { money } from '../ui/money'
import { openSettings, settingsButton } from '../ui/settings'
import { sound, unlock } from '../ui/sound'
import { starButtons } from '../ui/stars'
import { streetButton } from '../ui/street'
import { bistroDishArt, bistroItemArt, clothArt, OVEN, roomArt } from './art'
import { BISTRO_STOCK_IDS, BISTRO_STOCK_PRICE, BISTRO_UPGRADE_IDS, BISTRO_UPGRADES, DESSERT, DISH_IDS, DISHES, uses, type BistroStockId, type BistroUpgradeId, type DishId } from './content'
import { bistroUpgradePrice, buyBistroUpgrade, buyDishPortions, buyItem, canOpenBistro, chooseDishTier, dishCost, dishPortions, dishPrice, learnDish, rescueBistro, setupOf } from './save'
import { HOME, TABLE_X } from './shift'

export class BistroBreakView {
  readonly root = el('break bistro-break')
  private notice = ''
  /** The gramophone is open above the break. */
  private playing = false

  private save: Bistro

  constructor(
    private player: Save, private onChange: () => void, private onOpen: () => void, private onTitle: () => void, private onStreet: (over: HTMLElement) => void,
  ) {
    const save = this.save = player.bistro!, gift = rescueBistro(save)
    if (gift) {
      this.notice = t.break.rescue(money(gift))
      onChange()
    }
    this.root.addEventListener('click', e => this.act(e.target as HTMLElement))
    addEventListener('keydown', this.onKey)
    this.render()
  }
  destroy() {
    removeEventListener('keydown', this.onKey)
    this.root.remove()
  }

  private onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && this.playing) this.showGramophone(false) }
  private showGramophone(on: boolean) {
    this.playing = on
    if (!on) music.stopSample()
    sound.page()
    this.render()
  }

  private act(from: HTMLElement) {
    const node = from.closest<HTMLElement>('[data-do]')
    // The backdrop closes the gramophone, a click inside its card does not.
    if (!node || (node.classList.contains('overlay') && from !== node)) return
    unlock()
    const d = node.dataset
    if (gramophoneSwitch(d, () => { if (this.playing) this.render() })) return
    const b = this.save, dish = d.dish as DishId
    this.notice = ''
    let ok = false
    switch (d.do) {
      case 'title': sound.page(); return this.onTitle()
      case 'settings': sound.page(); return openSettings({ venue: 'bistro', onLanguage: () => this.render() })
      case 'street': sound.page(); return this.onStreet(this.root)
      case 'gramophone': return this.showGramophone(!this.playing)
      case 'open':
        if (canOpenBistro(b)) { sound.page(); return b.shifts ? this.onOpen() : this.explain() }
        this.notice = t.bistro.empty
        break
      case 'record': case 'play':
        ok = d.do === 'record' ? buyRecord(this.player, d.record as RecordId, b) : chooseRecord(this.player, d.record as RecordId | 'mix', b)
        if (ok) music.play(b.playing, 'break')
        break
      case 'stock': ok = buyItem(b, d.stock as BistroStockId, Number(d.count)); break
      case 'portions': ok = buyDishPortions(b, dish, PACK); break
      case 'learn':
        ok = learnDish(b, dish)
        if (ok) this.notice = t.bistro.learned(t.bistro.dish[dish])
        break
      case 'tier': ok = chooseDishTier(b, dish, Number(d.tier) as Tier); break
      case 'upgrade': ok = buyBistroUpgrade(b, d.upgrade as BistroUpgradeId); break
    }
    if (ok) { d.do === 'play' || d.do === 'tier' ? sound.tap() : sound.buy(); this.onChange() } else sound.refused()
    this.render()
  }

  /** Before the first shift, since the bistro works differently from the burger bar. */
  private explain() {
    const close = openHow(this.root, 'bistro', t.bistro.start, () => { sound.page(); close(); this.onOpen() })
  }

  private render() {
    const b = this.save, poor = (price: number) => b.coins < price ? 'disabled' : ''
    const needed = BISTRO_STOCK_IDS.filter(i => b.recipes.some(d => uses(d, i)))
    const scrolled = this.root.querySelector('.rows')?.scrollTop ?? 0
    this.root.innerHTML = `
      <header><button class="me" data-do="title" title="${t.break.slots}" aria-label="${t.break.slots}">${img(playerArt(this.player.look))}</button><div><h1>${t.break.title}</h1><span class="day">${t.bistro.day(b.shifts + 1)}</span></div>
        <p>${this.notice}</p>${streetButton(this.player)}${gramophoneButton()}${settingsButton()}<div class="coins">${money(b.coins)}</div><button class="big" data-do="open">${t.bistro.start}</button></header>
      <section class="menu"><h2>${t.bistro.dishes}</h2>${DISH_IDS.map(d => this.dish(d, poor)).join('')}</section>
      <section class="stock"><h2>${t.bistro.stock}</h2><div class="rows ${needed.length > 12 ? 'long' : ''}">${needed.map(i => `
        <div class="row">${img(bistroItemArt(i))}<span>${t.bistro.item[i]}</span><b class="${b.stock[i] ? '' : 'zero'}">${b.stock[i]}</b>${[1, PACK].map(n => `
          <button data-do="stock" data-stock="${i}" data-count="${n}" ${poor(BISTRO_STOCK_PRICE[i] * n)}>+${n}<small>${money(BISTRO_STOCK_PRICE[i] * n)}</small></button>`).join('')}
        </div>`).join('')}</div></section>
      <section class="upgrades"><h2>${t.break.upgrades}</h2>${BISTRO_UPGRADE_IDS.map(u => {
        const price = bistroUpgradePrice(b, u)
        const dots = BISTRO_UPGRADES[u].map((_, i) => `<i class="${i < b.upgrades[u] ? 'on' : ''}"></i>`).join('')
        return `<div class="upgrade"><div><b>${t.bistro.upgrade[u][0]}<span class="dots">${dots}</span></b><small>${t.bistro.upgrade[u][1]}</small></div>
          ${price === null ? `<em>${t.break.maxed}</em>` : `<button data-do="upgrade" data-upgrade="${u}" ${poor(price)}>${money(price)}</button>`}</div>`
      }).join('')}
      <h2>${t.bistro.yours}</h2>${this.picture()}</section>${this.playing ? gramophoneCard(this.player, b) : ''}`
    this.root.querySelector('.rows')!.scrollTop = scrolled
  }

  private dish(d: DishId, poor: (n: number) => string): string {
    const b = this.save, { price, bake, cost } = DISHES[d], pack = dishCost(d) * PACK
    if (b.recipes.includes(d)) return `<div class="recipe"><div class="dish">${img(bistroDishArt(d))}${this.needs(d)}</div><div>
      <div class="line"><b class="name">${t.bistro.dish[d]}</b><span class="price">${money(dishPrice(d, b.stars[d].tier))}</span><small>${t.bistro.bake(bake)}</small></div>
      ${starButtons(b.stars[d], `data-dish="${d}"`)}
      <div class="line"><small>${t.break.portions(dishPortions(b.stock, d))}</small><button data-do="portions" data-dish="${d}" ${poor(pack)}>${t.break.addPortions(PACK, money(pack))}</button></div></div></div>`
    return `<div class="recipe locked"><div class="dish">${img(bistroDishArt(d))}</div><div>
      <div class="line"><b class="name">${t.bistro.dish[d]}</b><span class="price">${money(price)}</span></div>
      <small>${t.bistro.bake(bake)}${d === DESSERT ? `, ${t.bistro.dessert}` : ''}</small>
      ${this.needs(d)}
      <div class="line"><i></i><button class="learn" data-do="learn" data-dish="${d}" ${poor(cost)}>${t.break.learn} ${money(cost)}</button></div></div></div>`
  }
  private needs(d: DishId) { return `<div class="needs">${DISHES[d].steps.map(i => `<span title="${t.bistro.item[i]}">${img(bistroItemArt(i))}</span>`).join('')}</div>` }
  /** The dining room and the kitchen just as they will look in the next shift. */
  private picture() {
    const setup = setupOf(this.save)
    return `<div class="picture"><div class="bistro">${img(roomArt(setup))}
      ${TABLE_X[setup.tables].map((x, i) => `<div class="dining" style="left:${x - 120}px">${img(clothArt())}<u></u><b>${i + 1}</b></div>`).join('')}
      <div class="player waiter" style="transform:translate(${HOME.x}px,${HOME.y}px)"><div class="body">${img(waiterArt())}</div></div>
      ${Array.from({ length: setup.oven }, (_, i) => { const p = OVEN(setup.oven, i); return `<div class="oven empty" style="left:${p.x}px;top:${p.y}px"></div>` }).join('')}</div></div>`
  }
}
