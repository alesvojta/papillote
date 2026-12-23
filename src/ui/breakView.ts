import { portionOf, RECIPE_IDS, RECIPES, STOCK_IDS, STOCK_PRICE, TIER, TIERS, UPGRADE_IDS, UPGRADES, type RecipeId, type StockId, type Tier, type UpgradeId } from '../game/content'
import {
  buyPortions, buyRecipe, buyStock, buyUpgrade, chooseTier, menuOf, portionCost, portions, rescue, toggleMenu, upgradePrice, type Save,
} from '../game/save'
import { t } from '../i18n/cs'
import { dishArt, itemArt, playerArt } from './art'
import { el, img } from './dom'
import { money } from './money'
import { sound, unlock } from './sound'

const PACK = 5

/** The calm part between shifts: choose the menu, shop, improve. */
export class BreakView {
  readonly root = el('break')
  private notice = ''

  constructor(private save: Save, private onChange: () => void, private onOpen: () => void, private onTitle: () => void) {
    const gift = rescue(save)
    if (gift) { this.notice = t.break.rescue(money(gift)); onChange() }
    this.root.addEventListener('click', e => this.act(e.target as HTMLElement))
    this.render()
  }

  destroy() { this.root.remove() }

  private act(from: HTMLElement) {
    const node = from.closest<HTMLElement>('[data-do]')
    if (!node) return
    unlock()
    const s = this.save, d = node.dataset, r = d.recipe as RecipeId
    if (d.do === 'open') {
      if (menuOf(s).some(m => portions(s, m) > 0)) { sound.page(); this.onOpen(); return }
      this.notice = t.break.empty
      sound.refused()
      this.render()
      return
    }
    if (d.do === 'title') { sound.page(); this.onTitle(); return }
    const buying: Partial<Record<string, () => boolean>> = {
      stock: () => buyStock(s, d.stock as StockId, Number(d.count)),
      portions: () => buyPortions(s, r, PACK),
      recipe: () => buyRecipe(s, r),
      upgrade: () => buyUpgrade(s, d.upgrade as UpgradeId),
    }
    const choosing: Partial<Record<string, () => boolean>> = {
      menu: () => toggleMenu(s, r),
      tier: () => chooseTier(s, r, Number(d.tier) as Tier),
    }
    const buy = buying[d.do!]
    const ok = (buy ?? choosing[d.do!])?.()
    if (!ok) sound.refused()
    else if (buy) sound.buy()
    else sound.tap()
    this.notice = ''
    this.onChange()
    this.render()
  }

  private render() {
    const s = this.save
    const poor = (price: number) => (s.coins < price ? 'disabled' : '')
    const needed = STOCK_IDS.filter(i => RECIPE_IDS.some(r => s.recipes[r].owned && portionOf(r).includes(i)))
    this.root.innerHTML = `
      <header><button class="me" data-do="title" title="${t.break.slots}" aria-label="${t.break.slots}">${img(playerArt(s.look))}</button><h1>${t.break.title}</h1><span class="day">${t.break.shift(s.shifts + 1)}</span>
        <p>${this.notice}</p><div class="coins">${money(s.coins)}</div>
        <button class="big" data-do="open">${t.break.open}</button></header>
      <section class="menu"><h2>${t.break.menu}</h2>${RECIPE_IDS.map(r => this.recipe(r, poor)).join('')}</section>
      <section class="stock"><h2>${t.break.stock}</h2>${needed.map(i => `
        <div class="row">${img(itemArt(i))}<span>${t.stock[i]}</span><b class="${s.stock[i] ? '' : 'zero'}">${s.stock[i]}</b>
          <button data-do="stock" data-stock="${i}" data-count="1" ${poor(STOCK_PRICE[i])}>+1<small>${money(STOCK_PRICE[i])}</small></button>
          <button data-do="stock" data-stock="${i}" data-count="5" ${poor(STOCK_PRICE[i] * 5)}>+5<small>${money(STOCK_PRICE[i] * 5)}</small></button>
        </div>`).join('')}</section>
      <section class="upgrades"><h2>${t.break.upgrades}</h2>${UPGRADE_IDS.map(u => {
        const price = upgradePrice(s, u)
        const dots = UPGRADES[u].map((_, i) => `<i class="${i < s.upgrades[u] ? 'on' : ''}"></i>`).join('')
        return `<div class="upgrade"><div><b>${t.upgrade[u][0]}</b><small>${t.upgrade[u][1]}</small><span class="dots">${dots}</span></div>
          ${price === null ? `<em>${t.break.maxed}</em>` : `<button data-do="upgrade" data-upgrade="${u}" ${poor(price)}>${money(price)}</button>`}</div>`
      }).join('')}</section>`
  }

  private recipe(r: RecipeId, poor: (n: number) => string): string {
    const p = this.save.recipes[r]
    const name = `<b class="name">${t.recipe[r]}</b>`
    if (!p.owned) {
      return `<div class="recipe locked">${img(dishArt(r))}<div>${name}
        <button data-do="recipe" data-recipe="${r}" ${poor(RECIPES[r].cost)}>${t.break.learn} ${money(RECIPES[r].cost)}</button></div></div>`
    }
    const stars = TIERS.map(k => {
      const open = k <= p.unlocked
      return `<button class="star ${k === p.tier ? 'chosen' : ''}" data-do="tier" data-recipe="${r}" data-tier="${k}"
        title="${t.tier[k]}: ${t.tierInfo[k]}" aria-label="${t.tier[k]}" ${open ? '' : 'disabled'}>${k}★</button>`
    }).join('')
    const left = TIER[p.unlocked].toNext - p.progress
    const cost = portionCost(r) * PACK
    return `<div class="recipe ${p.onMenu ? '' : 'off'}">
      ${img(dishArt(r))}
      <div>
        <div class="line">${name}<span class="price">${money(Math.round(RECIPES[r].price * TIER[p.tier].pay))}</span>
          <button class="toggle ${p.onMenu ? 'on' : ''}" data-do="menu" data-recipe="${r}">${p.onMenu ? t.break.onMenu : t.break.offMenu}</button></div>
        <div class="line stars">${stars}<small>${p.unlocked < 4 ? t.break.toNext(left) : ''}</small></div>
        <div class="tier-info"><b>${t.tier[p.tier]}</b>: ${t.tierInfo[p.tier]}</div>
        <div class="line"><small>${t.break.portions(portions(this.save, r))}</small>
          <button data-do="portions" data-recipe="${r}" ${poor(cost)}>${t.break.addPortions(PACK, money(cost))}</button></div>
      </div></div>`
  }
}
