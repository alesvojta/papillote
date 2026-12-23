/** The bistro on screen. Texts are only in Czech until the game itself gets it. */
import { cs } from '../i18n/cs'
import { faceArt, playerArt, powerupArt, waiterArt } from '../ui/art'
import { el, img, Keyed, place } from '../ui/dom'
import { money } from '../ui/money'
import { sound, unlock } from '../ui/sound'
import { bistroDishArt, bistroItemArt, clothArt, OVEN, parcelArt, PASS, roomArt } from './art'
import { DISHES, PACE, type BistroItem, type BistroStockId, type Setup } from './content'
import type { Look } from '../game/save'
import { dishPortions, emergencyCost, type BistroSave } from './save'
import { DISH, itemName, MISSING } from './texts'
import { BistroShift, doneness, TABLE_X, type BistroEvent, type Parcel, type Party, type Place, type Refusal } from './shift'

const REFUSED: Record<Refusal, string> = {
  passFull: 'Na lince není místo, zavolej Reného', notDone: 'Ještě se peče', nothingReady: 'René nemá co odnést', nothingWanted: 'Teď není co balit', noMoney: cs.refused.noMoney,
}
/** Where the player stands: packing, at the oven, at the pass. Only for show; clicks work at once. */
const STAND = { board: 129, oven: 467, pass: 715 }
const STROLL = { speed: 520, stay: 0.35 }

export class BistroView {
  readonly root = el('shift bistro')
  private shift: BistroShift
  private setup: Setup
  private paused = false
  private ended = false
  /** The player's own figure: where it is, where it heads and how long it stays there before going back to packing. */
  private me = { x: STAND.board, to: STAND.board, stay: 0 }
  private lastSecond = -1
  private book: { id: number; items: Keyed<{ id: number; item: BistroItem; slot: number; picked: boolean }> | null } | null = null
  private guests: Keyed<Party>
  private tickets: Keyed<Party>
  private carried: Keyed<Parcel>
  private q = <T extends HTMLElement>(s: string) => this.root.querySelector<T>(s)!

  constructor(save: BistroSave, look: Look, private onDone: () => void) {
    this.shift = new BistroShift(save)
    const setup = this.setup = this.shift.setup
    const bg = roomArt(setup)
    this.root.innerHTML = `${img(bg, 'backdrop')}
      <div class="room"></div>
      <div class="player me-here"><div class="body">${img(playerArt(look))}</div></div>
      <div class="player waiter"><div class="body">${img(waiterArt())}</div><div class="hands"></div></div>
      <div class="worktop"><img src="${bg}" alt="" draggable="false"></div>
      <button class="pack" data-do="any"><span class="waiting"></span><b>balit</b></button>
      <div class="oven-name">trouba</div>
      ${this.shift.oven.map((_, i) => { const p = OVEN(setup.oven, i); return `<button class="oven" data-do="oven" data-slot="${i}" style="left:${p.x}px;top:${p.y}px"><u></u><span></span><i class="bar"><i></i></i><em></em></button>` }).join('')}
      ${this.shift.pass.map((_, i) => { const p = PASS(setup.pass, i); return `<button class="spot" data-do="plate" data-slot="${i}" style="left:${p.x - 42}px;top:${p.y - 46}px"></button>` }).join('')}
      <button class="big bell" data-do="bell">${img(powerupArt('bell'))}René!</button>
      <div class="tickets"></div>
      <div class="book-layer"></div>
      <div class="clock"></div>
      <button class="round small pause" data-do="pause" aria-label="Pauza">Ⅱ</button>
      <div class="coins"></div>
      <button class="big close-shop" data-do="close" hidden>Zavřít podnik</button>
      <div class="toasts"></div><div class="overlay" hidden></div>`

    const x = (p: Party) => TABLE_X[setup.tables][p.table]
    const seats = (n: number) => [[0], [-52, 52], [-74, 0, 74]][n - 1]
    for (const [i, tx] of TABLE_X[setup.tables].entries()) {
      const node = el('dining', `${img(clothArt())}<u></u><b>${i + 1}</b>`)
      node.style.left = `${tx - 120}px`
      this.q('.room').append(node)
    }
    this.guests = new Keyed(this.q('.room'), p => p.id, p => {
      const node = el('party', p.faces.map((f, k) => `<div class="guest" style="left:${seats(p.faces.length)[k] - 56}px;top:${p.faces.length === 3 && k === 1 ? -8 : 0}px">${img(faceArt(f))}</div>`).join('')
        + `<div class="food">${p.faces.map((_, k) => `<div style="left:${seats(p.faces.length)[k] - 36}px"></div>`).join('')}</div>`)
      node.style.left = `${x(p)}px`
      return node
    }, (node, p) => {
      node.classList.toggle('angry', p.eating === null && p.patience < 14)
      node.classList.toggle('eating', p.eating !== null)
      node.querySelectorAll<HTMLElement>('.food > div').forEach((f, k) => this.html(f, p.wishes[k].served ? img(bistroDishArt(p.wishes[k].dish)) : ''))
    })
    this.tickets = new Keyed(this.q('.tickets'), p => p.id, p => {
      const node = el('ticket', `<h3>Stůl ${p.table + 1}</h3><strong>+30 %</strong><div class="wishes"></div><p></p><div class="bar"><i></i></div>`)
      node.style.top = `${84 + p.table * 180}px`
      node.style.setProperty('--tilt', `${[-1.5, 1.2, -1][p.table]}deg`)
      return node
    }, (node, p) => this.drawTicket(node, p))
    this.carried = new Keyed(this.q('.waiter .hands'), p => p.id, p => el('held', img(bistroDishArt(p.dish))))

    this.root.addEventListener('pointerdown', this.onPointer)
    this.root.addEventListener('click', this.onClick)
    addEventListener('keydown', this.onKey)
    document.addEventListener('visibilitychange', this.onHide)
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
    this.stroll(dt)
    this.flush()
    this.render()
  }

  // ---- Input

  private onPointer = (e: PointerEvent) => { if (e.button === 0) this.act(e.target as HTMLElement) }
  private onClick = (e: MouseEvent) => { if (e.detail === 0) this.act(e.target as HTMLElement) }
  private onKey = (e: KeyboardEvent) => {
    if (this.ended || e.repeat) return
    if (e.key === 'Escape') this.shift.packing && !this.paused ? this.shift.stopPacking() : this.pause(!this.paused)
    else if (e.key === ' ' && !this.paused) { e.preventDefault(); unlock(); this.shift.call(); this.goTo('pass') }
  }
  private onHide = () => { if (document.hidden && !this.ended) this.pause(true) }
  private act(from: HTMLElement) {
    const node = from.closest<HTMLElement>('[data-do]')
    if (!node) return
    unlock()
    const s = this.shift, slot = Number(node.dataset.slot)
    switch (node.dataset.do) {
      case 'want': s.want(Number(node.dataset.wish)); this.goTo('board'); sound.tap(); break
      case 'any': s.wantAny(); this.goTo('board'); sound.tap(); break
      case 'pick': this.goTo('board'); if (!s.pick(Number(node.dataset.item))) this.shake(node); break
      case 'buy': s.buyMissing(); break
      case 'leave': s.stopPacking(); sound.page(); break
      case 'oven': s.takeOut(slot); this.goTo('oven'); break
      case 'plate': s.tapPlate(slot); this.goTo('pass'); break
      case 'bell': s.call(); this.goTo('pass'); break
      case 'close': s.close(); break
      case 'pause': this.pause(true); break
      case 'resume': this.pause(false); break
      case 'done': this.onDone(); break
    }
  }
  private pause(on: boolean) {
    this.paused = on
    this.q('.overlay').hidden = !on
    if (on) this.q('.overlay').innerHTML = '<div class="card"><h1>Pauza</h1><button class="big" data-do="resume">Pokračovat</button></div>'
  }
  private shake(node: HTMLElement) {
    node.querySelector('img')?.animate([0, -9, 9, 0].map(x => ({ transform: `translateX(${x}px)` })), { duration: 220 })
  }

  private goTo(place: keyof typeof STAND) { Object.assign(this.me, { to: STAND[place], stay: STROLL.stay }) }
  private stroll(dt: number) {
    const { me } = this, way = me.to - me.x, step = STROLL.speed * dt
    if (Math.abs(way) > step) { me.x += Math.sign(way) * step; return }
    me.x = me.to
    me.stay -= dt
    if (me.stay <= 0) me.to = STAND.board
  }

  // ---- Output

  private flush() { for (const e of this.shift.drain()) this.react(e) }
  private react(e: BistroEvent) {
    const x = (p: Party) => TABLE_X[this.setup.tables][p.table]
    switch (e.type) {
      case 'arrived': sound.orderIn(); break
      case 'lost': sound.orderLost(); this.float('✗', x(e.party), 'bad'); break
      case 'pick': sound.pick(this.shift.packing?.items.filter(i => i.picked).length ?? 5); break
      case 'mistake': sound.mistake(); break
      case 'packFailed': sound.ruined(); this.toast(cs.shift.ruined, 'bad'); break
      case 'inOven': sound.page(); break
      case 'done': sound.cooked(); break
      case 'dried': sound.mistake(); this.toast('Balíček v troubě vyschl, zaplatí za něj míň', 'bad'); break
      case 'out': case 'binned': sound.take(); break
      case 'bought': sound.buy(); break
      case 'called': sound.powerup.bell(); break
      case 'served': sound.served(); if (e.gold) { sound.bonus(); this.float('všichni naráz!', x(e.party)) } break
      case 'paid': sound.buy(); this.float(`+${money(e.sum)}`, x(e.party)); break
      case 'closing': sound.end(); this.toast('Dveře jsou zavřené, obsluž poslední hosty'); break
      case 'refused': sound.refused(); this.toast(REFUSED[e.why], 'bad'); break
      case 'end': this.finish(); break
    }
  }
  /** Changes a node only when its content does. */
  private html(node: HTMLElement, html: string) {
    if ((node as { was?: string }).was === html) return
    ;(node as { was?: string }).was = html
    node.innerHTML = html
  }

  private render() {
    const s = this.shift
    this.guests.sync(s.parties)
    this.tickets.sync(s.parties)
    this.carried.sync(s.rene.carrying)
    const rene = this.q('.waiter')
    rene.classList.toggle('walking', s.rene.walking && !this.paused)
    place(rene, s.rene.at.x, s.rene.at.y)
    place(this.q('.me-here'), this.me.x, 428)
    this.q('.me-here').classList.toggle('walking', this.me.x !== this.me.to && !this.paused)
    this.html(this.q('.pack .waiting'), s.board ? img(parcelArt('flat')) : '')
    s.oven.forEach((p, i) => this.drawOven(this.root.querySelectorAll<HTMLElement>('.oven')[i], p))
    s.pass.forEach((p, i) => {
      const node = this.root.querySelectorAll<HTMLElement>('.spot')[i], party = p && s.partyOf(p.wish)
      this.html(node, p ? `${img(bistroDishArt(p.dish))}<b class="${party ? '' : 'nobody'}">${party ? party.table + 1 : '✕'}</b>` : '')
      node.classList.toggle('dry', !!p && doneness(p) === 'dry')
      node.classList.toggle('whole', !!party && s.ready(party))
    })
    this.q('.bell').classList.toggle('ready', !s.calls.length && s.parties.some(p => s.ready(p) && p.wishes.some(w => !w.served)))
    this.q('.bell').classList.toggle('called', s.calls.length > 0)
    this.drawBook()
    const sec = Math.ceil(s.timeLeft)
    if (sec !== this.lastSecond) {
      this.lastSecond = sec
      this.q('.clock').textContent = s.closing ? 'zavřeno' : `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`
      this.q('.clock').classList.toggle('low', sec <= 10)
      if (sec > 0 && sec <= 10) sound.tick()
    }
    this.html(this.q('.coins'), money(s.purse))
    this.q('.close-shop').hidden = !s.closing
  }

  private drawOven(node: HTMLElement, p: Parcel | null) {
    const state = p ? doneness(p) : 'empty'
    node.className = `oven ${state}`
    const share = p ? p.baked / DISHES[p.dish].bake : 0
    this.html(node.querySelector('span')!, p ? img(parcelArt(state === 'raw' ? share < 0.55 ? 'flat' : 'rising' : state as 'done' | 'dry')) : '')
    this.html(node.querySelector('u')!, p && state !== 'raw' ? state === 'done' ? 'vyndat!' : 'vyschlo' : '')
    const party = p && this.shift.partyOf(p.wish)
    this.html(node.querySelector('em')!, p ? `${img(bistroDishArt(p.dish))}${party ? party.table + 1 : '–'}` : '')
    // While done, the bar runs down until the parcel dries out.
    const left = state === 'done' ? 1 - (p!.baked - DISHES[p!.dish].bake) / PACE.juicy : Math.min(1, share)
    node.querySelector<HTMLElement>('.bar > i')!.style.transform = `scaleX(${left})`
    node.setAttribute('aria-label', p ? DISH[p.dish] : 'prázdná trouba')
  }

  private drawTicket(node: HTMLElement, p: Party) {
    const s = this.shift, places = p.wishes.map(w => s.placeOf(w))
    const mark = (place: Place, wish: number) => {
      const parcel = s.oven.find(x => x?.wish === wish)
      return place === 'queued' ? `<b class="plan">${s.queue.indexOf(wish) + 2}</b>` : place === 'packing' ? '<b class="plan">1</b>'
        : place === 'oven' ? `<b class="hot">${parcel && doneness(parcel) !== 'raw' ? '!' : '<i></i>'}</b>` : place === 'board' ? '<b class="hot">…</b>'
        : place === 'wanted' ? '' : '<b class="ok">✓</b>'
    }
    this.html(node.querySelector('.wishes')!, p.wishes.map((w, i) => `<button data-do="want" data-wish="${w.id}" class="at-${places[i]}" aria-label="${DISH[w.dish]}">
      ${img(bistroDishArt(w.dish))}${mark(places[i], w.id)}${places[i] === 'wanted' && !dishPortions(s.stock, w.dish) ? '<small class="out">chybí</small>' : `<small>${DISHES[w.dish].bake} s</small>`}</button>`).join(''))
    const text = p.eating !== null ? 'dobrou chuť!' : places.includes('carried') ? 'René už nese' : s.ready(p) ? 'vše hotové, zavolej Reného'
      : p.wishes.some(w => s.oven.some(x => x?.wish === w.id && doneness(x) !== 'raw')) ? 'vyndej ho z trouby'
      : places.includes('wanted') ? p.course === 'dessert' ? 'dali by si dezert' : 'klikni na jídlo a zabal ho' : 'peče se'
    this.html(node.querySelector('p')!, text)
    const gold = p.gold > 0 && p.eating === null, left = p.eating !== null ? p.eating / PACE.eat : p.patience / p.maxPatience
    node.classList.toggle('gold', gold)
    node.classList.toggle('angry', p.eating === null && p.patience < 14)
    const bar = node.querySelector<HTMLElement>('.bar i')!
    bar.style.transform = `scaleX(${Math.max(0, left)})`
    bar.className = gold ? 'gold' : p.eating !== null ? '' : left < 0.3 ? 'low' : left < 0.6 ? 'mid' : ''
  }

  /** The cookbook covers only the dining room, so the oven and the bell stay within reach. */
  private drawBook() {
    const p = this.shift.packing, layer = this.q('.book-layer')
    if (p?.id !== this.book?.id) {
      layer.innerHTML = ''
      layer.classList.toggle('open', !!p)
      this.book = null
      if (p) {
        const { steps } = DISHES[p.dish], table = this.shift.partyOf(p.wish)!.table + 1
        const book = el('book', `<div class="page left"><h2>${DISH[p.dish]}</h2><p class="rule">stůl ${table}, peče se ${DISHES[p.dish].bake} s</p><div class="steps">${
          steps.map(i => `<div class="step" data-step="${i}">${img(bistroItemArt(i))}<span>${itemName(i)}</span></div>`).join('')}</div></div>
          <div class="page right">${p.missing.length ? this.missing(p.missing) : '<div class="items"></div><div class="bar time"><i></i></div>'}</div>
          <button class="round close" data-do="leave" aria-label="Zavřít">✕</button>`)
        layer.append(book)
        this.book = { id: p.id, items: p.missing.length ? null : new Keyed(book.querySelector('.items')!, i => i.id, i => {
          const node = el('item', img(bistroItemArt(i.item)), 'button')
          node.dataset.do = 'pick'
          node.dataset.item = String(i.id)
          node.setAttribute('aria-label', itemName(i.item))
          const wobble = (i.id * 47) % 24 - 12
          place(node, 6 + (i.slot % 5) * 113 + wobble / 2, 14 + Math.floor(i.slot / 5) * 112 - wobble / 2, `rotate(${wobble}deg)`)
          return node
        }, (node, i) => {
          node.classList.toggle('picked', i.picked)
          if (i.picked) book.querySelector(`[data-step="${i.item}"]`)?.classList.add('done')
        }) }
      }
    }
    if (!p || !this.book?.items) return
    this.book.items.sync(p.items)
    const left = Math.max(0, p.time / p.maxTime), bar = layer.querySelector<HTMLElement>('.time i')!
    bar.style.transform = `scaleX(${left})`
    bar.classList.toggle('low', left < 0.3)
  }

  private missing(items: BistroStockId[]): string {
    return `<div class="missing"><h3>${MISSING.title}</h3><div>${items.map(i => `<span>${img(bistroItemArt(i))}${itemName(i)}</span>`).join('')}</div>
      <button class="big" data-do="buy">${MISSING.buy} ${money(emergencyCost(items))}</button><p>${MISSING.note}</p></div>`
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
    const { stats } = this.shift
    const row = (label: string, value: string | number, cls = '') => `<div class="${cls}"><span>${label}</span><b>${value}</b></div>`
    this.q('.overlay').hidden = false
    this.q('.overlay').innerHTML = `<div class="card receipt"><h1>Zavíráme!</h1>
      ${row('Vydaná jídla', stats.guests)}${row('Stoly s bonusem', `${stats.gold} z ${stats.parties}`)}
      ${row('Vyschlá jídla', stats.dry)}${row('Odešli hladoví', stats.lost)}
      ${row('Tržba', money(stats.earned), 'line total')}${row('z toho za stoly naráz', money(stats.extra), 'sub')}
      ${stats.emergency ? row(cs.summary.emergency, `−${money(stats.emergency)}`) + row(cs.summary.total, money(stats.earned - stats.emergency), 'total') : ''}
      <button class="big" data-do="done">${cs.summary.next}</button></div>`
  }
}
