/** The sushi bar on screen. */
import type { Look } from '../game/save'
import { t } from '../i18n'
import { music } from '../music/player'
import { audioIcon, faceArt, playerArt } from '../ui/art'
import { el, img, Keyed, place } from '../ui/dom'
import { money } from '../ui/money'
import { openSettings } from '../ui/settings'
import { isMuted, sound, toggleMute, unlock, type Channel } from '../ui/sound'
import { barArt, catArt, coverArt, emptyPlateArt, knifeArt, plateArt, ROLL, rollArt } from './art'
import { beltPoint, PACE, SEATS, START, type Kind, type Setup } from './content'
import { emergencyCost, missingFor, platePrice, rollsLeft, type SushiSave } from './save'
import { SushiShift, type Guest, type Plate, type SushiEvent } from './shift'

const CHANNELS: Channel[] = ['music', 'effects']
const isSettings = (e: Event) => !!(e.target as HTMLElement).closest('[data-do=settings]')
/** Where the bubble, the stack and the plate being eaten are, from the middle of the guest. */
const AROUND = {
  top: { bubble: [0, -146], stack: [62, 40], plate: [0, 52] },
  left: { bubble: [-7, -156], stack: [56, 44], plate: [52, 6] },
  right: { bubble: [7, -156], stack: [-56, 44], plate: [-52, 6] },
} as const

export class SushiView {
  readonly root = el('shift sushi')
  private shift: SushiShift
  private setup: Setup
  private paused = false
  private ended = false
  private lastSecond = -1
  private rollId = 0
  private cutsMade = -1
  private places: HTMLElement[]
  private plates: Keyed<{ plate: Plate; at: number }>
  private guests: Keyed<Guest>
  private q = <T extends HTMLElement>(s: string) => this.root.querySelector<T>(s)!

  constructor(save: SushiSave, look: Look, private onDone: () => void) {
    const s = this.shift = new SushiShift(save), setup = this.setup = s.setup
    const cover = setup.laps > START.laps ? img(coverArt()) : ''
    this.root.innerHTML = `${img(barArt(setup.seats), 'backdrop')}
      <div class="belt">${s.belt.map(() => '<u class="spot-mark"></u>').join('')}</div>
      <div class="chef"><div>${img(playerArt(look))}</div></div>
      ${catArt(save.upgrades.cat)}
      <button class="board" data-do="cut" aria-label="${t.sushi.cut}"><span class="roll-art"></span><span class="marks"></span></button>
      <div class="knife">${img(knifeArt(setup.tolerance > START.tolerance))}</div>
      <div class="waiting"></div>
      <button class="cut" data-do="cut">${t.sushi.cut}</button><div class="cuts-left"></div>
      <div class="plates"></div><div class="guests"></div>
      <h2 class="choose">${t.sushi.choose}</h2>
      ${setup.kinds.map((k, i) => `<button class="kind" data-do="choose" data-kind="${k}" style="top:${122 + i * 102}px">${img(plateArt(k))}<b>${t.sushi.kind[k]}</b><i>${save.stars[k].tier > 1 ? `<small>${save.stars[k].tier}★</small> ` : ''}${money(platePrice(k, save.stars[k].tier))}</i><span></span><kbd>${i + 1}</kbd><em></em></button>`).join('')}
      <div class="clock"></div>
      ${CHANNELS.map(c => `<button class="round small mute" data-do="mute" data-channel="${c}">${audioIcon(c)}</button>`).join('')}
      <button class="round small pause" data-do="pause" aria-label="${t.shift.paused}">Ⅱ</button>
      <div class="coins"></div>
      <div class="toasts"></div><div class="overlay" hidden></div>`
    this.places = [...this.root.querySelectorAll<HTMLElement>('.spot-mark')]
    // Bitmaps made ahead, so that nothing is drawn for the first time during the shift.
    for (const k of setup.kinds) { plateArt(k, true); emptyPlateArt(k); rollArt(k, []) }

    this.plates = new Keyed(this.q('.plates'), x => x.plate.id, ({ plate }) => {
      const node = el('plate', `<div>${img(plateArt(plate.kind, plate.crooked))}${cover}</div><s></s>`)
      return node
    }, (node, { plate, at }) => {
      const { x, y } = beltPoint(s.at(at))
      place(node, x, y)
      node.classList.toggle('last', plate.last)
    })
    this.guests = new Keyed(this.q('.guests'), g => g.id, g => {
      const seat = SEATS[g.seat], a = AROUND[seat.side], at = ([x, y]: readonly [number, number]) => `style="left:${x}px;top:${y}px"`
      const node = el(`sitter ${seat.side}`, `<div class="face">${img(faceArt(g.face))}</div><div class="stack" ${at(a.stack)}></div>
        <div class="eaten" ${at(a.plate)}></div><div class="bubble" ${at(a.bubble)}><div class="now"></div><div class="later"></div><div class="bar"><i></i></div></div>`)
      node.style.left = `${seat.x}px`
      node.style.top = `${seat.y}px`
      return node
    }, (node, g) => this.drawGuest(node, g))

    this.root.addEventListener('pointerdown', this.onPointer)
    this.root.addEventListener('click', this.onClick)
    // A clicked button must not keep the focus, or the space bar would draw a frame around it.
    this.root.addEventListener('mousedown', e => e.preventDefault())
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
    this.flush()
    this.render()
  }

  // ---- Input

  private onPointer = (e: PointerEvent) => { if (e.button === 0 && !isSettings(e)) this.act(e.target as HTMLElement) }
  private onClick = (e: MouseEvent) => { if (e.detail === 0 || isSettings(e)) this.act(e.target as HTMLElement) }
  private onKey = (e: KeyboardEvent) => {
    if (this.ended || e.repeat) return
    if (e.key === 'Escape') { this.pause(!this.paused); return }
    if (this.paused) return
    if (e.key === ' ') { e.preventDefault(); unlock(); this.shift.cut() }
    const kind = this.setup.kinds[Number(e.key) - 1]
    if (e.key !== ' ' && kind) { unlock(); this.choose(kind) }
  }
  private onHide = () => { if (document.hidden && !this.ended) this.pause(true) }
  private act(from: HTMLElement) {
    const node = from.closest<HTMLElement>('[data-do]')
    if (!node) return
    unlock()
    switch (node.dataset.do) {
      case 'cut': this.shift.cut(); break
      case 'choose': this.choose(node.dataset.kind as Kind); break
      case 'mute': toggleMute(node.dataset.channel as Channel); this.showMute(); break
      case 'pause': this.pause(true); break
      case 'settings': sound.page(); openSettings({ venue: 'sushi', onClose: () => this.showMute() }); break
      case 'resume': this.pause(false); break
      case 'done': this.onDone(); break
    }
  }
  private choose(kind: Kind) { this.shift.choose(kind); sound.tap() }
  private pause(on: boolean) {
    this.paused = on
    music.pause(on)
    this.root.classList.toggle('stopped', on)
    this.q('.overlay').hidden = !on
    if (on) this.q('.overlay').innerHTML = `<div class="card"><h1>${t.shift.paused}</h1><button class="big" data-do="resume">${t.shift.resume}</button><br><button class="plain" data-do="settings">${t.settings.title}</button></div>`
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

  private flush() { for (const e of this.shift.drain()) this.react(e) }
  private react(e: SushiEvent) {
    switch (e.type) {
      case 'arrived': sound.orderIn(); break
      case 'lost': sound.orderLost(); this.float('✗', SEATS[e.guest.seat], 'bad'); break
      case 'took': sound.take(); break
      case 'paid': sound.buy(); if (e.bonus) sound.bonus(); this.float(`+${money(e.sum)}`, SEATS[e.guest.seat]); break
      case 'cut': this.chop(e.precise); break
      case 'tierUp': sound.tierUp(); this.toast(`★ ${t.shift.tierUp(t.sushi.kind[e.kind], t.sushi.tier[e.tier])}`, 'good'); break
      case 'rolled': sound.page(); break
      case 'landed': sound.served(); break
      case 'spoiled': sound.mistake(); break
      case 'full': sound.refused(); this.toast(t.sushi.full, 'bad'); break
      case 'bought': sound.buy(); break
      case 'noMoney': sound.refused(); this.toast(t.sushi.noMoney, 'bad'); break
      case 'end': this.finish(); break
    }
  }
  private chop(precise: boolean) {
    if (precise) sound.pick(4); else sound.mistake()
    this.q('.knife img').animate([{ transform: 'translateY(0)' }, { transform: 'translateY(20px)' }, { transform: 'translateY(0)' }], { duration: 150 })
    this.q('.chef > div').animate([{ transform: 'none' }, { transform: 'translateY(4px)' }, { transform: 'none' }], { duration: 150 })
    const node = el(`verdict ${precise ? '' : 'bad'}`, precise ? t.sushi.precise : t.sushi.crooked)
    node.style.left = `${ROLL.x + (this.shift.roll?.knife ?? 0.75) * ROLL.w}px`
    this.root.append(node)
    setTimeout(() => node.remove(), 700)
  }
  /** Changes a node only when its content does. */
  private html(node: HTMLElement, html: string) {
    if ((node as { was?: string }).was === html) return
    ;(node as { was?: string }).was = html
    node.innerHTML = html
  }

  private render() {
    const s = this.shift
    this.places.forEach((node, i) => { const { x, y } = beltPoint(s.at(i)); place(node, x, y) })
    this.plates.sync(s.belt.flatMap((plate, at) => plate ? [{ plate, at }] : []))
    this.guests.sync(s.guests)
    this.drawRoll()
    this.html(this.q('.waiting'), s.waiting.map(p => img(plateArt(p.kind, p.crooked))).join(''))
    this.root.querySelectorAll<HTMLElement>('.kind').forEach(node => {
      const k = node.dataset.kind as Kind, on = s.roll?.kind === k, next = s.next === k
      node.classList.toggle('on', on)
      node.classList.toggle('next', next)
      const left = rollsLeft(s.stock, k), price = emergencyCost(missingFor(s.stock, k))
      node.classList.toggle('out', !left && !next)
      node.classList.toggle('few', left > 0 && left < 3)
      this.html(node.querySelector('span')!, left ? t.sushi.stockFor(left) : t.sushi.buyFor(money(price)))
      this.html(node.querySelector('em')!, next ? t.sushi.planned : on ? t.sushi.onBoard : '')
    })
    const sec = Math.ceil(s.timeLeft)
    if (sec !== this.lastSecond) {
      this.lastSecond = sec
      this.q('.clock').textContent = `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`
      this.q('.clock').classList.toggle('low', sec <= 10)
      if (sec > 0 && sec <= 10) sound.tick()
      if (sec === PACE.closingSoon) this.toast(t.shift.closingSoon)
    }
    this.html(this.q('.coins'), money(s.purse))
  }
  private drawRoll() {
    const { roll } = this.shift, knife = this.q('.knife')
    const made = roll ? roll.marks.filter(m => m.cut !== null).length : 0
    if (roll?.id !== this.rollId || made !== this.cutsMade) {
      this.rollId = roll?.id ?? 0
      this.cutsMade = made
      this.root.classList.toggle('cutting', !!roll)
      this.html(this.q('.roll-art'), roll ? img(rollArt(roll.kind, roll.marks.flatMap(m => m.cut ?? []))) : '')
      const wide = this.setup.tolerance * 2 * ROLL.w
      this.html(this.q('.marks'), roll ? roll.marks.filter(m => m.cut === null).map(m => `<i style="left:${m.at * ROLL.w}px;width:${wide}px"></i>`).join('') : '')
      this.html(this.q('.cuts-left'), roll ? t.sushi.cutsLeft(PACE.cuts - made) : this.shift.waiting.length ? '' : t.sushi.pick)
    }
    if (roll) place(knife, ROLL.x + roll.knife * ROLL.w, 0)
  }
  private drawGuest(node: HTMLElement, g: Guest) {
    const s = this.shift, now = s.craving(g), later = s.later(g)
    this.html(node.querySelector('.now')!, now ? img(plateArt(now)) : `<span>${t.sushi.yum}</span>`)
    this.html(node.querySelector('.later')!, later ? `<small>${t.sushi.later}</small>${img(plateArt(later))}` : '')
    this.html(node.querySelector('.stack')!, g.stack.map((p, i) => `<div style="top:${-i * 9}px">${img(emptyPlateArt(p.kind))}</div>`).join(''))
    this.html(node.querySelector('.eaten')!, g.plate ? img(plateArt(g.plate.kind, g.plate.crooked)) : '')
    const left = g.plate ? 1 : Math.max(0, g.patience / PACE.patience), bar = node.querySelector<HTMLElement>('.bar i')!
    bar.style.transform = `scaleX(${left})`
    bar.className = left < 0.3 ? 'low' : left < 0.6 ? 'mid' : ''
    node.classList.toggle('angry', left < 0.3)
    node.classList.toggle('eating', !!g.plate)
  }

  private toast(text: string, kind = '') {
    const node = el(`toast ${kind}`, text)
    this.q('.toasts').append(node)
    setTimeout(() => node.remove(), 2600)
  }
  private float(text: string, at: { x: number; y: number }, kind = '') {
    const node = el(`float ${kind}`, text)
    node.style.left = `${at.x}px`
    node.style.top = `${at.y - 40}px`
    this.root.append(node)
    setTimeout(() => node.remove(), 1400)
  }
  private finish() {
    this.ended = true
    if (!music.finish()) sound.end()
    const { stats, tierUps } = this.shift
    const row = (label: string, value: string | number, cls = '') => `<div class="${cls}"><span>${label}</span><b>${value}</b></div>`
    this.q('.overlay').hidden = false
    this.q('.overlay').innerHTML = `<div class="card receipt"><h1>${t.summary.title}</h1>
      ${row(t.sushi.summary.plates, stats.plates)}${row(t.sushi.summary.whole, stats.whole)}${row(t.sushi.summary.lost, stats.lost)}
      ${row(t.sushi.summary.crooked, stats.crooked)}${row(t.sushi.summary.spoiled, stats.spoiled)}
      ${row(t.summary.earned, money(stats.earned), 'line total')}${row(t.sushi.summary.bonus, money(stats.bonus), 'sub')}
      ${stats.emergency ? row(t.summary.emergency, `−${money(stats.emergency)}`) : ''}${stats.waste ? row(t.sushi.summary.waste, `−${money(stats.waste)}`) : ''}
      ${stats.emergency || stats.waste ? row(t.summary.total, money(stats.earned - stats.emergency - stats.waste), 'total') : ''}
      ${tierUps.map(u => `<p>★ ${t.shift.tierUp(t.sushi.kind[u.kind], t.sushi.tier[u.tier])}</p>`).join('')}
      <button class="big" data-do="done">${t.summary.next}</button></div>`
  }
}
