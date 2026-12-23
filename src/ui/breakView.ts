import { canOpen, PACK, readAction, type BreakSource, type SharedAction, SoloBreak } from '../game/break'
import { COOKS, WAITER, MENU_SIZE, portionOf, POWER, POWERUP_IDS, POWERUPS, RECIPE_IDS, RECIPES, RECORD_IDS, RECORDS, STOCK_IDS, STOCK_PRICE, TIER, TIERS, UPGRADE_IDS, UPGRADES, type RecipeId, type RecordId } from '../game/content'
import { cookPrice, isWorking, menuFull, menuOf, portionCost, portions, upgradePrice, waiterWorks } from '../game/save'
import { t } from '../i18n'
import { music } from '../music/player'
import type { DuoBreak, News } from '../net/duoBreak'
import { mate } from '../net/shared'
import { audioIcon, cookArt, dishArt, gramophoneArt, itemArt, playerArt, powerupArt, recordArt, waiterArt } from './art'
import { el, escapeHtml, img } from './dom'
import { money } from './money'
import { nameOf } from './names'
import { isMuted, sound, toggleMute, unlock, type Channel } from './sound'

const BUYING = ['stock', 'portions', 'recipe', 'record', 'powerup', 'upgrade', 'hire', 'hireWaiter']

type Panel = 'gramophone' | 'cooks'

/** The calm part between shifts: choose the menu, shop, improve. */
export class BreakView {
  readonly root = el('break')
  private notice = ''
  /** The card open above the break. */
  private panel: Panel | null = null
  /** Shows the recipes that are not on the menu. */
  private others = false

  private shownNews: News | null = null
  private shownRecord: RecordId
  private mateReady = false
  private shownWait = ''
  /** A finger or a button is down; redrawing now would swallow the click. */
  private pressed = false
  private stale = false

  /** `onOpen` starts a game for one; two players open together through `duo`. */
  constructor(
    private source: BreakSource, private onOpen: () => void, private onTitle: () => void,
    private duo: DuoBreak | null = null, private onInvite = () => {},
  ) {
    if (source instanceof SoloBreak && source.gift) this.notice = t.break.rescue(money(source.gift))
    this.shownRecord = source.save.playing
    this.root.addEventListener('click', e => this.act(e.target as HTMLElement))
    this.root.addEventListener('pointerdown', this.onPress)
    addEventListener('pointerup', this.onRelease)
    addEventListener('pointercancel', this.onRelease)
    addEventListener('keydown', this.onKey)
    this.readNews()
    this.shownWait = this.waitState()
    this.render()
  }

  destroy() {
    removeEventListener('pointerup', this.onRelease)
    removeEventListener('pointercancel', this.onRelease)
    removeEventListener('keydown', this.onKey)
    this.root.remove()
  }

  private get save() { return this.source.save }

  private onPress = () => { this.pressed = true }
  private onRelease = () => {
    this.pressed = false
    // The click comes right after the release.
    if (this.stale) setTimeout(() => { if (this.stale) this.refresh() })
  }

  // ---- The other player

  /** Something changed in the other browser. */
  refresh() {
    this.stale = this.pressed
    if (this.stale) return
    this.readNews()
    const ready = !!this.duo?.ready[1 - this.duo.me]
    if (ready && !this.mateReady) sound.orderIn()
    this.mateReady = ready
    if (this.shownRecord !== this.save.playing) {
      this.shownRecord = this.save.playing
      music.play(this.shownRecord, 'break')
    }
    this.render()
  }
  frame() {
    if (!this.duo || this.waitState() === this.shownWait) return
    this.shownWait = this.waitState()
    this.render()
  }
  private readNews() {
    const news = this.duo?.news ?? null
    if (!news || news === this.shownNews) return
    this.shownNews = news
    if ('gift' in news) this.notice = t.duo.rescue(money(news.gift))
    else if ('lostShift' in news) this.notice = t.duo.lostShift
    else if (news.who !== this.duo!.me) this.notice = `${this.mateName()}: ${this.told(news.action)}`
  }
  private told(a: SharedAction): string {
    const s = this.save
    switch (a.do) {
      case 'stock': return `${t.stock[a.stock]} +${a.count}`
      case 'portions': return `${t.recipe[a.recipe]} +${PACK} ${t.duo.portions}`
      case 'recipe': return `${t.duo.newRecipe} ${t.recipe[a.recipe]}`
      case 'menu': return `${s.recipes[a.recipe].onMenu ? t.duo.onMenu : t.duo.offMenu} ${t.recipe[a.recipe]}`
      case 'powerup': return `${t.powerup[a.power][0]} +1`
      case 'loadout': return `${s.loadout.includes(a.power) ? t.duo.packed : t.duo.unpacked} ${t.powerup[a.power][0]}`
      case 'upgrade': return t.upgrade[a.upgrade][0]
      case 'record': return `${t.duo.newRecord} ${t.record[a.record][0]}`
      case 'play': return `${t.gramophone.title}: ${a.record === 'mix' ? t.gramophone.mix : t.record[a.record][0]}`
      case 'tier': return `${t.recipe[a.recipe]}, ${t.tier[a.tier]}`
    }
  }
  private waitState() {
    const wire = this.duo?.wire
    return !wire || wire.together ? '' : wire.replaced ? 'replaced' : wire.online ? 'wait' : 'offline'
  }
  private waitCard(): string {
    const why = this.shownWait
    if (!why) return ''
    const name = this.mateName()
    const [title, text] = why === 'replaced' ? [t.duo.replaced, t.duo.replacedText]
      : why === 'offline' ? [t.duo.offline, t.duo.offlineText] : [t.duo.waitFor(name), t.duo.waitText]
    return `<div class="overlay wait"><div class="card"><h1>${title}</h1><p>${text}</p>
      <button class="big" data-do="title">${t.duo.leave}</button>${why === 'wait' ? `<br><button class="plain" data-do="invite">${t.duo.inviteAgain}</button>` : ''}</div></div>`
  }

  private onKey = (e: KeyboardEvent) => {
    if (e.key === 'Escape' && this.panel) this.show(null)
  }
  private show(panel: Panel | null) {
    this.panel = panel
    if (!panel) music.stopSample()
    sound.page()
    this.render()
  }

  private act(from: HTMLElement) {
    const node = from.closest<HTMLElement>('[data-do]')
    // The backdrop closes the card, a click inside the card does not.
    if (!node || (node.classList.contains('overlay') && from !== node)) return
    unlock()
    const d = node.dataset, r = d.recipe as RecipeId
    if (d.do === 'open') {
      const { duo } = this
      if (canOpen(this.save)) {
        sound.page()
        if (!duo) return this.onOpen()
        duo.setReady(!duo.ready[duo.me])
        // The last consent has already opened the kitchen.
        if (this.root.isConnected) this.render()
        return
      }
      this.notice = t.break.empty
      sound.refused()
      this.render()
      return
    }
    if (d.do === 'title') { sound.page(); this.onTitle(); return }
    if (d.do === 'invite') { sound.page(); this.onInvite(); return }
    if (d.do === 'tab') { this.others = d.tab === 'others'; sound.page(); this.render(); return }
    if (d.do === 'gramophone' || d.do === 'cooks') { this.show(this.panel ? null : d.do); return }
    if (d.do === 'sample') {
      const id = d.record as RecordId
      if (music.sampling === id) music.stopSample()
      else music.sample(id, () => { if (this.panel === 'gramophone') this.render() })
      this.render()
      return
    }
    if (d.do === 'mute') { toggleMute(d.channel as Channel); sound.tap(); this.render(); return }
    const action = readAction({ ...d, count: Number(d.count), tier: Number(d.tier), cook: Number(d.cook) })
    if (!action) return
    const ok = this.source.act(action), s = this.save
    if (!ok) sound.refused()
    else if (BUYING.includes(action.do)) sound.buy()
    else sound.tap()
    if (ok && (d.do === 'record' || d.do === 'play')) {
      this.shownRecord = s.playing
      music.play(s.playing, 'break')
    }
    this.notice = ''
    if (d.do === 'recipe' && ok) this.notice = (s.recipes[r].onMenu ? t.break.learned : t.break.learnedFull)(t.recipe[r])
    if (d.do === 'hire' && ok) this.notice = t.staff.hired(t.staff.names[s.cooks.length - 1])
    if (d.do === 'hireWaiter' && ok) this.notice = t.staff.hired(t.staff.waiter.name)
    if (d.do === 'menu' && !ok) this.notice = s.recipes[r].onMenu ? t.break.lastOne : t.break.menuFull(MENU_SIZE)
    this.render()
  }

  private render() {
    this.stale = false
    const s = this.save
    const poor = (price: number) => (s.coins < price ? 'disabled' : '')
    const menu = menuOf(s), rest = RECIPE_IDS.filter(r => !menu.includes(r))
    const needed = STOCK_IDS.filter(i => menu.some(r => portionOf(r).includes(i)))
    const tempting = rest.some(r => !s.recipes[r].owned && s.coins >= RECIPES[r].cost)
    const tab = (id: string, label: string, on: boolean, extra = '') => `<button class="tab" data-do="tab" data-tab="${id}" aria-pressed="${on}">${label}${extra}</button>`
    const scrolled = this.root.querySelector('.rows')?.scrollTop ?? 0
    this.root.innerHTML = `
      <header><button class="me" data-do="title" title="${t.break.slots}" aria-label="${t.break.slots}">${img(playerArt(s.look))}</button><h1>${t.break.title}</h1><span class="day">${t.break.shift(s.shifts + 1)}</span>
        ${this.mateFace()}<p>${this.notice}</p>${this.duo ? '' : this.cooksButton()}<button class="me" data-do="gramophone" title="${t.gramophone.title}" aria-label="${t.gramophone.title}">${img(gramophoneArt())}</button>
        <div class="coins">${money(s.coins)}</div>
        ${this.openButton()}</header>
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
      ${this.panel === 'gramophone' ? this.records(poor) : this.panel === 'cooks' ? this.kitchenStaff(poor) : ''}${this.waitCard()}`
    this.root.querySelector('.rows')!.scrollTop = scrolled
  }

  private cooksButton(): string {
    const { save } = this, price = cookPrice(save)
    const tempting = (price !== null && save.coins >= price) || (!save.waiter && save.cooks.length > 0 && save.coins >= WAITER.price)
    return `<button class="me staff" data-do="cooks" title="${t.staff.title}" aria-label="${t.staff.title}">${img(cookArt(0))}${tempting ? '<i></i>' : ''}</button>`
  }
  private waiterCard(poor: (n: number) => string): string {
    const { waiter, cooks } = this.save, w = t.staff.waiter
    const choice = (to: 'working' | 'off', label: string) => `<button data-do="waiter" data-waiter="${to}" aria-pressed="${waiter === to}">${label}</button>`
    return `<div class="cook-card ${waiter ? '' : 'new'}">${img(waiterArt())}<div><b>${w.name}</b>${waiter
      ? `<small>${waiter === 'off' ? t.staff.resting : waiterWorks(this.save) ? w.job : w.waits}</small><div class="choices">${choice('working', w.work)}${choice('off', t.staff.dayOff)}</div>`
      : `<small>${cooks.length ? `${w.job}. ${t.staff.price}` : t.staff.later(t.staff.names[0])}</small><button class="buy" data-do="hireWaiter" ${cooks.length ? poor(WAITER.price) : 'disabled'}>${t.staff.hire} ${money(WAITER.price)}</button>`}</div></div>`
  }
  private kitchenStaff(poor: (n: number) => string): string {
    const s = this.save, menu = menuOf(s)
    const card = (price: number, i: number) => {
      const name = t.staff.names[i], hired = i < s.cooks.length, recipe = isWorking(s, i) ? s.cooks[i] : null
      const choice = (r: RecipeId | null) => {
        const other = r ? s.cooks.findIndex((x, k) => x === r && k !== i) : -1, label = r ? t.recipe[r] : t.staff.dayOff
        return `<button data-do="assign" data-cook="${i}" data-recipe="${r ?? 'off'}" aria-pressed="${r === recipe}" aria-label="${label}"
          title="${other >= 0 ? t.staff.busy(t.staff.names[other]) : label}" ${other >= 0 ? 'disabled' : ''}>${r ? img(dishArt(r)) : label}</button>`
      }
      return `<div class="cook-card ${hired ? '' : 'new'}">${img(cookArt(i))}<div><b>${name}</b>${hired
        ? `<small>${recipe ? t.staff.cooking(t.recipe[recipe]) : t.staff.resting}</small><div class="choices">${[...menu, null].map(choice).join('')}</div>`
        : `<small>${i > s.cooks.length ? t.staff.later(t.staff.names[i - 1]) : t.staff.price}</small>
          <button class="buy" data-do="hire" ${i > s.cooks.length ? 'disabled' : poor(price)}>${t.staff.hire} ${money(price)}</button>`}</div></div>`
    }
    return `<div class="overlay" data-do="cooks"><div class="card cooks-panel">
      <h2>${t.staff.title}</h2><div class="coins">${money(s.coins)}</div><p>${t.staff.about}</p>
      ${COOKS.prices.map(card).join('')}${this.waiterCard(poor)}
      <ul>${t.staff.rules.map(x => `<li>${x}</li>`).join('')}</ul>
      <button class="big" data-do="cooks">${t.gramophone.close}</button></div></div>`
  }

  private openButton(): string {
    const { duo } = this, ready = !!duo?.ready[duo.me]
    return `<button class="big ${ready ? 'agreed' : ''}" data-do="open" ${duo ? `aria-pressed="${ready}"` : ''}>${ready ? t.duo.waitFor(this.mateName()) : t.break.open}</button>`
  }
  private mateName() { return escapeHtml(nameOf(this.duo!.shared.people, 1 - this.duo!.me)) }
  private mateFace(): string {
    const { duo } = this
    if (!duo) return ''
    const { look } = mate(duo.shared), ready = duo.ready[1 - duo.me]
    return `<div class="partner ${ready ? 'ready' : ''}"><div class="me">${img(playerArt(look))}</div><span>${this.mateName()}<small>${ready ? t.duo.ready : t.duo.shopping}</small></span></div>`
  }

  /** A recipe that is not offered: still to be learnt, or resting. */
  private otherRecipe(r: RecipeId, poor: (n: number) => string): string {
    const p = this.save.recipes[r], { cost, price } = RECIPES[r]
    return `<div class="other ${p.owned ? '' : 'locked'}">${img(dishArt(r))}<div>
      <b class="name">${t.recipe[r]}</b> <span class="price">${money(Math.round(price * TIER[this.source.tier(r)].pay))}</span>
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
    const s = this.save, p = s.recipes[r], tier = this.source.tier(r)
    const name = `<b class="name">${t.recipe[r]}</b>`
    const stars = TIERS.map(k => {
      const open = k <= p.unlocked
      return `<button class="star ${k === tier ? 'chosen' : ''}" data-do="tier" data-recipe="${r}" data-tier="${k}"
        title="${t.tier[k]}: ${t.tierInfo[k]}" aria-label="${t.tier[k]}" ${open ? '' : 'disabled'}>${k}★</button>`
    }).join('')
    const left = TIER[p.unlocked].toNext - p.progress
    const cost = portionCost(r) * PACK
    return `<div class="recipe">
      <div class="dish">${img(dishArt(r))}${s.cooks.indexOf(r) < 0 ? '' : `<u title="${t.staff.busy(t.staff.names[s.cooks.indexOf(r)])}">${img(cookArt(s.cooks.indexOf(r)))}</u>`}</div>
      <div>
        <div class="line">${name}<span class="price">${money(Math.round(RECIPES[r].price * TIER[tier].pay))}</span>
          <button data-do="menu" data-recipe="${r}">${t.break.takeOff}</button></div>
        <div class="line stars">${stars}<small>${p.unlocked < 4 ? t.break.toNext(left) : ''}</small></div>
        <div class="tier-info"><b>${t.tier[tier]}</b>: ${t.tierInfo[tier]}</div>
        <div class="line"><small>${t.break.portions(portions(this.save, r))}</small>
          <button data-do="portions" data-recipe="${r}" ${poor(cost)}>${t.break.addPortions(PACK, money(cost))}</button></div>
      </div></div>`
  }
}
