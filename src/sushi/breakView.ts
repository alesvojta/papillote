/** The break in the sushi bar: learn rolls, buy ingredients and let the place grow. */
import { PACK } from '../game/break'
import type { Tier } from '../game/content'
import type { Save, Sushi } from '../game/save'
import { t } from '../i18n'
import { playerArt } from '../ui/art'
import { el, img } from '../ui/dom'
import { openHow } from '../ui/howTo'
import { money } from '../ui/money'
import { openSettings, settingsButton } from '../ui/settings'
import { sound, unlock } from '../ui/sound'
import { shopButton, streetButton } from '../ui/shop'
import { starButtons } from '../ui/stars'
import { barArt, catArt, coverArt, knifeArt, plateArt, ROLL, rollArt, sushiItemArt } from './art'
import { beltPoint, KINDS, PACE, rollNeeds, ROLLS, START, SUSHI_STOCK_IDS, SUSHI_STOCK_PRICE, SUSHI_UPGRADE_IDS, SUSHI_UPGRADES, type Kind, type SushiStockId, type SushiUpgradeId } from './content'
import { buyRolls, buySushiItem, buySushiUpgrade, canOpenSushi, chooseRollTier, learnKind, platePrice, rescueSushi, rollCost, rollsLeft, setupOf, sushiUpgradePrice } from './save'

export class SushiBreakView {
  readonly root = el('break sushi-break')
  private notice = ''
  private save: Sushi

  constructor(
    private game: Save, private onChange: () => void, private onOpen: () => void, private onTitle: () => void,
    private onShop: (which: 'shop' | 'street', over: HTMLElement, redraw: () => void) => void,
  ) {
    this.save = game.venues.sushi!
    this.rescue()
    this.root.addEventListener('click', e => this.act(e.target as HTMLElement))
    this.render()
  }
  destroy() { this.root.remove() }

  /** The neighbour helps whoever could not cut anything any more. Returns whether it was needed. */
  private rescue(): boolean {
    const gift = rescueSushi(this.save)
    if (!gift) return false
    this.notice = t.break.rescue(money(gift))
    this.onChange()
    return true
  }
  private act(from: HTMLElement) {
    const node = from.closest<HTMLElement>('[data-do]')
    if (!node) return
    unlock()
    const d = node.dataset
    const s = this.save, kind = d.kind as Kind
    this.notice = ''
    let ok = false
    switch (d.do) {
      case 'title': sound.page(); return this.onTitle()
      case 'shop': case 'street': sound.page(); return this.onShop(d.do, this.root, () => this.render())
      case 'settings': sound.page(); return openSettings({ venue: 'sushi', onLanguage: () => this.render() })
      case 'open':
        if (canOpenSushi(s)) { sound.page(); return s.shifts ? this.onOpen() : this.explain() }
        // Everything may have been spent on something else since the break began.
        if (!this.rescue()) this.notice = t.sushi.empty
        break
      case 'stock': ok = buySushiItem(s, d.stock as SushiStockId, Number(d.count)); break
      case 'rolls': ok = buyRolls(s, kind, PACK); break
      case 'learn':
        ok = learnKind(s, kind)
        if (ok) this.notice = t.sushi.learned(t.sushi.kind[kind])
        break
      case 'tier': ok = chooseRollTier(s, kind, Number(d.tier) as Tier); break
      case 'upgrade': ok = buySushiUpgrade(s, d.upgrade as SushiUpgradeId); break
    }
    if (ok) { d.do === 'tier' ? sound.tap() : sound.buy(); this.onChange() } else sound.refused()
    this.render()
  }

  /** Before the first shift, since the sushi bar works differently from the other venues. */
  private explain() {
    const close = openHow(this.root, 'sushi', t.sushi.start, () => { sound.page(); close(); this.onOpen() })
  }

  private render() {
    const s = this.save, poor = (price: number) => s.coins < price ? 'disabled' : ''
    const needed = SUSHI_STOCK_IDS.filter(i => s.kinds.some(k => rollNeeds(k).includes(i)))
    this.root.innerHTML = `
      <header><button class="me" data-do="title" title="${t.break.slots}" aria-label="${t.break.slots}">${img(playerArt(this.game.player.look))}</button><div><h1>${t.break.title}</h1><span class="day">${t.sushi.day(s.shifts + 1)}</span></div>
        <p>${this.notice}</p>${streetButton(this.game)}${shopButton(this.game)}${settingsButton()}<div class="coins">${money(s.coins)}</div><button class="big" data-do="open">${t.sushi.start}</button></header>
      <section class="menu"><h2>${t.sushi.rolls}</h2>${KINDS.map(k => this.kind(k, poor)).join('')}</section>
      <section class="stock"><h2>${t.sushi.stock}</h2><div class="rows">${needed.map(i => `
        <div class="row">${img(sushiItemArt(i))}<span>${t.sushi.item[i]}</span><b class="${s.stock[i] ? '' : 'zero'}">${s.stock[i]}</b>${[1, PACK].map(n => `
          <button data-do="stock" data-stock="${i}" data-count="${n}" ${poor(SUSHI_STOCK_PRICE[i] * n)}>+${n}<small>${money(SUSHI_STOCK_PRICE[i] * n)}</small></button>`).join('')}
        </div>`).join('')}</div></section>
      <section class="upgrades"><h2>${t.break.upgrades}</h2>${SUSHI_UPGRADE_IDS.map(u => {
        const price = sushiUpgradePrice(s, u)
        const dots = SUSHI_UPGRADES[u].map((_, i) => `<i class="${i < s.upgrades[u] ? 'on' : ''}"></i>`).join('')
        return `<div class="upgrade"><div><b>${t.sushi.upgrade[u][0]}<span class="dots">${dots}</span></b><small>${t.sushi.upgrade[u][1]}</small></div>
          ${price === null ? `<em>${t.break.maxed}</em>` : `<button data-do="upgrade" data-upgrade="${u}" ${poor(price)}>${money(price)}</button>`}</div>`
      }).join('')}
      <h2>${t.sushi.yours}</h2>${this.picture()}</section>`
  }

  private kind(k: Kind, poor: (n: number) => string): string {
    const s = this.save, { price, cost } = ROLLS[k], pack = rollCost(k) * PACK
    const needs = `<div class="needs">${rollNeeds(k).map(i => `<span title="${t.sushi.item[i]}">${img(sushiItemArt(i))}</span>`).join('')}</div>`
    if (s.kinds.includes(k)) return `<div class="recipe"><div class="dish">${img(plateArt(k))}${needs}</div><div>
      <div class="line"><b class="name">${t.sushi.kind[k]}</b><span class="price">${t.sushi.perPlate(money(platePrice(k, s.stars[k].tier)))}</span><small>${t.sushi.pace[k]}</small></div>
      ${starButtons(s.stars[k], `data-kind="${k}"`, { names: t.sushi.tier, infos: t.sushi.tierInfo, toNext: t.sushi.toNext })}
      <div class="line"><small>${t.sushi.stockFor(rollsLeft(s.stock, k))}</small><button data-do="rolls" data-kind="${k}" ${poor(pack)}>${t.sushi.addRolls(PACK, money(pack))}</button></div></div></div>`
    return `<div class="recipe locked"><div class="dish">${img(plateArt(k))}</div><div>
      <div class="line"><b class="name">${t.sushi.kind[k]}</b><span class="price">${t.sushi.perPlate(money(price))}</span></div>
      <div class="line"><small>${t.sushi.pace[k]}</small>${needs}</div>
      <div class="line"><i></i><button class="learn" data-do="learn" data-kind="${k}" ${poor(cost)}>${t.break.learn} ${money(cost)}</button></div></div></div>`
  }
  /** The bar just as it will look in the next shift, with something on the belt. */
  private picture() {
    const { kinds, seats, laps, tolerance } = setupOf(this.save), cover = laps > START.laps ? img(coverArt()) : ''
    const spots = Array.from({ length: PACE.places }, (_, i) => { const { x, y } = beltPoint(i / PACE.places); return `style="transform:translate(${x}px,${y}px)"` })
    return `<div class="picture"><div class="sushi cutting">${img(barArt(seats))}
      <div>${spots.map(at => `<u class="spot-mark" ${at}></u>`).join('')}</div>
      <div class="chef"><div>${img(playerArt(this.game.player.look))}</div></div>
      ${catArt(this.save.upgrades.cat)}
      <div class="roll-art" style="left:402px;top:474px">${img(rollArt(kinds[kinds.length - 1], []))}</div>
      <div class="knife" style="transform:translate(${ROLL.x + ROLL.w / 2}px,0)">${img(knifeArt(tolerance > START.tolerance))}</div>
      <div class="plates">${spots.map((at, i) => i % 4 === 3 ? '' : `<div class="plate" ${at}><div>${img(plateArt(kinds[i % kinds.length]))}${cover}</div></div>`).join('')}</div></div></div>`
  }
}
