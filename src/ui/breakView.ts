import { MENU_SIZE, portionOf, POWER, POWERUP_IDS, POWERUPS, RECIPE_IDS, RECIPES, RECORD_IDS, RECORDS, STOCK_IDS, STOCK_PRICE, TIER, TIERS, UPGRADE_IDS, UPGRADES, type PowerupId, type RecipeId, type RecordId, type StockId, type Tier, type UpgradeId } from '../game/content'
import {
  buyPortions, buyPowerup, buyRecipe, buyRecord, buyStock, buyUpgrade, chooseRecord, chooseTier, menuFull, menuOf, portionCost, portions, rescue, toggleLoadout, toggleMenu, upgradePrice, type Save,
} from '../game/save'
import { t } from '../i18n/cs'
import { music } from '../music/player'
import { audioIcon, dishArt, gramophoneArt, itemArt, playerArt, powerupArt, recordArt } from './art'
import { el, img } from './dom'
import { money } from './money'
import { isMuted, sound, toggleMute, unlock, type Channel } from './sound'

const PACK = 5

/** The calm part between shifts: choose the menu, shop, improve. */
export class BreakView {
  readonly root = el('break')
  private notice = ''
  private gramophone = false
  /** Shows the recipes that are not on the menu. */
  private others = false

  constructor(private save: Save, private onChange: () => void, private onOpen: () => void, private onTitle: () => void) {
    const gift = rescue(save)
    if (gift) { this.notice = t.break.rescue(money(gift)); onChange() }
    this.root.addEventListener('click', e => this.act(e.target as HTMLElement))
    addEventListener('keydown', this.onKey)
    this.render()
  }

  destroy() {
    removeEventListener('keydown', this.onKey)
    this.root.remove()
  }

  private onKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape' && this.gramophone) this.showGramophone(false)
  }
  private showGramophone(on: boolean) {
    this.gramophone = on
    if (!on) music.stopSample()
    sound.page()
    this.render()
  }

  private act(from: HTMLElement) {
    const node = from.closest<HTMLElement>('[data-do]')
    // The backdrop closes the gramophone, a click inside the card does not.
    if (!node || (node.classList.contains('overlay') && from !== node)) return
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
    if (d.do === 'tab') { this.others = d.tab === 'others'; sound.page(); this.render(); return }
    if (d.do === 'gramophone') { this.showGramophone(!this.gramophone); return }
    if (d.do === 'sample') {
      const id = d.record as RecordId
      if (music.sampling === id) music.stopSample()
      else music.sample(id, () => { if (this.gramophone) this.render() })
      this.render()
      return
    }
    if (d.do === 'mute') { toggleMute(d.channel as Channel); sound.tap(); this.render(); return }
    const buying: Partial<Record<string, () => boolean>> = {
      stock: () => buyStock(s, d.stock as StockId, Number(d.count)),
      portions: () => buyPortions(s, r, PACK),
      recipe: () => buyRecipe(s, r),
      record: () => buyRecord(s, d.record as RecordId),
      powerup: () => buyPowerup(s, d.power as PowerupId),
      upgrade: () => buyUpgrade(s, d.upgrade as UpgradeId),
    }
    const choosing: Partial<Record<string, () => boolean>> = {
      loadout: () => toggleLoadout(s, d.power as PowerupId),
      menu: () => toggleMenu(s, r),
      play: () => chooseRecord(s, d.record as RecordId | 'mix'),
      tier: () => chooseTier(s, r, Number(d.tier) as Tier),
    }
    const buy = buying[d.do!]
    const ok = (buy ?? choosing[d.do!])?.()
    if (!ok) sound.refused()
    else if (buy) sound.buy()
    else sound.tap()
    if (ok && (d.do === 'record' || d.do === 'play')) music.play(s.playing, 'break')
    this.notice = ''
    if (d.do === 'recipe' && ok) this.notice = (s.recipes[r].onMenu ? t.break.learned : t.break.learnedFull)(t.recipe[r])
    if (d.do === 'menu' && !ok) this.notice = s.recipes[r].onMenu ? t.break.lastOne : t.break.menuFull(MENU_SIZE)
    this.onChange()
    this.render()
  }

  private render() {
    const s = this.save
    const poor = (price: number) => (s.coins < price ? 'disabled' : '')
    const menu = menuOf(s), rest = RECIPE_IDS.filter(r => !menu.includes(r))
    const needed = STOCK_IDS.filter(i => menu.some(r => portionOf(r).includes(i)))
    const tempting = rest.some(r => !s.recipes[r].owned && s.coins >= RECIPES[r].cost)
    const tab = (id: string, label: string, on: boolean, extra = '') => `<button class="tab" data-do="tab" data-tab="${id}" aria-pressed="${on}">${label}${extra}</button>`
    const scrolled = this.root.querySelector('.rows')?.scrollTop ?? 0
    this.root.innerHTML = `
      <header><button class="me" data-do="title" title="${t.break.slots}" aria-label="${t.break.slots}">${img(playerArt(s.look))}</button><h1>${t.break.title}</h1><span class="day">${t.break.shift(s.shifts + 1)}</span>
        <p>${this.notice}</p><button class="me" data-do="gramophone" title="${t.gramophone.title}" aria-label="${t.gramophone.title}">${img(gramophoneArt())}</button>
        <div class="coins">${money(s.coins)}</div>
        <button class="big" data-do="open">${t.break.open}</button></header>
      <section class="menu"><div class="tabs">${tab('menu', t.break.menu, !this.others, ` <small>${menu.length}/${MENU_SIZE}</small>`)}${rest.length ? tab('others', t.break.others, this.others, tempting ? '<i></i>' : '') : ''}</div>
        ${this.others && rest.length ? rest.map(r => this.otherRecipe(r, poor)).join('') : menu.map(r => this.recipe(r, poor)).join('')
          + (rest.length ? `<button class="free-slot" data-do="tab" data-tab="others">+ ${t.break.freeSlot}</button>`.repeat(MENU_SIZE - menu.length) : '')}</section>
      <section class="stock"><h2>${t.break.stock}</h2><div class="rows ${needed.length > 12 ? 'long' : ''}">${needed.map(i => `
        <div class="row">${img(itemArt(i))}<span>${t.stock[i]}</span><b class="${s.stock[i] ? '' : 'zero'}">${s.stock[i]}</b>
          <button data-do="stock" data-stock="${i}" data-count="1" ${poor(STOCK_PRICE[i])}>+1<small>${money(STOCK_PRICE[i])}</small></button>
          <button data-do="stock" data-stock="${i}" data-count="5" ${poor(STOCK_PRICE[i] * 5)}>+5<small>${money(STOCK_PRICE[i] * 5)}</small></button>
        </div>`).join('')}</div></section>
      <section class="upgrades"><h2>${t.break.upgrades}</h2>${UPGRADE_IDS.map(u => {
        const price = upgradePrice(s, u)
        const dots = UPGRADES[u].map((_, i) => `<i class="${i < s.upgrades[u] ? 'on' : ''}"></i>`).join('')
        return `<div class="upgrade"><div><b>${t.upgrade[u][0]}<span class="dots">${dots}</span></b><small>${t.upgrade[u][1]}</small></div>
          ${price === null ? `<em>${t.break.maxed}</em>` : `<button data-do="upgrade" data-upgrade="${u}" ${poor(price)}>${money(price)}</button>`}</div>`
      }).join('')}
      <h2>${t.break.powerups} <small>${t.break.pickTwo}</small></h2>${POWERUP_IDS.map(p => {
        const at = s.loadout.indexOf(p), full = s.powerups[p] >= POWER.pieces
        return `<div class="powerup"><button class="pick ${at >= 0 ? 'on' : ''}" data-do="loadout" data-power="${p}" aria-pressed="${at >= 0}">
          ${img(powerupArt(p))}<span><b>${t.powerup[p][0]}</b><small>${t.powerup[p][1]}</small></span>${at >= 0 ? `<em>${at + 1}</em>` : ''}</button>
          <b class="have">${s.powerups[p]}/${POWER.pieces}</b>
          <button data-do="powerup" data-power="${p}" ${full ? 'disabled' : poor(POWERUPS[p].price)}>${money(POWERUPS[p].price)}</button></div>`
      }).join('')}</section>
      ${this.gramophone ? this.records(poor) : ''}`
    this.root.querySelector('.rows')!.scrollTop = scrolled
  }

  /** A recipe that is not offered: still to be learnt, or resting. */
  private otherRecipe(r: RecipeId, poor: (n: number) => string): string {
    const p = this.save.recipes[r], { cost, price } = RECIPES[r]
    return `<div class="other ${p.owned ? '' : 'locked'}">${img(dishArt(r))}<div>
      <b class="name">${t.recipe[r]}</b> <span class="price">${money(Math.round(price * TIER[p.tier].pay))}</span>
      <div class="needs">${portionOf(r).map(i => `<span title="${t.stock[i]}">${img(itemArt(i))}</span>`).join('')}</div></div>
      ${p.owned
        ? `<button class="${menuFull(this.save) ? 'full' : 'add'}" data-do="menu" data-recipe="${r}">${t.break.addToMenu}</button>`
        : `<button data-do="recipe" data-recipe="${r}" ${poor(cost)}>${t.break.learn}<small>${money(cost)}</small></button>`}</div>`
  }

  private records(poor: (n: number) => string): string {
    const s = this.save, silent = isMuted('music'), mixing = s.gramophone === 'mix', canMix = s.records.length > 1
    const card = (r: RecordId) => {
      const owned = s.records.includes(r), sampling = music.sampling === r, chosen = s.gramophone === r
      const spinning = !silent && (music.sampling ? sampling : s.playing === r)
      return `<div class="record ${owned ? '' : 'new'} ${chosen ? 'chosen' : ''}">${img(recordArt(r), spinning ? 'spin' : '')}
        <b>${t.record[r][0]}</b><small>${t.record[r][1]}</small><div>${owned
          ? `<button data-do="play" data-record="${r}" aria-pressed="${chosen}">${chosen ? t.gramophone.chosen : t.gramophone.choose}</button>`
          : `<button data-do="sample" data-record="${r}" ${silent ? 'disabled' : ''}>${sampling ? t.gramophone.stopSample : t.gramophone.sample}</button>
            <button class="buy" data-do="record" data-record="${r}" ${poor(RECORDS[r].price)}>${t.gramophone.buy} ${money(RECORDS[r].price)}</button>`}</div></div>`
    }
    return `<div class="overlay" data-do="gramophone"><div class="card gramophone">
      <h2>${img(gramophoneArt())}${t.gramophone.title}</h2><div class="coins">${money(s.coins)}</div>
      <div class="records">${RECORD_IDS.map(card).join('')}</div>
      <div class="switches"><button data-do="play" data-record="mix" aria-pressed="${mixing}" ${canMix ? '' : 'disabled'}>${canMix ? t.gramophone.mix : t.gramophone.mixLocked}</button>
        ${(['music', 'effects'] as const).map(c => `<button class="${isMuted(c) ? 'off' : ''}" data-do="mute" data-channel="${c}">${audioIcon(c)}${t.audio[c][isMuted(c) ? 'off' : 'on']}</button>`).join('')}
        <button class="big" data-do="gramophone">${t.gramophone.close}</button></div></div></div>`
  }

  private recipe(r: RecipeId, poor: (n: number) => string): string {
    const p = this.save.recipes[r]
    const name = `<b class="name">${t.recipe[r]}</b>`
    const stars = TIERS.map(k => {
      const open = k <= p.unlocked
      return `<button class="star ${k === p.tier ? 'chosen' : ''}" data-do="tier" data-recipe="${r}" data-tier="${k}"
        title="${t.tier[k]}: ${t.tierInfo[k]}" aria-label="${t.tier[k]}" ${open ? '' : 'disabled'}>${k}★</button>`
    }).join('')
    const left = TIER[p.unlocked].toNext - p.progress
    const cost = portionCost(r) * PACK
    return `<div class="recipe">
      ${img(dishArt(r))}
      <div>
        <div class="line">${name}<span class="price">${money(Math.round(RECIPES[r].price * TIER[p.tier].pay))}</span>
          <button data-do="menu" data-recipe="${r}">${t.break.takeOff}</button></div>
        <div class="line stars">${stars}<small>${p.unlocked < 4 ? t.break.toNext(left) : ''}</small></div>
        <div class="tier-info"><b>${t.tier[p.tier]}</b>: ${t.tierInfo[p.tier]}</div>
        <div class="line"><small>${t.break.portions(portions(this.save, r))}</small>
          <button data-do="portions" data-recipe="${r}" ${poor(cost)}>${t.break.addPortions(PACK, money(cost))}</button></div>
      </div></div>`
  }
}
