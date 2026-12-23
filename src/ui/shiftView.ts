import { PACE, portionOf, POWER, type PowerupId, type RecipeId, type StockId } from '../game/content'
import { emergencyPrice, type Save } from '../game/save'
import { Shift, type GameEvent, type Order, type Plate, type Target } from '../game/shift'
import { t } from '../i18n/cs'
import { music } from '../music/player'
import { audioIcon, awningArt, CRATE, dishArt, faceArt, itemArt, kitchenArt, playerArt, powerupArt, SEAT_X } from './art'
import { BookView } from './bookView'
import { el, img, Keyed, place } from './dom'
import { money } from './money'
import { isMuted, sound, toggleMute, unlock, type Channel } from './sound'

const CHANNELS: Channel[] = ['music', 'effects']
const slipY = (seat: number) => 78 + seat * 136
const plateX = (slot: number) => 456 + slot * 66

export class ShiftView {
  readonly root = el('shift')
  private shift: Shift
  private book: BookView
  private paused = false
  private ended = false
  private lastSecond = -1
  private shownCoins = -1
  private crates: StockId[]
  private q = <T extends HTMLElement>(s: string) => this.root.querySelector<T>(s)!

  private customers: Keyed<Order>
  private slips: Keyed<Order>
  private plates: Keyed<Plate>
  private carried: Keyed<Plate>
  private marks: Keyed<{ n: number; x: number; y: number }>
  private player: HTMLElement
  private clock: HTMLElement
  private coins: HTMLElement

  constructor(private save: Save, private onDone: () => void) {
    this.shift = new Shift(save)
    this.crates = [...new Set(this.shift.menu.flatMap(portionOf))]
    this.root.innerHTML = `
      ${img(kitchenArt(), 'backdrop')}
      <div class="customers"></div>
      <div class="sill"></div>${img(awningArt(), 'awning')}<div class="pass-label">${t.shift.pass}</div>
      <button class="hit pass" data-do="pass" aria-label="${t.shift.pass}"></button>
      <button class="hit bin" data-do="bin" aria-label="${t.shift.bin}"></button>
      <button class="cook-board" data-do="table">${t.shift.cook}</button>
      <div class="crates">${this.crates.map((s, i) => `
        <button class="crate" data-do="crate" data-stock="${s}" aria-label="${t.stock[s]}"
          style="left:${CRATE.x + (i % CRATE.columns) * CRATE.gapX}px;top:${CRATE.y + Math.floor(i / CRATE.columns) * CRATE.gapY}px;width:${CRATE.w}px;height:${CRATE.h}px">
          ${img(itemArt(s))}<b></b><small>${money(emergencyPrice(s))}</small></button>`).join('')}</div>
      <div class="plates"></div>
      <div class="player"><div class="body">${img(playerArt(save.look))}</div><div class="hands"></div></div>
      <div class="marks"></div>
      <div class="note"></div>
      <div class="book-slot"></div>
      <div class="clock"></div>
      ${CHANNELS.map(c => `<button class="round small mute" data-do="mute" data-channel="${c}">${audioIcon(c)}</button>`).join('')}
      <button class="round small pause" data-do="pause" aria-label="${t.shift.paused}">Ⅱ</button>
      <div class="powers">${save.loadout.map((p, i) => `
        <button class="power" data-do="power" data-power="${p}" aria-label="${t.powerup[p][0]}" title="${t.powerup[p].join(': ')}">
          ${img(powerupArt(p))}<b>${i + 1}</b><span></span></button>`).join('')}</div>
      <div class="slips"></div>
      <div class="coins"></div>
      <button class="big close-shop" data-do="close" hidden>${t.shift.close}</button>
      <div class="toasts"></div>
      <div class="overlay" hidden></div>`
    this.book = new BookView(this.shift)
    this.q('.book-slot').append(this.book.root)
    this.player = this.q('.player')
    this.clock = this.q('.clock')
    this.coins = this.q('.coins')

    this.customers = new Keyed(this.q('.customers'), o => o.id, o => {
      const node = el('customer', img(faceArt(o.face)))
      place(node, SEAT_X[o.seat] - 60, 58)
      return node
    }, (node, o) => node.classList.toggle('angry', o.patience < 12))
    this.slips = new Keyed(this.q('.slips'), o => o.id, o => {
      const node = el('slip', `${img(dishArt(o.recipe))}<span>${t.recipe[o.recipe]}</span><div class="bar"><i></i></div><em></em><strong>${t.shift.bonus}</strong>`, 'button')
      node.dataset.do = 'order'
      node.dataset.order = String(o.id)
      node.style.top = `${slipY(o.seat)}px`
      node.style.setProperty('--bonus-end', String(1 - o.bonusLeft / o.maxPatience))
      node.style.setProperty('--tilt', `${[-2.5, 2, -1.5, 1.5][o.seat]}deg`)
      return node
    }, (node, o) => {
      const left = o.patience / o.maxPatience
      const bar = node.querySelector<HTMLElement>('.bar i')!
      bar.style.transform = `scaleX(${left})`
      node.classList.toggle('bonus', o.bonusLeft > 0)
      bar.className = o.bonusLeft > 0 ? 'gold' : left < 0.3 ? 'low' : left < 0.6 ? 'mid' : ''
      node.classList.toggle('angry', o.patience < 12)
      const step = this.shift.queue.findIndex(q => q.kind === 'table' && q.order === o.id)
      const ready = [...this.shift.plates, ...this.shift.carrying].some(p => p.recipe === o.recipe)
      const mark = step >= 0 ? String(step + 1) : ready ? '✓' : ''
      const badge = node.querySelector('em')!
      if (badge.textContent !== mark) { badge.textContent = mark; badge.className = mark === '✓' ? 'ready' : '' }
    })
    this.plates = new Keyed(this.q('.plates'), p => p.id, p => {
      const node = el('plate', img(dishArt(p.recipe)), 'button')
      node.dataset.do = 'plate'
      node.dataset.plate = String(p.id)
      node.setAttribute('aria-label', t.recipe[p.recipe])
      node.style.left = `${plateX(p.slot) - 44}px`
      return node
    })
    this.carried = new Keyed(this.q('.hands'), p => p.id, p => el('held', img(dishArt(p.recipe))))
    this.marks = new Keyed(this.q('.marks'), m => m.n, m => el('mark', String(m.n)), (node, m) => place(node, m.x, m.y))

    this.root.addEventListener('pointerdown', this.onPointer)
    // Keyboard and assistive tech press buttons without a pointer.
    this.root.addEventListener('click', this.onClick)
    addEventListener('keydown', this.onKey)
    document.addEventListener('visibilitychange', this.onHide)
    this.showMute()
    this.render()
  }

  destroy() {
    removeEventListener('keydown', this.onKey)
    document.removeEventListener('visibilitychange', this.onHide)
    this.root.remove()
  }

  frame(dt: number) {
    if (this.paused || this.ended) return
    this.shift.tick(dt)
    music.progress(1 - this.shift.timeLeft / PACE.shiftLength)
    for (const event of this.shift.drain()) this.react(event)
    this.render()
  }

  // ---- Input

  private onPointer = (e: PointerEvent) => {
    if (e.button === 0) this.act(e.target as HTMLElement)
  }
  private onClick = (e: MouseEvent) => {
    if (e.detail === 0) this.act(e.target as HTMLElement)
  }
  private onKey = (e: KeyboardEvent) => {
    // By physical key: on a Czech keyboard the number row types letters.
    const digit = /^(?:Digit|Numpad)([1-9])$/.exec(e.code)
    if (digit && !e.repeat && !this.paused && !this.ended) {
      const power = this.save.loadout[Number(digit[1]) - 1]
      if (power) { unlock(); this.shift.use(power) }
      return
    }
    if (e.key !== 'Escape' || this.ended) return
    if (this.shift.busy && !this.paused) this.shift.leaveTable()
    else this.setPaused(!this.paused)
  }
  private onHide = () => {
    if (document.hidden && !this.ended) this.setPaused(true)
  }

  private act(from: HTMLElement) {
    const node = from.closest<HTMLElement>('[data-do]')
    if (!node) return
    unlock()
    const s = this.shift, d = node.dataset
    const go = (target: Target) => { if (s.send(target)) sound.tap() }
    switch (d.do) {
      case 'order': {
        const order = s.orders.find(o => o.id === Number(d.order))
        if (order) go({ kind: 'table', recipe: order.recipe, order: order.id })
        break
      }
      case 'table': go({ kind: 'table' }); break
      case 'plate': go({ kind: 'plate', id: Number(d.plate) }); break
      case 'crate': go({ kind: 'crate', stock: d.stock as StockId }); break
      case 'pass': go({ kind: 'pass' }); break
      case 'bin': go({ kind: 'bin' }); break
      case 'cook': s.cook(d.recipe as RecipeId); break
      case 'pick': {
        const item = s.table?.items.find(i => i.id === Number(d.item))
        if (item && !item.picked && !s.pick(item.id)) this.book.shake(item.id)
        break
      }
      case 'power': s.use(d.power as PowerupId); break
      case 'peek': s.peek(); sound.page(); break
      case 'leave': s.leaveTable(); sound.page(); break
      case 'close': s.close(); break
      case 'mute': toggleMute(d.channel as Channel); this.showMute(); break
      case 'pause': this.setPaused(true); break
      case 'resume': this.setPaused(false); break
      case 'done': this.onDone(); break
    }
  }

  private setPaused(on: boolean) {
    this.paused = on
    music.pause(on)
    const o = this.q('.overlay')
    o.hidden = !on
    if (on) o.innerHTML = `<div class="card"><h1>${t.shift.paused}</h1><button class="big" data-do="resume">${t.shift.resume}</button></div>`
  }
  private showMute() {
    this.root.querySelectorAll<HTMLElement>('.mute').forEach(node => {
      const c = node.dataset.channel as Channel
      node.classList.toggle('off', isMuted(c))
      node.title = t.audio[c][isMuted(c) ? 'off' : 'on']
      node.setAttribute('aria-label', node.title)
    })
  }

  // ---- Output

  private react(e: GameEvent) {
    switch (e.type) {
      case 'orderIn': sound.orderIn(); break
      case 'orderLost': sound.orderLost(); this.float('✗', SEAT_X[e.order.seat], 'bad'); break
      case 'served': 
        sound.served()
        if (e.bonus) sound.bonus()
        this.float(`+${money(e.earned)}${e.bonus ? `<small>${t.shift.quick}</small>` : ''}`, SEAT_X[e.order.seat])
        break
      case 'pick': sound.pick((this.shift.table?.picked.length ?? 6) - 1); break
      case 'mistake': sound.mistake(); break
      case 'swap': break
      case 'cooked': sound.cooked(); break
      case 'ruined': sound.ruined(); this.toast(t.shift.ruined, 'bad'); break
      case 'take': sound.take(); break
      case 'binned': sound.take(); break
      case 'bought': sound.buy(); break
      case 'tierUp': sound.tierUp(); this.toast(`★ ${t.shift.tierUp(t.recipe[e.recipe], t.tier[e.tier])}`, 'good'); break
      case 'powerup': sound.powerup[e.powerup](); break
      case 'closing': sound.end(); this.toast(t.shift.lastGuests); break
      case 'refused':
        sound.refused()
        this.toast(t.refused[e.why] + (e.missing ? `: ${e.missing.map(m => t.stock[m]).join(', ')}` : ''), 'bad')
        break
      case 'end': this.finish(); break
    }
  }

  private render() {
    const s = this.shift
    this.book.update()
    this.customers.sync(s.orders)
    this.slips.sync(s.orders)
    this.plates.sync(s.plates)
    this.carried.sync(s.carrying)
    this.marks.sync(s.queue.map((q, i) => ({ n: i + 1, ...this.markAt(q) })))

    const goal = s.busy ? undefined : s.queue[0]
    this.player.classList.toggle('walking', !!goal)
    place(this.player, s.player.x, s.player.y)

    const sec = Math.ceil(s.timeLeft)
    if (sec !== this.lastSecond) {
      this.lastSecond = sec
      this.clock.textContent = s.closing ? t.shift.closed : `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`
      this.clock.classList.toggle('low', sec <= 10)
      this.clock.classList.toggle('closed', s.closing)
      if (sec > 0 && sec <= 10) sound.tick()
    }
    if (this.shownCoins !== this.save.coins) {
      this.shownCoins = this.save.coins
      this.coins.innerHTML = money(this.save.coins)
    }
    this.q('.close-shop').hidden = !s.closing || s.busy

    this.player.classList.toggle('boosted', s.espresso > 0)
    this.root.classList.toggle('ringing', s.bell > 0)
    this.root.querySelectorAll<HTMLButtonElement>('.power').forEach((node, i) => {
      const p = this.save.loadout[i]
      const active = p === 'espresso' ? s.espresso / POWER.espressoSeconds : p === 'bell' ? s.bell / POWER.bellDishes : 0
      node.classList.toggle('active', active > 0)
      node.style.setProperty('--left', String(active))
      node.classList.toggle('none', this.save.powerups[p] === 0 && active === 0)
      this.setText(node.querySelector('span')!, `${this.save.powerups[p]}×`)
    })

    let anyEmpty = false
    this.root.querySelectorAll<HTMLElement>('.crate').forEach((node, i) => {
      const count = this.save.stock[this.crates[i]]
      this.setText(node.querySelector('b')!, String(count))
      node.classList.toggle('empty', count === 0)
      anyEmpty ||= count === 0
    })
    this.setText(this.q('.note'), anyEmpty ? t.shift.buyHint : '')
  }
  private setText(node: Element, text: string) {
    if (node.textContent !== text) node.textContent = text
  }

  private markAt(q: Target): { x: number; y: number } {
    switch (q.kind) {
      case 'table': return { x: 400, y: 490 }
      case 'plate': {
        const p = this.shift.plates.find(p => p.id === q.id)
        return { x: plateX(p?.slot ?? 0) + 26, y: 508 }
      }
      case 'pass': return { x: 806, y: 176 }
      case 'bin': return { x: 236, y: 284 }
      case 'crate': {
        const i = this.crates.indexOf(q.stock)
        return { x: CRATE.x + (i % 3) * CRATE.gapX + 80, y: CRATE.y + Math.floor(i / 3) * CRATE.gapY + 6 }
      }
    }
  }

  private toast(text: string, kind = '') {
    const node = el(`toast ${kind}`, text)
    this.q('.toasts').append(node)
    setTimeout(() => node.remove(), 2600)
  }
  private float(text: string, x: number, kind = '') {
    const node = el(`float ${kind}`, text)
    node.style.left = `${x}px`
    this.root.append(node)
    setTimeout(() => node.remove(), 1400)
  }

  private finish() {
    this.ended = true
    // The tune closes with its own cadence; the plain signal is for when music is off.
    if (!music.finish()) sound.end()
    const { stats } = this.shift
    const row = (label: string, value: string | number, cls = '') => `<div class="${cls}"><span>${label}</span><b>${value}</b></div>`
    const o = this.q('.overlay')
    o.hidden = false
    o.innerHTML = `<div class="card receipt"><h1>${t.summary.title}</h1>
      ${row(t.summary.served, stats.served)}${row(t.summary.lost, stats.lost)}${row(t.summary.ruined, stats.ruined)}
      ${row(t.summary.earned, money(stats.earned), 'line')}
      ${stats.bonus ? row(t.summary.bonus, money(stats.bonus), 'sub') : ''}
      ${stats.emergency ? row(t.summary.emergency, `−${money(stats.emergency)}`) : ''}
      ${row(t.summary.total, money(stats.earned - stats.emergency), 'total')}
      ${stats.tierUps.map(u => `<p>★ ${t.shift.tierUp(t.recipe[u.recipe], t.tier[u.tier])}</p>`).join('')}
      <button class="big" data-do="done">${t.summary.next}</button></div>`
  }
}

