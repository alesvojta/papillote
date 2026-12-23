/** The break in the bistro: learn dishes, buy ingredients and let the place grow. */
import { PACK } from '../game/break'
import type { Save } from '../game/save'
import { t } from '../i18n'
import { cs } from '../i18n/cs'
import { playerArt, waiterArt } from '../ui/art'
import { openCard } from '../ui/dialog'
import { el, img } from '../ui/dom'
import { money } from '../ui/money'
import { sound, unlock } from '../ui/sound'
import { streetButton } from '../ui/street'
import { bistroDishArt, bistroItemArt, clothArt, OVEN, roomArt } from './art'
import { BISTRO_STOCK_IDS, BISTRO_STOCK_PRICE, BISTRO_UPGRADE_IDS, BISTRO_UPGRADES, DESSERT, DISH_IDS, DISHES, uses, type BistroStockId, type BistroUpgradeId, type DishId } from './content'
import { bistroUpgradePrice, buyBistroUpgrade, buyDishPortions, buyItem, canOpenBistro, dishCost, dishPortions, learnDish, rescueBistro, setupOf, type BistroSave } from './save'
import { HOME, TABLE_X } from './shift'
import { BREAK, DISH, itemName, UPGRADE } from './texts'

export class BistroBreakView {
  readonly root = el('break bistro-break')
  private notice = ''

  private save: BistroSave

  constructor(
    private player: Save, private onChange: () => void, private onOpen: () => void, private onTitle: () => void, private onStreet: (over: HTMLElement) => void,
  ) {
    const save = this.save = player.bistro!, gift = rescueBistro(save)
    if (gift) {
      this.notice = cs.break.rescue(money(gift))
      onChange()
    }
    this.root.addEventListener('click', e => this.act(e.target as HTMLElement))
    this.render()
  }
  destroy() { this.root.remove() }

  private act(from: HTMLElement) {
    const d = from.closest<HTMLElement>('[data-do]')?.dataset
    if (!d) return
    unlock()
    const b = this.save, dish = d.dish as DishId
    this.notice = ''
    let ok = false
    switch (d.do) {
      case 'title': sound.page(); return this.onTitle()
      case 'street': sound.page(); return this.onStreet(this.root)
      case 'open':
        if (canOpenBistro(b)) { sound.page(); return b.shifts ? this.onOpen() : this.explain() }
        this.notice = BREAK.empty
        break
      case 'stock': ok = buyItem(b, d.stock as BistroStockId, Number(d.count)); break
      case 'portions': ok = buyDishPortions(b, dish, PACK); break
      case 'learn':
        ok = learnDish(b, dish)
        if (ok) this.notice = BREAK.learned(DISH[dish])
        break
      case 'upgrade': ok = buyBistroUpgrade(b, d.upgrade as BistroUpgradeId); break
    }
    if (ok) { sound.buy(); this.onChange() } else sound.refused()
    this.render()
  }

  /** Before the first shift, since the bistro works differently from the burger bar. */
  private explain() {
    const close = openCard(this.root, 'bistro-how', `<h2>${t.bistro.howTitle}</h2><ol>${t.bistro.how.map(x => `<li>${x}</li>`).join('')}</ol>
      <button class="big">${t.bistro.start}</button>`, () => { sound.page(); close(); this.onOpen() })
  }

  private render() {
    const b = this.save, poor = (price: number) => b.coins < price ? 'disabled' : ''
    const needed = BISTRO_STOCK_IDS.filter(i => b.recipes.some(d => uses(d, i)))
    const scrolled = this.root.querySelector('.rows')?.scrollTop ?? 0
    this.root.innerHTML = `
      <header><button class="me" data-do="title" title="${cs.break.slots}" aria-label="${cs.break.slots}">${img(playerArt(this.player.look))}</button><h1>${cs.break.title}</h1><span class="day">${BREAK.day(b.shifts + 1)}</span>
        <p>${this.notice}</p>${streetButton(this.player)}<div class="coins">${money(b.coins)}</div><button class="big" data-do="open">${BREAK.open}</button></header>
      <section class="menu"><h2>${BREAK.dishes}</h2>${DISH_IDS.map(d => this.dish(d, poor)).join('')}</section>
      <section class="stock"><h2>${BREAK.stock}</h2><div class="rows ${needed.length > 12 ? 'long' : ''}">${needed.map(i => `
        <div class="row">${img(bistroItemArt(i))}<span>${itemName(i)}</span><b class="${b.stock[i] ? '' : 'zero'}">${b.stock[i]}</b>${[1, PACK].map(n => `
          <button data-do="stock" data-stock="${i}" data-count="${n}" ${poor(BISTRO_STOCK_PRICE[i] * n)}>+${n}<small>${money(BISTRO_STOCK_PRICE[i] * n)}</small></button>`).join('')}
        </div>`).join('')}</div></section>
      <section class="upgrades"><h2>${cs.break.upgrades}</h2>${BISTRO_UPGRADE_IDS.map(u => {
        const price = bistroUpgradePrice(b, u)
        const dots = BISTRO_UPGRADES[u].map((_, i) => `<i class="${i < b.upgrades[u] ? 'on' : ''}"></i>`).join('')
        return `<div class="upgrade"><div><b>${UPGRADE[u][0]}<span class="dots">${dots}</span></b><small>${UPGRADE[u][1]}</small></div>
          ${price === null ? `<em>${cs.break.maxed}</em>` : `<button data-do="upgrade" data-upgrade="${u}" ${poor(price)}>${money(price)}</button>`}</div>`
      }).join('')}
      <h2>${BREAK.yours}</h2>${this.picture()}</section>`
    this.root.querySelector('.rows')!.scrollTop = scrolled
  }

  private dish(d: DishId, poor: (n: number) => string): string {
    const b = this.save, { price, bake, cost } = DISHES[d], known = b.recipes.includes(d), pack = dishCost(d) * PACK
    return `<div class="recipe ${known ? '' : 'locked'}"><div class="dish">${img(bistroDishArt(d))}</div><div>
      <div class="line"><b class="name">${DISH[d]}</b><span class="price">${money(price)}</span></div>
      <small>${BREAK.bake(bake)}${d === DESSERT ? `, ${BREAK.dessert}` : ''}</small>
      <div class="needs">${DISHES[d].steps.map(i => `<span title="${itemName(i)}">${img(bistroItemArt(i))}</span>`).join('')}</div>
      <div class="line">${known
        ? `<small>${cs.break.portions(dishPortions(b.stock, d))}</small><button data-do="portions" data-dish="${d}" ${poor(pack)}>${cs.break.addPortions(PACK, money(pack))}</button>`
        : `<i></i><button class="learn" data-do="learn" data-dish="${d}" ${poor(cost)}>${cs.break.learn} ${money(cost)}</button>`}</div></div></div>`
  }
  /** The dining room and the kitchen just as they will look in the next shift. */
  private picture() {
    const setup = setupOf(this.save)
    return `<div class="picture"><div class="bistro">${img(roomArt(setup))}
      ${TABLE_X[setup.tables].map((x, i) => `<div class="dining" style="left:${x - 120}px">${img(clothArt())}<u></u><b>${i + 1}</b></div>`).join('')}
      <div class="player waiter" style="transform:translate(${HOME.x}px,${HOME.y}px)"><div class="body">${img(waiterArt())}</div></div>
      ${Array.from({ length: setup.oven }, (_, i) => { const p = OVEN(setup.oven, i); return `<div class="oven empty" style="left:${p.x}px;top:${p.y}px"></div>` }).join('')}</div></div>`
  }
}
