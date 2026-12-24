import { COOKS, PACE, portionOf, POWER, type PowerupId, type RecipeId, type StockId } from '../game/content'
import { emergencyPrice, type Save } from '../game/save'
import { isBusy, quickBonus, Shift, type GameEvent, type Order, type Plate, type Player, type ShiftSource, type Target } from '../game/shift'
import { t } from '../i18n'
import { music } from '../music/player'
import type { DuoShift, Halt, Person } from '../net/protocol'
import { audioIcon, awningArt, cookArt, crateBox, dishArt, faceArt, itemArt, kitchenArt, playerArt, powerupArt, SEAT_X } from './art'
import { BookView } from './bookView'
import { el, escapeHtml, img, Keyed, place, showBonus } from './dom'
import { money } from './money'
import { nameOf } from './names'
import { closeSettings, openSettings } from './settings'
import { isMuted, sound, toggleMute, unlock, type Channel } from './sound'

const CHANNELS: Channel[] = ['music', 'effects']
const slipY = (seat: number) => 78 + seat * 136
interface Box { x: number; y: number; w: number; h: number }
/** Where the clickable parts of a kitchen are; must match its painting. */
interface Room { tables: Box[]; tableMark(i: number): { x: number; y: number }; plate(slot: number): { x: number; y: number }; bin: Box; binMark: { x: number; y: number } }
const SOLO_ROOM: Room = {
  tables: [{ x: 246, y: 486, w: 162, h: 124 }],
  tableMark: () => ({ x: 400, y: 490 }),
  plate: slot => ({ x: 456 + slot * 66, y: 545 }),
  bin: { x: 45, y: 146, w: 88, h: 92 }, binMark: { x: 121, y: 166 },
}
const DUO_ROOM: Room = {
  tables: [{ x: 40, y: 246, w: 150, h: 136 }, { x: 40, y: 472, w: 150, h: 136 }],
  tableMark: i => ({ x: 182, y: DUO_ROOM.tables[i].y + 8 }),
  plate: slot => ({ x: 320 + slot * 88, y: 605 }),
  bin: { x: 558, y: 558, w: 88, h: 96 }, binMark: { x: 634, y: 574 },
}
/** Hired cooks stand at the worktop, out of the player's way. */
const COOK_SPOTS = [{ x: 190, y: 424 }, { x: 190, y: 552 }]
const isSettings = (e: Event) => !!(e.target as HTMLElement).closest('[data-do=settings]')
const at = (b: Box) => `left:${b.x}px;top:${b.y}px;width:${b.w}px;height:${b.h}px`

export class ShiftView {
  readonly root = el('shift')
  private shift: ShiftSource
  /** The same shift when the other player is in it. */
  private duo: DuoShift | null
  private me: 0 | 1
  private room: Room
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
  private marks: Keyed<{ n: number; x: number; y: number }>
  private figures: { node: HTMLElement; carried: Keyed<Plate> }[]
  private clock: HTMLElement
  private coins: HTMLElement

  /** Without a shared shift this is the game for one. */
  constructor(private save: Save, private onDone: () => void, duo: DuoShift | null = null, private onLeave = () => {}) {
    this.shift = duo ?? new Shift(save)
    this.duo = duo
    this.me = duo?.me ?? 0
    this.room = duo ? DUO_ROOM : SOLO_ROOM
    this.root.classList.toggle('duo', !!duo)
    const people: Person[] = duo?.people ?? [save]
    this.crates = [...new Set(this.shift.menu.flatMap(portionOf))]
    this.root.innerHTML = `
      ${img(kitchenArt(!!duo), 'backdrop')}
      <div class="customers"></div>
      <div class="sill"></div>${img(awningArt(), 'awning')}<div class="pass-label">${t.shift.pass}</div>
      <button class="hit pass" data-do="pass" aria-label="${t.shift.pass}"></button>
      <button class="hit" style="${at(this.room.bin)}" data-do="bin" aria-label="${t.shift.bin}"></button>
      ${this.room.tables.map((b, i) => `<button class="cook-board" style="${at(b)}" data-do="table" data-spot="${i}">${t.shift.cook}</button>`).join('')}
      <div class="crates">${this.crates.map((s, i) => [s, crateBox(i, this.crates.length)] as const).map(([s, c]) => `
        <button class="crate" data-do="crate" data-stock="${s}" aria-label="${t.stock[s]}"
          style="left:${c.x}px;top:${c.y}px;width:${c.w}px;height:${c.h}px">
          ${img(itemArt(s))}<b></b><small>${money(emergencyPrice(s))}</small></button>`).join('')}</div>
      ${[0, 1, 2].map(i => { const p = this.room.plate(i); return `<button class="put-down" style="left:${p.x - 33}px;top:${p.y - 45}px" data-do="counter" data-slot="${i}" aria-label="${t.shift.putDown}" title="${t.shift.putDown}" hidden></button>` }).join('')}
      <div class="plates"></div>
      ${this.shift.cooks.map(c => `<div class="hired" style="left:${COOK_SPOTS[c.who].x}px;top:${COOK_SPOTS[c.who].y}px">
        <div class="body">${img(cookArt(c.who))}</div><div class="job">${img(dishArt(c.recipe))}<div class="bar"><i></i></div></div></div>`).join('')}
      <div class="figures">${people.map((p, i) => `<div class="player who${i}"><div class="body">${img(playerArt(p.look))}</div><div class="hands"></div>${
        duo ? `<div class="name">${escapeHtml(nameOf(people, i))}</div>` : ''}</div>`).join('')}</div>
      ${duo ? `<div class="mate who${1 - this.me}"><div class="face">${img(playerArt(people[1 - this.me].look))}</div><div class="dish"></div><span>${
        escapeHtml(nameOf(people, 1 - this.me))}<small></small></span></div>` : ''}
      <div class="marks who${this.me}"></div>
      <div class="note"></div>
      <div class="book-slot"></div>
      <div class="clock"></div>
      ${CHANNELS.map(c => `<button class="round small mute" data-do="mute" data-channel="${c}">${audioIcon(c)}</button>`).join('')}
      <button class="round small pause" data-do="pause" aria-label="${t.shift.paused}">Ⅱ</button>
      <div class="powers">${save.loadout.map((p, i) => `
        <button class="power" data-do="power" data-power="${p}" aria-label="${t.powerup[p][0]}" title="${t.powerup[p].join(': ')}">
          ${img(powerupArt(p))}<b>${i + 1}</b><span></span></button>`).join('')}</div>
      <div class="slips who${this.me}"></div>
      <div class="coins"></div>
      <div class="toasts"></div>
      <div class="overlay" hidden></div>`
    this.book = new BookView(this.shift, this.me)
    this.q('.book-slot').append(this.book.root)
    this.figures = [...this.root.querySelectorAll<HTMLElement>('.player')].map(node => ({
      node, carried: new Keyed(node.querySelector<HTMLElement>('.hands')!, (p: Plate) => p.id, p => el('held', img(dishArt(p.recipe)))),
    }))
    // Whoever plays here is drawn on top.
    this.q('.figures').append(this.figures[this.me].node)
    this.clock = this.q('.clock')
    this.coins = this.q('.coins')

    this.customers = new Keyed(this.q('.customers'), o => o.id, o => {
      const node = el('customer', img(faceArt(o.face)))
      place(node, SEAT_X[o.seat] - 60, 58)
      return node
    }, (node, o) => node.classList.toggle('angry', o.patience < 12))
    this.slips = new Keyed(this.q('.slips'), o => o.id, o => {
      const node = el('slip', `${img(dishArt(o.recipe))}<span>${t.recipe[o.recipe]}</span><div class="bar"><i></i></div><em></em><strong></strong>`, 'button')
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
      showBonus(node, quickBonus(o), PACE.bonusShare, t.shift.bonus)
      bar.className = o.bonusLeft > 0 ? 'gold' : left < 0.3 ? 'low' : left < 0.6 ? 'mid' : ''
      node.classList.toggle('angry', o.patience < 12)
      const step = this.mine.queue.findIndex(q => q.kind === 'table' && q.order === o.id)
      const ready = [...this.shift.plates, ...this.shift.players.flatMap(p => p.carrying)].some(p => p.recipe === o.recipe)
      const mark = step >= 0 ? String(step + 1) : ready ? '✓' : ''
      const badge = node.querySelector('em')!
      if (badge.textContent !== mark) { badge.textContent = mark; badge.className = mark === '✓' ? 'ready' : '' }
      this.showCook(node, o)
    })
    this.plates = new Keyed(this.q('.plates'), p => p.id, p => {
      const node = el('plate', img(dishArt(p.recipe)), 'button')
      node.dataset.do = 'plate'
      node.dataset.plate = String(p.id)
      node.setAttribute('aria-label', t.recipe[p.recipe])
      const spot = this.room.plate(p.slot)
      node.style.left = `${spot.x - 44}px`
      node.style.top = `${spot.y - 45}px`
      return node
    })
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

  private get mine(): Player { return this.shift.players[this.me] }
  private get halted() { return this.paused || !!this.duo?.halt }

  frame(dt: number) {
    if (this.paused || this.ended) return
    this.shift.tick(dt)
    if (this.duo) this.showHalt(this.duo.halt)
    music.progress(1 - this.shift.timeLeft / PACE.shiftLength)
    for (const event of this.shift.drain()) this.react(event)
    this.render()
  }

  // ---- Input

  private onPointer = (e: PointerEvent) => {
    // The settings open with the click; opened sooner, they would get the rest of a tap themselves.
    if (e.button === 0 && !isSettings(e)) this.act(e.target as HTMLElement)
  }
  private onClick = (e: MouseEvent) => {
    if (e.detail === 0 || isSettings(e)) this.act(e.target as HTMLElement)
  }
  private onKey = (e: KeyboardEvent) => {
    // By physical key: on a Czech keyboard the number row types letters.
    const digit = /^(?:Digit|Numpad)([1-9])$/.exec(e.code)
    if (digit && !e.repeat && !this.halted && !this.ended) {
      const power = this.save.loadout[Number(digit[1]) - 1]
      if (power) { unlock(); this.shift.use(power) }
      return
    }
    if (e.key !== 'Escape' || this.ended) return
    if (isBusy(this.mine) && !this.halted) this.shift.leaveTable()
    else this.setPaused(!this.halted)
  }
  private onHide = () => {
    if (document.hidden && !this.ended && !this.duo) this.setPaused(true)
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
      case 'table': go(this.duo ? { kind: 'table', spot: Number(d.spot) } : { kind: 'table' }); break
      case 'plate': go({ kind: 'plate', id: Number(d.plate) }); break
      case 'crate': go({ kind: 'crate', stock: d.stock as StockId }); break
      case 'pass': go({ kind: 'pass' }); break
      case 'bin': go({ kind: 'bin' }); break
      case 'counter': go({ kind: 'counter', slot: Number(d.slot) }); break
      case 'cook': s.cook(d.recipe as RecipeId); break
      case 'pick': {
        const item = this.mine.table?.items.find(i => i.id === Number(d.item))
        if (item && !item.picked && !s.pick(item.id)) this.book.shake(item.id)
        break
      }
      case 'power': s.use(d.power as PowerupId); break
      case 'peek': s.peek(); sound.page(); break
      case 'leave': s.leaveTable(); sound.page(); break
      case 'mute': toggleMute(d.channel as Channel); this.showMute(); break
      case 'pause': this.setPaused(true); break
      // Without the language, since a running shift is not drawn again.
      case 'settings': sound.page(); openSettings({ onClose: () => this.showMute() }); break
      case 'resume': this.setPaused(false); break
      case 'done': this.onDone(); break
      case 'exit': this.onLeave(); break
    }
  }

  private setPaused(on: boolean) {
    if (this.duo) return on ? this.duo.pause() : this.duo.resume()
    this.paused = on
    music.pause(on)
    const o = this.q('.overlay')
    o.hidden = !on
    if (on) o.innerHTML = `<div class="card"><h1>${t.shift.paused}</h1><button class="big" data-do="resume">${t.shift.resume}</button><br><button class="plain" data-do="settings">${t.settings.title}</button></div>`
  }
  /** The overlay of a shared shift; it changes only when its text does. */
  private shownHalt = ''
  private showHalt(halt: Halt) {
    const name = (who: number) => escapeHtml(nameOf(this.duo!.people, who))
    const [title, text, resume, leave] = !halt ? ['', '', false, false]
      : halt.why === 'count' ? [String(Math.ceil(halt.left)), '', false, false]
      : halt.why === 'paused' ? [t.shift.paused, t.duo.pausedBy(name(halt.who)), true, true]
      : halt.why === 'hidden' ? [t.shift.paused, t.duo.hidden(name(halt.who)), false, true]
      : halt.why === 'replaced' ? [t.duo.replaced, t.duo.replacedText, false, true]
      : [halt.why === 'offline' ? t.duo.offline : t.duo.waitFor(name(1 - this.me)), t.duo.lost, false, true]
    const html = title && `<div class="card"><h1>${title}</h1>${text ? `<p>${text}</p>` : ''}${
      resume ? `<button class="big" data-do="resume">${t.shift.resume}</button>` : ''}${resume ? `<br><button class="plain" data-do="settings">${t.settings.title}</button>` : ''}${leave ? `<br><button class="plain" data-do="exit">${t.duo.leave}</button>` : ''}</div>`
    if (html === this.shownHalt) return
    this.shownHalt = html
    // The other player may have resumed the game meanwhile.
    if (!resume) closeSettings()
    music.pause(!!halt)
    this.q('.overlay').innerHTML = html
    this.q('.overlay').hidden = !html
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
    // The other player's clicks and mistakes are theirs to hear.
    if ('who' in e && e.who !== this.me) return
    switch (e.type) {
      case 'orderIn': sound.orderIn(); break
      case 'orderLost': sound.orderLost(); this.float('✗', SEAT_X[e.order.seat], 'bad'); break
      case 'served': 
        sound.served()
        if (e.bonus) sound.bonus()
        this.float(`+${money(e.earned)}${e.bonus ? `<small>${t.shift.quick}</small>` : ''}`, SEAT_X[e.order.seat])
        break
      case 'pick': sound.pick((this.mine.table?.picked.length ?? 6) - 1); break
      case 'mistake': sound.mistake(); break
      case 'swap': break
      case 'cooked': sound.cooked(); break
      case 'ruined': sound.ruined(); this.toast(t.shift.ruined, 'bad'); break
      case 'take': case 'putDown': sound.take(); break
      case 'binned': sound.take(); break
      case 'bought': sound.buy(); break
      case 'tierUp': sound.tierUp(); this.toast(`★ ${t.shift.tierUp(t.recipe[e.recipe], t.tier[e.tier])}`, 'good'); break
      case 'powerup': sound.powerup[e.powerup](); break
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
    // Free places on the counter are of use only with a dish in hand, or on the way to one.
    const holds = this.mine.carrying.length > 0 || this.mine.queue.some(q => q.kind === 'plate')
    this.root.querySelectorAll<HTMLElement>('.put-down').forEach((node, i) => { node.hidden = !holds || s.plates.some(p => p.slot === i) })
    this.marks.sync(this.mine.queue.map((q, i) => ({ n: i + 1, ...this.markAt(q) })))
    s.players.forEach((p, i) => {
      const { node, carried } = this.figures[i]
      carried.sync(p.carrying)
      node.classList.toggle('walking', !isBusy(p) && p.queue.length > 0 && !this.halted)
      node.classList.toggle('boosted', s.espresso > 0)
      place(node, p.at.x, p.at.y)
    })
    this.root.querySelectorAll<HTMLElement>('.hired').forEach((node, i) => {
      const { dish } = s.cooks[i]
      node.classList.toggle('working', !!dish && !this.halted)
      node.classList.toggle('idle', !dish)
      if (dish) node.querySelector<HTMLElement>('.bar i')!.style.transform = `scaleX(${1 - dish.left / COOKS.seconds})`
    })
    if (this.duo) this.showMate(s.players[1 - this.me])

    const sec = Math.ceil(s.timeLeft)
    if (sec !== this.lastSecond) {
      this.lastSecond = sec
      this.clock.textContent = `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`
      this.clock.classList.toggle('low', sec <= 10)
      if (sec > 0 && sec <= 10) sound.tick()
      if (sec === PACE.closingSoon) this.toast(t.shift.closingSoon)
    }
    if (this.shownCoins !== this.save.coins) {
      this.shownCoins = this.save.coins
      this.coins.innerHTML = money(this.save.coins)
    }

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
  /** What the other player is up to: on their card, on the tables and as a mark where they head. */
  private showMate(p: Player) {
    const goal = p.queue[0]
    const doing = p.table ? 'cooking' : p.choosing ? 'choosing' : goal?.kind ?? 'idle'
    this.setText(this.q('.mate small'), t.duo.doing[doing === 'pass' && !p.carrying.length ? 'idle' : doing])
    this.setDish(this.q('.mate .dish'), p.table?.recipe ?? p.carrying[0]?.recipe ?? (goal?.kind === 'table' ? goal.recipe : undefined))
    this.root.querySelectorAll<HTMLElement>('.cook-board').forEach((node, i) => {
      const who = this.shift.players.findIndex(p => isBusy(p) && p.spot === i)
      const user = this.shift.players[who], dish = user?.table
      const state = !user ? '' : dish ? `${who}${dish.id}` : `${who}`
      if ((node.dataset.state ?? '') !== state) {
        node.dataset.state = state
        node.classList.toggle('taken', !!user)
        const name = escapeHtml(nameOf(this.duo!.people, who))
        node.innerHTML = !user ? t.shift.cook : dish
          ? `${img(dishArt(dish.recipe))}<span>${who === this.me ? t.duo.youCook : t.duo.cooks(name)}</span><div class="bar"><i></i></div>` : `<span>${name}</span>`
      }
      if (dish) node.querySelector<HTMLElement>('.bar i')!.style.transform = `scaleX(${Math.max(0, dish.time / dish.maxTime)})`
    })
  }
  private setDish(node: HTMLElement, recipe?: RecipeId) {
    if ((node.dataset.dish ?? '') === (recipe ?? '')) return
    node.dataset.dish = recipe ?? ''
    node.innerHTML = recipe ? img(dishArt(recipe)) : ''
  }
  /** Marks an order that a hired cook is making, or that the other player is making or going to. */
  private showCook(node: HTMLElement, o: Order) {
    const hired = this.shift.cooks.find(c => c.dish?.order === o.id), mate = 1 - this.me, p = this.shift.players[mate]
    const on = !!hired || p?.table?.order === o.id || !!p?.queue.some(q => q.kind === 'table' && q.order === o.id)
    if (node.classList.contains('cooking') === on) return
    node.classList.toggle('cooking', on)
    if (!on) return node.querySelector('.cook')?.remove()
    const [face, name] = hired ? [cookArt(hired.who), t.cooks.names[hired.who]] : [playerArt(this.duo!.people[mate].look), escapeHtml(nameOf(this.duo!.people, mate))]
    node.append(el(`cook ${hired ? '' : `who${mate}`}`, `<u>${img(face)}</u>${t.duo.cooks(name)}`))
  }
  private setText(node: Element, text: string) {
    if (node.textContent !== text) node.textContent = text
  }

  private markAt(q: Target): { x: number; y: number } {
    switch (q.kind) {
      case 'table': return this.room.tableMark(q.spot ?? this.nextTable())
      case 'plate': {
        const p = this.shift.plates.find(p => p.id === q.id)
        const spot = this.room.plate(p?.slot ?? 0)
        return { x: spot.x + 26, y: spot.y - 37 }
      }
      case 'counter': {
        const spot = this.room.plate(q.slot)
        return { x: spot.x + 26, y: spot.y - 37 }
      }
      case 'pass': return { x: 806, y: 176 }
      case 'bin': return this.room.binMark
      case 'crate': {
        const c = crateBox(this.crates.indexOf(q.stock), this.crates.length)
        return { x: c.x + c.w - 6, y: c.y + 6 }
      }
    }
  }

  /** The table a dish without a chosen place will most likely be cooked at. */
  private nextTable(): number {
    if (!this.duo) return 0
    const mate = this.shift.players[1 - this.me]
    if (isBusy(mate)) return 1 - mate.spot
    return this.mine.at.y > (this.room.tables[0].y + this.room.tables[1].y) / 2 ? 1 : 0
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
      ${this.shift.cooks.length ? row(t.cooks.share, this.shift.cooks.reduce((n, c) => n + c.cooked, 0)) : ''}
      ${row(t.summary.earned, money(stats.earned), 'line')}
      ${stats.bonus ? row(t.summary.bonus, money(stats.bonus), 'sub') : ''}
      ${stats.emergency ? row(t.summary.emergency, `−${money(stats.emergency)}`) : ''}
      ${stats.waste ? row(t.summary.waste, `−${money(stats.waste)}`) : ''}
      ${row(t.summary.total, money(stats.earned - stats.emergency - stats.waste), 'total')}
      ${this.duo ? this.shift.players.map((p, i) => row(escapeHtml(nameOf(this.duo!.people, i)), t.duo.share(p.cooked, p.served), 'sub')).join('') : ''}
      ${stats.tierUps.map(u => `<p>★ ${t.shift.tierUp(t.recipe[u.recipe], t.tier[u.tier])}</p>`).join('')}
      <button class="big" data-do="done">${t.summary.next}</button></div>`
  }
}

