/** A shift in Papillote on screen. What things look like is in `roomArt.ts`, everything else the view needs to know comes from `shift.ts`. */
import type { Look } from '../game/save'
import { t } from '../i18n'
import { music } from '../music/player'
import { audioIcon, cookArt, guestArt, playerArt, waiterArt } from '../ui/art'
import { el, img, Keyed } from '../ui/dom'
import { money } from '../ui/money'
import { openSettings } from '../ui/settings'
import { isMuted, sound, toggleMute, unlock, type Channel } from '../ui/sound'
import { PACE } from './content'
import { criticArt } from './criticArt'
import { dishArt } from './dishArt'
import type { SpecialId } from './dishes'
import { ShiftGuide } from './guideView'
import { receiptHtml, type ReceiptOptions } from './receipt'
import { chairsOf, isTable, isUsed } from './room'
import { finishedArt, PANEL, pieceArt, planOf, roomArt, signArt, standsAlone, type Plan, type SignId } from './roomArt'
import { middleOf, PapilloteShift, type Guest, type Job, type PapilloteEvent, type Party, type Who, type Wish, type Worker } from './shift'
import { tasteArt } from './tasteArt'
import { FOOTPRINT, type MenuDish, type Placed, type Setup, type ShiftResult, type StaffId } from './types'

const CHANNELS: Channel[] = ['music', 'effects']
const isSettings = (e: Event) => !!(e.target as HTMLElement).closest('[data-do=settings]')
const pics = new Map<string, { html: string; at: number }>()
/** An image asked for on every frame. Making its drawing again takes long, so it is kept; until there is a bitmap, it looks again now and then. */
function pic(key: string, src: () => string): string {
  const had = pics.get(key), now = performance.now()
  if (had && (had.at === Infinity || now - had.at < 300)) return had.html
  const html = img(src())
  pics.set(key, { html, at: html.includes('"blob:') ? Infinity : now })
  return html
}
const dishPic = ({ parts, special }: MenuDish) => pic(`${Object.values(parts).join()} ${special}`, () => dishArt(parts, (special ?? null) as SpecialId | null))
const signPic = (id: SignId) => pic(id, () => signArt(id))
const finishedPic = () => pic('finished', finishedArt)
const criticPic = (onFoot: boolean) => pic(`critic ${onFoot}`, () => criticArt(onFoot))
const guestPic = (i: number, onFoot: boolean) => pic(`guest${i} ${onFoot}`, () => guestArt(i, onFoot))
type Spot = { x: number; y: number }
/** Something to do at a table. */
type Chore = { kind: 'order' | 'clear' | 'calm'; table: number }
/** Dishes next to each other in a bubble; more of them take a second line. */
const LINE = 4

export class PapilloteView {
  readonly root = el('shift papillote')
  private shift: PapilloteShift
  private paused = false
  /** Only in the first shift. */
  private guide?: ShiftGuide
  private ended = false
  private critic?: Guest
  private lastSecond = -1
  private plan: Plan
  private look: Look
  private people: Keyed<{ guest: Guest; cross: boolean; leaving: boolean; /** Ordered something they like; undefined on the way out. */ pleased?: boolean }>
  private workers: Keyed<Worker>
  private plates: Keyed<Spot & { id: string; html: string }>
  private bubbles: Keyed<Party>
  private chores: Keyed<number>
  private queue: Keyed<Party>
  /** Stations and passes: the thing itself, where it is tapped and what it says. */
  private stations: { item: Placed; thing: HTMLElement; hit: HTMLElement; over: HTMLElement }[]
  private staff: { worker: Worker; does: HTMLElement }[]
  private q = <T extends HTMLElement>(s: string) => this.root.querySelector<T>(s)!

  /** With `onGuideOff` the shift also teaches how to play; it runs when the player wants no more tips. */
  constructor(setup: Setup, look: Look, private onDone: (result: ShiftResult) => void, private more: ReceiptOptions = {}, onGuideOff?: () => void) {
    this.shift = new PapilloteShift(setup)
    const { room } = setup, { size } = this.plan = planOf(room)
    this.look = look
    this.root.style.setProperty('--sq', `${size}px`)
    this.root.style.setProperty('--panel', `${PANEL}px`)
    const things = room.items.filter(i => standsAlone(i.kind)), text = t.papillote.shift
    this.root.innerHTML = `${img(roomArt(room, this.plan, room.items.filter(i => !standsAlone(i.kind))), 'backdrop')}
      <div class="hits">${room.items.filter(i => isUsed(i.kind)).map(i => this.hits(i)).join('')}</div>
      <div class="plates"></div><div class="people">${things.map(i => this.thing(i)).join('')}</div><div class="signs"></div>
      <div class="panel"><div class="timing"><div class="clock"></div><b class="rush" hidden>${text.rush}</b></div>
        <div class="keys">${CHANNELS.map(c => `<button class="round mute" data-do="mute" data-channel="${c}">${audioIcon(c)}</button>`).join('')}
        <button class="round pause" data-do="pause" aria-label="${t.shift.paused}">Ⅱ</button></div>
        <div class="sheet"><h2>${text.yourPlan}</h2><div class="plan"></div></div>
        <div class="sheet staff"><h2>${text.staff}</h2>${this.shift.staff.map(w => `<div class="helper"><span class="face">${this.face(w.who)}</span><div>${text.name[w.who as StaffId]}<small></small></div></div>`).join('')}</div>
        ${this.more.stars ?? ''}<div class="coins"></div></div>
      <div class="toasts"></div><div class="overlay" hidden></div>`
    const people = this.q('.people'), signs = this.q('.signs')
    this.stations = room.items.filter(i => isUsed(i.kind) && !isTable(i.kind)).map(item => {
      const over = el(`over ${item.kind}`, item.kind === 'pass' ? '' : '<div class="paper next" data-do="tap"></div><div class="bar"><i class="gold"></i></div>')
      over.querySelector<HTMLElement>('.next')?.setAttribute('data-thing', String(item.id))
      this.put(over, { x: item.x, y: item.y - 0.5 })
      signs.append(over)
      return {
        item, over, thing: this.root.querySelector<HTMLElement>(`.thing[data-id="${item.id}"]`)!, hit: this.root.querySelector<HTMLElement>(`.hit[data-thing="${item.id}"]`)!,
      }
    })
    this.staff = [...this.root.querySelectorAll<HTMLElement>('.staff small')].map((does, i) => ({ does, worker: this.shift.staff[i] }))
    // Bitmaps made ahead, so that nothing is drawn for the first time during the shift.
    for (const dish of setup.menu) dishPic(dish)
    for (const i of things) if (i.kind !== 'pass' && isUsed(i.kind)) this.piece(i, true)
    for (const sign of ['order', 'cook', 'carry', 'clear', 'calm'] as const) signPic(sign)
    finishedPic()
    for (let i = 0; i < 12; i++) { guestPic(i, true); guestPic(i, false) }

    if (setup.critic) { criticPic(true); criticPic(false) }

    this.people = new Keyed(people, p => p.guest.id, ({ guest }) => el(`person guest ${guest === this.critic ? 'critic' : ''}`, `${guest === this.critic ? '<u></u>' : ''}<div class="body"></div>${guest.kind ? `<i class="kind">${img(tasteArt(guest.kind))}</i>` : ''}`), (node, { guest, cross, leaving, pleased }) => {
      const { chair, at } = guest, seated = !!chair && !guest.path.length && !leaving
      // Chairs stand a little farther from the table than the middle of their square.
      this.put(node, seated ? { x: at.x + (this.chairSide(guest) * 0.02), y: at.y } : at)
      this.html(node.querySelector('.body')!, guest === this.critic ? criticPic(!seated) : guestPic(guest.face + 6 * (guest.id % 2), !seated))
      node.classList.toggle('walking', !!guest.path.length)
      node.classList.toggle('cross', cross)
      node.classList.toggle('seated', seated)
      node.classList.toggle('west', seated && this.chairSide(guest) < 0)
      if (pleased !== undefined) node.classList.toggle('pleased', pleased)
      if (leaving) node.classList.toggle('gone', at.x > room.cols + 0.3)
    })
    this.workers = new Keyed(people, w => w.who, w => el(`person ${w.who}`, `${w.who === 'player' ? '<u></u>' : ''}<div class="body">${this.face(w.who)}</div><div class="tray"></div><div class="bar"><i class="gold"></i></div>`), (node, w) => this.drawWorker(node, w))
    this.plates = new Keyed(this.q('.plates'), p => p.id, () => el('spot'), (node, p) => { this.put(node, p); this.html(node, p.html) })
    this.bubbles = new Keyed(signs, p => p.id, p => {
      const node = el(`bubble ${p.critic ? 'for-critic' : ''}`, '<div class="paper"><div class="wishes"></div><div class="bar"><i></i></div><div class="heart" hidden></div></div>'), table = this.shift.thing(p.table!)
      Object.assign((node.firstElementChild as HTMLElement).dataset, { do: 'tap', thing: table.id })
      this.put(node, { x: middleOf(table).x, y: table.y - 0.5 })
      return node
    }, (node, p) => this.drawBubble(node, p))
    this.chores = new Keyed(signs, table => table, table => {
      const node = el('clear', '', 'button'), thing = this.shift.thing(table)
      Object.assign(node.dataset, { do: 'tap', thing: table })
      node.setAttribute('aria-label', text.clear)
      this.put(node, { x: middleOf(thing).x, y: thing.y - 0.5 })
      return node
    }, (node, table) => this.html(node, this.sign({ kind: 'clear', table })))
    this.queue = new Keyed(signs, p => p.id, () => el('outside', '<div class="bar"><i></i></div>'), (node, p) => {
      this.put(node, { x: p.guests.slice(0, 2).reduce((sum, g) => sum + g.at.x, 0) / Math.min(2, p.guests.length), y: p.guests[0].at.y - 0.72 })
      this.bar(node, p.patience / p.maxPatience, true)
    })

    this.root.addEventListener('pointerdown', this.onPointer)
    this.root.addEventListener('click', this.onClick)
    this.root.addEventListener('mousedown', e => e.preventDefault())
    addEventListener('keydown', this.onKey)
    document.addEventListener('visibilitychange', this.onHide)
    if (onGuideOff) this.guide = new ShiftGuide(this.root, this.shift, onGuideOff)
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
    if (!this.guide?.stopped) this.shift.tick(dt)
    music.progress(1 - this.shift.timeLeft / PACE.shiftLength)
    for (const e of this.shift.drain()) this.react(e)
    this.render()
    this.guide?.update()
  }

  // ---- Places

  /** The middle of a square on the stage. */
  private at({ x, y }: Spot): Spot { return { x: this.plan.x + (x + 0.5) * this.plan.size, y: this.plan.y + (y + 0.5) * this.plan.size } }
  private put(node: HTMLElement, square: Spot) {
    const { x, y } = this.at(square), to = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px)`, had = node as { spot?: string }
    if (had.spot === to) return
    had.spot = to
    node.style.transform = to
    // Whoever stands lower is in front.
    node.style.zIndex = String(Math.round(square.y * 20) + 40)
  }
  private chairSide(g: Guest) { return Math.sign(g.chair!.x - middleOf(this.shift.thing(this.shift.parties.find(p => p.guests.includes(g))!.table!)).x) }
  /** In front of the guest. The critic's dishes stand side by side across the table. */
  private plateAt(w: Wish, guest: Guest): Spot {
    const { x, y } = guest.chair!, side = this.chairSide(guest), party = this.shift.partyOf(w)!
    return { x: x - side * (0.68 + (party.critic ? party.wishes.indexOf(w) * 0.34 : 0)), y: y - 0.1 }
  }
  private piece({ kind, level }: Placed, busy: boolean) { return pic(`${kind} ${level} ${this.plan.size} ${busy}`, () => pieceArt(kind, this.plan.size, level, busy).src) }
  private face(who: Who) { return pic(who === 'player' ? `player${Object.values(this.look).join()}` : who, () => who === 'player' ? playerArt(this.look) : who === 'rene' ? waiterArt() : cookArt(who === 'vendy' ? 0 : 1)) }
  private thing({ id, kind, level, x, y }: Placed): string {
    const { size } = this.plan, a = pieceArt(kind, size, level), at = this.at({ x: x - 0.5, y: y - 0.5 })
    return `<div class="thing ${kind}" data-id="${id}" style="left:${at.x}px;top:${at.y}px;z-index:${y * 20 + 39}"><div class="is" style="left:${a.x}px;top:${a.y}px;width:${a.w}px">${img(a.src)}</div><div class="on"></div></div>`
  }
  /** A chair stands for the dish of its guest, the rest of the table for the table. */
  private hits(item: Placed): string {
    const { size } = this.plan, { w, h } = FOOTPRINT[item.kind]
    const box = (x: number, y: number, w: number, h: number) => { const at = this.at({ x: x - 0.5, y: y - 0.5 }); return `style="left:${at.x}px;top:${at.y}px;width:${w * size}px;height:${h * size}px"` }
    if (!isTable(item.kind)) return `<button class="hit" data-do="tap" data-thing="${item.id}" ${box(item.x, item.y, 1, 1)}></button>`
    return `<button class="hit" data-do="tap" data-thing="${item.id}" ${box(item.x, item.y, w, h)}></button>`
      + chairsOf(item).map((c, seat) => `<button class="hit" data-do="tap" data-thing="${item.id}" data-seat="${seat}" ${box(c.x, c.y, 1, 1)}></button>`).join('')
  }

  // ---- Input

  private onPointer = (e: PointerEvent) => { if (e.button === 0 && !isSettings(e)) this.act(e.target as HTMLElement) }
  private onClick = (e: MouseEvent) => { if (e.detail === 0 || isSettings(e)) this.act(e.target as HTMLElement) }
  private onKey = (e: KeyboardEvent) => { if (!this.ended && !e.repeat && e.key === 'Escape') this.pause(!this.paused) }
  private onHide = () => { if (document.hidden && !this.ended) this.pause(true) }
  private act(from: HTMLElement) {
    const node = from.closest<HTMLElement>('[data-do]')
    if (!node) return
    unlock()
    const { thing, wish, seat, job } = node.dataset
    switch (node.dataset.do) {
      case 'tap': this.shift.tap(Number(thing), wish ? Number(wish) : seat ? this.wishAt(Number(thing), Number(seat)) : undefined); break
      case 'cancel': this.shift.cancel(Number(job)); break
      case 'mute': toggleMute(node.dataset.channel as Channel); this.showMute(); break
      case 'pause': this.pause(true); break
      case 'settings': sound.page(); openSettings({ onClose: () => this.showMute() }); break
      case 'resume': this.pause(false); break
      case 'done': this.onDone(this.shift.result); break
    }
  }
  /** The dish a tap on a chair is meant for. The critic has several, so it is one nobody has taken yet. */
  private wishAt(table: number, seat: number) {
    const own = this.shift.partyAt(table)?.wishes.filter(w => w.seat === seat) ?? []
    return (own.find(w => (w.place === 'wanted' || w.place === 'pass') && !this.shift.doer(w)) ?? own[0])?.id
  }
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

  private react(e: PapilloteEvent) {
    const s = t.papillote.shift
    switch (e.type) {
      case 'arrived': {
        if (!e.party.critic) { sound.orderIn(); break }
        this.critic = e.party.guests[0]
        sound.bell()
        this.toast(t.papillote.break.critic.arrived, 'critic')
        break
      }
      case 'judged': this.toast(t.papillote.break.critic.left, 'critic'); break
      case 'ordered': sound.page(); break
      case 'calmed': sound.pick(2); this.float('♥', middleOf(this.shift.thing(e.party.table!))); break
      case 'lost': sound.orderLost(); this.float('✗', e.at, 'bad'); break
      case 'paid': sound.buy(); this.float(`+${money(e.sum)}${e.pleased ? ' ♥' : ''}`, e.at); break
      case 'cooked': if (e.who === 'player') sound.cooked(); break
      case 'served': sound.served(); break
      case 'cleared': if (e.who === 'player') sound.take(); break
      case 'planned': sound.tap(); break
      case 'cancelled': sound.take(); break
      case 'rush': sound.bell(); break
      case 'closed': this.toast(s.closed); break
      case 'refused': sound.refused(); this.toast(s.refused[e.why], 'bad'); break
      case 'end': this.finish(); break
    }
  }
  /** Changes a node only when its content does. Images that stay are moved over, because a new one can blink before a tablet has it decoded. */
  private html(node: HTMLElement, html: string) {
    if ((node as { was?: string }).was === html) return
    ;(node as { was?: string }).was = html
    const next = document.createElement('template'), had = [...node.querySelectorAll('img')]
    next.innerHTML = html
    for (const image of next.content.querySelectorAll('img')) {
      const same = had.findIndex(i => i.getAttribute('src') === image.getAttribute('src'))
      if (same >= 0) image.replaceWith(...had.splice(same, 1))
    }
    node.replaceChildren(next.content)
  }
  private bar(node: HTMLElement, share: number | null, mood = false) {
    const bar = node.querySelector<HTMLElement>(':scope > .bar')!, fill = bar.firstElementChild as HTMLElement & { was?: number }
    bar.hidden = share === null
    if (share === null) return
    // Steps too small to be seen would only cost time.
    const now = Math.round(Math.min(1, Math.max(0, share)) * 200) / 200
    if (fill.was === now) return
    fill.was = now
    fill.style.transform = `scaleX(${now})`
    if (mood) fill.className = now < 0.3 ? 'low' : now < PACE.impatient ? 'mid' : ''
  }
  /** Who has taken the work: the number of the player's plan (0 = doing it now), or a small face. */
  private badge(of: Wish | Chore): { state: 'open' | 'mine' | 'taken'; html: string } {
    const hit = this.shift.doer(of)
    if (!hit) return { state: 'open', html: '' }
    const plan = this.shift.plans.indexOf(hit.job)
    return { state: hit.worker === this.shift.player ? 'mine' : 'taken', html: plan >= 0 ? `<em class="number">${plan + 1}</em>` : `<em>${this.face(hit.worker.who)}</em>` }
  }
  /** Work waiting at a table, as a round sign. */
  private sign(of: Chore): string {
    const { state, html } = this.badge(of)
    return `<span class="todo ${state}">${signPic(of.kind)}${html}</span>`
  }

  private render() {
    const s = this.shift, wishes = s.parties.flatMap(p => p.wishes), chair = (w: Wish) => s.partyOf(w)!.guests[w.seat]
    this.people.sync([
      ...s.parties.flatMap(p => p.guests.map((guest, i) => ({ guest, cross: s.waiting(p) && p.patience < p.maxPatience * 0.3, leaving: false, pleased: p.wishes[i]?.suits }))),
      ...s.leavers.map(({ guest, cross }) => ({ guest, cross, leaving: true })),
    ])
    this.workers.sync([...s.staff, s.player])
    this.plates.sync([
      ...wishes.filter(w => w.place === 'eating' || w.place === 'eaten').map(w => ({ id: `w${w.id}`, html: w.place === 'eaten' ? finishedPic() : dishPic(w.dish), ...this.plateAt(w, chair(w)) })),
      ...[...s.used.keys()].flatMap(id => chairsOf(s.thing(id)).map((c, i) => ({ id: `u${id}-${i}`, html: finishedPic(), x: c.x + (i % 2 ? -0.68 : 0.68), y: c.y - 0.1 }))),
    ])
    this.bubbles.sync(s.parties.filter(p => p.table !== null && s.waiting(p)))
    this.chores.sync([...s.used.keys()])
    this.queue.sync(s.parties.filter(p => p.state === 'outside'))
    this.drawStations()
    this.drawPanel()
    const sec = Math.ceil(s.timeLeft)
    if (sec !== this.lastSecond) {
      this.lastSecond = sec
      this.q('.clock').textContent = `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`
      this.q('.clock').classList.toggle('low', sec <= 10)
      if (sec > 0 && sec <= 10) sound.tick()
      if (sec === PACE.closingSoon) this.toast(t.papillote.shift.closingSoon)
    }
    this.q('.rush').hidden = !s.rushing
    this.html(this.q('.coins'), money(s.stats.earned - s.stats.spent))
  }
  private drawWorker(node: HTMLElement, w: Worker) {
    this.put(node, w.at)
    node.classList.toggle('walking', !!w.path.length)
    const { job } = w
    this.html(node.querySelector('.tray')!, job?.kind === 'cook' && w.step === 'bring' ? dishPic(job.wish.dish) : job?.kind === 'carry' && w.step === 'bring' ? job.wishes.map(x => dishPic(x.dish)).join('') : '')
    // Cooking shows over the station.
    this.bar(node, w.step === 'work' && job?.kind !== 'cook' ? 1 - w.left / w.total : null)
  }
  /** The staff take most work the moment it appears. It only counts as free after a while, or it would flash. The guide stops the time, so with it there is no waiting. */
  private fresh(w: Wish) { return !this.guide && this.shift.time - w.since < 0.15 }
  /** One dish in the bubble of a table. Every dish keeps its place until the table is done, so that nothing moves away from under a finger. */
  private wish(w: Wish, table: number): string {
    const text = t.papillote.shift, { state, html } = this.badge(w)
    if (w.place === 'eating' || w.place === 'eaten') return `<span class="wish served">${dishPic(w.dish)}</span>`
    const now = state !== 'open' ? state : this.fresh(w) ? 'taken' : w.place === 'pass' ? 'ready' : 'open'
    return `<button class="wish ${now}" data-do="tap" data-thing="${table}" data-wish="${w.id}" aria-label="${now === 'ready' ? text.carry : text.cook}">${dishPic(w.dish)}${html}</button>`
  }
  private drawBubble(node: HTMLElement, p: Party) {
    const s = this.shift, table = p.table!, paper = node.firstElementChild as HTMLElement, all = [...p.wishes].sort((a, b) => a.dish.id - b.dish.id || a.seat - b.seat), share = p.patience / p.maxPatience
    this.html(paper.firstElementChild as HTMLElement, p.state === 'ready' ? this.sign({ kind: 'order', table }) : all.map(w => this.wish(w, table)).join(''))
    this.bar(paper, share, true)
    // As long as nobody has come for the order, a tap takes it, which helps more than words.
    const calm: Chore = { kind: 'calm', table }, order = p.state === 'ready' && !s.doer({ kind: 'order', table }), heart = node.querySelector<HTMLElement>('.heart')!
    heart.hidden = !(s.doer(calm) || (s.calmable(p) && !order))
    if (!heart.hidden) this.html(heart, this.sign(calm))
    const wide = Math.min(LINE, all.length)
    node.classList.toggle('full', wide === LINE)
    node.classList.toggle('low', share < 0.3)
    // Whoever walks behind the bubble shows through it.
    const { x } = middleOf(s.thing(table)), top = s.thing(table).y - (all.length > LINE ? 2.6 : 1.7), half = 0.5 + wide * 0.4
    node.classList.toggle('through', [s.player, ...s.staff].some(w => Math.abs(w.at.x - x) < half && w.at.y > top && w.at.y < s.thing(table).y))
  }
  /** Stations show the dish that waits for them the longest and how many more there are, passes the plates that stand there. */
  private drawStations() {
    const s = this.shift, open = s.open(), workers = [s.player, ...s.staff]
    for (const { item, thing, hit, over } of this.stations) {
      const plan = s.plans.findIndex(j => j.from === item.id), number = plan >= 0 ? `<em class="number">${plan + 1}</em>` : ''
      if (item.kind === 'pass') {
        const plates = s.platesOn(item.id), waits = plates.some(w => !s.doer(w))
        this.html(thing.querySelector('.on')!, plates.map(w => dishPic(w.dish)).join(''))
        thing.classList.toggle('many', plates.length > 2)
        this.html(over, waits || number ? `<span class="todo ${number ? 'mine' : 'open'}">${signPic('carry')}${number}</span>` : '')
        hit.setAttribute('aria-label', t.papillote.shift.carry)
        continue
      }
      const cook = workers.find(w => w.job?.station === item && w.step === 'work')
      this.html(thing.querySelector('.is')!, this.piece(item, !!cook))
      this.bar(over, cook ? 1 - cook.left / cook.total : null)
      // Of two stoves only one says so, preferably a free one, or the same dishes would seem to wait twice.
      const alike = this.stations.filter(x => x.item.kind === item.kind), says = alike.find(x => !workers.some(w => w.job?.station === x.item)) ?? alike[0]
      // Whoever cooks behind the station must stay in sight.
      over.classList.toggle('raised', workers.some(w => Math.abs(w.at.x - item.x) < 0.7 && w.at.y < item.y && w.at.y > item.y - 1.4))
      const wait = says.item === item ? open.flatMap(w => w.kind === 'cook' && w.wish.dish.station === item.kind && !this.fresh(w.wish) ? [w.wish] : []) : []
      const next = over.querySelector<HTMLElement>('.next')!
      next.hidden = !wait.length && !number
      this.html(next, `${wait.length ? dishPic(wait[0].dish) : ''}${wait.length > 1 ? `<b>+${wait.length - 1}</b>` : ''}<span class="todo ${number ? 'mine' : 'open'}">${signPic('cook')}${number}</span>`)
      next.classList.toggle('alone', !wait.length)
      hit.setAttribute('aria-label', t.papillote.shift.cook)
    }
  }
  private drawPanel() {
    const s = this.shift, { job } = s.player, text = t.papillote.shift
    const pic = (j: Job) => j.kind === 'cook' ? dishPic(j.wish.dish) : j.kind === 'carry' ? j.wishes.map(w => dishPic(w.dish)).join('') : signPic(j.kind)
    const row = (j: Job, number: number, free: boolean) => `<button class="task ${number ? '' : 'now'}" ${free ? `data-do="cancel" data-job="${j.id}" title="${text.cancel}"` : 'disabled'}><span class="pic ${j.kind === 'carry' && j.wishes.length > 1 ? 'two' : ''}">${pic(j)}${number ? `<em class="number">${number}</em>` : ''}</span>${text.todo[j.kind]}${free ? '<i>✕</i>' : ''}</button>`
    this.html(this.q('.plan'), job || s.plans.length ? `${job ? row(job, 0, s.player.step === 'go') : ''}${s.plans.map((j, i) => row(j, i + 1, true)).join('')}` : `<p>${text.noPlan}</p>`)
    const doing: Partial<Record<Job['kind'], Partial<Record<Worker['step'], string>>>> = text.doing
    for (const { worker: w, does } of this.staff) {
      const full = w.job?.kind === 'cook' && w.step === 'bring' && w.job.wish.pass === null
      does.parentElement!.parentElement!.classList.toggle('idle', !w.job)
      this.html(does, !w.job ? text.doing.idle : full ? text.doing.full : doing[w.job.kind]?.[w.step] ?? '')
    }
  }

  private toast(text: string, kind = '') {
    const box = this.q('.toasts')
    // The same refusal again only starts over.
    for (const old of box.children) if (old.textContent === text) old.remove()
    const node = el(`toast ${kind}`, text)
    box.append(node)
    setTimeout(() => node.remove(), 2600)
  }
  private float(text: string, square: { x: number; y: number }, kind = '') {
    const node = el(`float ${kind}`, text), { x, y } = this.at(square)
    node.style.left = `${Math.min(1280 - PANEL - 50, x)}px`
    node.style.top = `${y - 30}px`
    this.root.append(node)
    setTimeout(() => node.remove(), 1400)
  }
  private finish() {
    this.ended = true
    if (!music.finish()) sound.end()
    this.q('.overlay').hidden = false
    this.q('.overlay').innerHTML = receiptHtml(this.shift, this.more)
  }
}
