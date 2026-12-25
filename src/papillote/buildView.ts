/** The room during the break: a look at it, and the screen where the player builds it. What is allowed is decided in `build.ts`. */
import { t } from '../i18n'
import { ask } from '../ui/dialog'
import { el, img } from '../ui/dom'
import { money } from '../ui/money'
import { sound, unlock } from '../ui/sound'
import type { Part, PartContext } from './breakView'
import {
  aim, attempt, available, edgeRange, extend, hasFast, move, moveEdge, needOf, nextRoom, place, PRICE, priceOf, resale, sell, spotsFor, starsFor, undo, upgrade, UPGRADE_PRICE, whyNot,
  type Refusal, type Step,
} from './build'
import { PASS_ROOM, STATION_SPEED } from './content'
import { DECOR, decorAt, isDecor, reaches } from './reputation'
import { openReputation, reputationSheet } from './reputationView'
import { stationOf } from './dishes'
import { isTable, squaresOf, type Square } from './room'
import { pictureTop, pieceArt, planOf, roomArt, type Plan } from './roomArt'
import { menuDishes, missingToOpen, type Missing, type PapilloteSave } from './save'
import { FOOTPRINT, type ItemKind, type Placed } from './types'

/** In the order of the shelf. */
const GOODS: ItemKind[] = ['stove', 'oven', 'grill', 'board', 'pass', 'table2', 'table4', 'table6', 'flowers', 'lamp', 'picture', 'carpet']
/** The height of the shelf on the stage, and of what lies below the look at the room in the break. */
const SHELF = 120, BELOW = 186
const ARROW = (d: 1 | -1) => `<svg viewBox="-12 -12 24 24"><path d="M${-6 * d}-9L${7 * d} 0L${-6 * d} 9Z"/></svg>`
const BACK = '<svg viewBox="0 0 24 24"><path d="M10 3V8Q21 8 21 20Q17 14 10 14V19L2 11Z"/></svg>'

/** One kind of decoration a table enjoys. */
const BLOOM = '<g><circle cx="12.0" cy="5.8" r="4.9"/><circle cx="17.9" cy="10.1" r="4.9"/><circle cx="15.6" cy="17.0" r="4.9"/><circle cx="8.4" cy="17.0" r="4.9"/><circle cx="6.1" cy="10.1" r="4.9"/></g><circle class="eye" cx="12" cy="12" r="3.6"/>'
/** What the player holds: goods from the shelf, or a thing from the room. `grab` is the square of it that follows the finger. */
type Held = { kind: ItemKind; id?: number; grab: Square }
const middle = (kind: ItemKind): Square => ({ x: Math.floor(FOOTPRINT[kind].w / 2), y: Math.floor((FOOTPRINT[kind].h - 1) / 2) })
const thingIcon = (kind: ItemKind, wide: number, high: number, level: Placed['level'] = 1) => {
  const a = pieceArt(kind, 60, level), k = Math.min(wide / a.w, high / a.h)
  return `<i class="pic" style="width:${a.w * k}px">${img(a.src)}</i>`
}
export const starsHtml = (n: number) => `<span class="stars" role="img" aria-label="${t.papillote.break.build.stars(n)}">${'★'.repeat(n)}</span>`
export function refusalText(r: Refusal): string {
  const w = t.papillote.break.build.why
  switch (r.why) {
    case 'taken': case 'blocks': case 'way': return w[r.why](r.thing.kind)
    case 'coins': return w.coins(money(r.short))
    case 'locked': return w.locked(r.stars)
    case 'last': return w.last[r.need]
    default: return w[r.why]
  }
}
/** What to take from the shelf when something is missing: what the menu needs, and preferably what waits for free. */
function remedy(s: PapilloteSave, missing: Missing): ItemKind | null {
  if (missing === 'menu') return null
  const [dish] = menuDishes(s)
  if (missing === 'station' && dish) return stationOf(dish.method)
  return s.boxes.find(k => needOf(k) === missing) ?? ({ station: 'stove', pass: 'pass', table: 'table2' } as const)[missing]
}

class Builder {
  readonly root = el('build', `<div class="view"></div><div class="things under"></div><div class="marks"></div><div class="things"></div><div class="ghost" hidden></div><div class="decor"></div><div class="squares"></div>
    <div class="edge-keys"></div><aside></aside><div class="shelf"></div><p class="notice" role="status" hidden></p>`)
  private held: Held | null = null
  private spots: Square[] = []
  private plan!: Plan
  private timer = 0
  private q = (s: string) => this.root.querySelector<HTMLElement>(s)!

  constructor(private context: PartContext, private steps: Step[], private onClose: () => void) {
    this.root.setAttribute('role', 'dialog')
    this.root.ariaLabel = t.papillote.break.build.title
    this.q('.shelf').ariaLabel = t.papillote.break.build.goods
    this.root.addEventListener('click', e => {
      // The break behind has its own meaning for clicks.
      e.stopPropagation()
      const node = (e.target as HTMLElement).closest<HTMLElement>('[data-build]')
      if (node) { unlock(); this.act(node) }
    })
    for (const type of ['pointermove', 'focusin'] as const) this.root.addEventListener(type, e => {
      if (type === 'focusin' || (e as PointerEvent).pointerType === 'mouse') this.preview((e.target as HTMLElement).closest<HTMLElement>('.square'))
    })
    this.root.addEventListener('pointerleave', () => this.preview(null))
    addEventListener('keydown', this.onKey, true)
    this.render()
  }
  destroy() {
    clearTimeout(this.timer)
    removeEventListener('keydown', this.onKey, true)
    this.root.remove()
  }
  private get save() { return this.context.save }

  // ---- Input

  private onKey = (e: KeyboardEvent) => {
    // A question asked above has the keys for itself.
    if (this.root.closest('[inert]')) return
    if (e.key === 'Escape') {
      e.stopPropagation()
      if (this.held) this.hold(null)
      else this.onClose()
      return
    }
    const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key], from = (document.activeElement as HTMLElement).closest<HTMLElement>('.square')
    if (!step || !from) return
    e.preventDefault()
    this.squareAt({ x: Number(from.dataset.x) + step[0], y: Number(from.dataset.y) + step[1] })?.focus({ preventScroll: true })
  }
  private squareAt({ x, y }: Square) { return this.root.querySelector<HTMLElement>(`.square[data-x="${x}"][data-y="${y}"]`) }
  private act({ dataset: { build: what, kind, x, y } }: HTMLElement) {
    const s = this.save, w = t.papillote.break.build, item = s.room.items.find(i => i.id === this.held?.id)
    switch (what) {
      case 'done': sound.page(); return this.onClose()
      case 'square': return this.tap({ x: Number(x), y: Number(y) })
      case 'goods': return this.pick(kind as ItemKind)
      case 'cancel': return this.hold(null)
      case 'undo': return this.change(() => undo(s, this.steps), w.did.undone, sound.take)
      case 'edge-left': case 'edge-right': return this.change(() => attempt(s, this.steps, () => moveEdge(s, what === 'edge-left' ? -1 : 1)), '', sound.take)
      case 'sell': return item && this.change(() => attempt(s, this.steps, () => sell(s, item.id)), w.did.sold(item.kind, money(resale(s, item))), sound.buy)
      case 'upgrade': return item && this.change(() => attempt(s, this.steps, () => upgrade(s, item.id)), w.did.upgraded(item.kind), sound.buy, true)
      case 'extend': return void this.extend()
    }
  }
  private async extend() {
    const s = this.save, w = t.papillote.break.build, next = nextRoom(s)
    if (!next) return
    // Whatever could not be done is said right away.
    if (s.coins >= next.price && available(s, next.lock) && !await ask({ title: `${w.bigger}?`, text: w.size(next.cols, next.rows), details: `<p>${money(next.price)}</p>`, yes: w.extend('').trim() })) return
    this.change(() => attempt(s, this.steps, () => extend(s)), w.did.extended, sound.tierUp)
  }
  /** Takes goods from the shelf, or puts them back when they are held already. */
  pick(kind: ItemKind) {
    const s = this.save, price = priceOf(s, kind)
    if (this.held && this.held.id === undefined && this.held.kind === kind) return this.hold(null)
    if (price && !available(s, kind)) return this.refuse({ why: 'locked', stars: starsFor(kind) })
    this.hold({ kind, grab: middle(kind) })
    if (s.coins < price) this.refuse({ why: 'coins', short: price - s.coins })
    else if (!this.spots.length) { sound.refused(); this.say(t.papillote.break.build.nowhere, true) }
  }
  private hold(held: Held | null) {
    sound.tap()
    this.held = held
    this.say('')
    this.render()
  }
  /** Things on this square, the one on top first. */
  private thingsAt(at: Square) {
    return this.save.room.items.filter(i => squaresOf(i).some(q => q.x === at.x && q.y === at.y)).sort((a, b) => Number(a.kind === 'carpet') - Number(b.kind === 'carpet'))
  }
  private lift(item: Placed, at: Square) { this.hold({ kind: item.kind, id: item.id, grab: { x: at.x - item.x, y: at.y - item.y } }) }
  private tap(at: Square) {
    const s = this.save, w = t.papillote.break.build, held = this.held, things = this.thingsAt(at)
    if (!held) {
      if (things[0]) this.lift(things[0], at)
      return
    }
    const { kind, id, grab } = held, spot = aim(this.spots, kind, at, grab), item = s.room.items.find(i => i.id === id)
    if (item && spot && spot.x === item.x && spot.y === item.y) {
      // The same place again: puts it back, or reaches for the carpet below.
      const below = things[things.indexOf(item) + 1]
      return below ? this.lift(below, at) : this.hold(null)
    }
    if (spot && item) return this.change(() => attempt(s, this.steps, () => move(s, item.id, spot)), '', sound.take)
    if (spot) {
      const free = !priceOf(s, kind)
      return this.change(() => attempt(s, this.steps, () => place(s, kind, spot)), free ? w.did.placed(kind) : w.did.bought(kind), free ? sound.take : sound.buy, false, at)
    }
    // With a thing from the room in hand, a tap on another one is a change of mind.
    const other = things.find(i => i.id !== id)
    if (item && other) return this.lift(other, at)
    this.refuse(whyNot(s.room, kind, at, grab, id), at)
  }

  /** Makes a change, says how it went and draws the room again. */
  private change(make: () => Refusal | null, notice: string, noise: () => void, keep = false, at?: Square) {
    const why = make()
    if (why) return this.refuse(why, at)
    noise()
    if (!keep) this.held = null
    this.say(notice)
    this.context.changed()
    this.render()
  }
  private refuse(why: Refusal, at?: Square) {
    sound.refused()
    this.say(refusalText(why), true, at)
  }
  /** Away from the square that was tapped. */
  private say(text: string, bad = false, at?: Square) {
    const node = this.q('.notice')
    clearTimeout(this.timer)
    node.hidden = !text
    node.innerHTML = text
    node.classList.toggle('bad', bad)
    node.classList.toggle('high', !!at && at.y > this.save.room.rows / 2)
    if (text) this.timer = window.setTimeout(() => { node.hidden = true }, 4500)
  }

  // ---- Output

  /** The style of a box over squares. The wall counts as the row above the floor. */
  private box({ x, y, w = 1, h = 1 }: Square & { w?: number; h?: number }, inset = 0) {
    const { size, x: left, y: top, wall } = this.plan
    return `left:${left + x * size + inset}px;top:${(y < 0 ? top - wall : top + y * size) + inset}px;width:${w * size - 2 * inset}px;height:${(y < 0 ? wall : h * size) - 2 * inset}px`
  }
  private thing(kind: ItemKind, { x, y }: Square, level: Placed['level'] = 1, className = '') {
    const { size, x: left, y: top } = this.plan, a = pieceArt(kind, size, level)
    return `<div class="thing ${className}" style="left:${left + x * size + a.x}px;top:${top + (kind === 'picture' ? pictureTop(this.plan) : y * size) + a.y}px;width:${a.w}px">${img(a.src)}</div>`
  }
  /** Where the thing would go, for a mouse or a keyboard. A finger shows nothing before it taps. */
  private preview(square: HTMLElement | null) {
    const node = this.q('.ghost'), { held } = this, spot = held && square && aim(this.spots, held.kind, { x: Number(square.dataset.x), y: Number(square.dataset.y) }, held.grab)
    node.hidden = !spot
    this.drawDecor(spot || null)
    if (!spot) return
    const { w, h } = FOOTPRINT[held.kind]
    const html = `<i style="${this.box({ ...spot, w, h })}"></i>${this.thing(held.kind, spot, this.save.room.items.find(i => i.id === held.id)?.level)}`
    if (node.innerHTML !== html) node.innerHTML = html
  }
  private render() {
    const s = this.save, { room } = s, w = t.papillote.break.build, { held } = this, active = this.root.contains(document.activeElement) ? { ...(document.activeElement as HTMLElement).dataset } : null
    this.plan = planOf(room, SHELF)
    this.spots = held ? spotsFor(room, held.kind, held.id) : []
    const view = roomArt(room, this.plan, [], true), shown = this.q('.view img') as HTMLImageElement | null
    if (shown?.src !== view) this.q('.view').innerHTML = img(view)
    const order = [...room.items].sort((a, b) => a.y - b.y), drawn = (i: Placed) => this.thing(i.kind, i, i.level, i.id === held?.id ? 'lifted' : '')
    this.q('.under').innerHTML = order.filter(i => i.kind === 'carpet').map(drawn).join('')
    this.q('.things:not(.under)').innerHTML = order.filter(i => i.kind !== 'carpet').map(drawn).join('')
    this.drawMarks()
    const rows = Array.from({ length: room.rows + 1 }, (_, i) => i - 1)
    this.q('.squares').innerHTML = rows.flatMap(y => Array.from({ length: room.cols }, (_, x) => {
      if (y < 0 && x <= room.edge) return ''
      const names = this.thingsAt({ x, y }).map(i => w.names[i.kind]), fits = held && this.fits({ x, y })
      return `<button class="square" data-build="square" data-x="${x}" data-y="${y}" tabindex="${x === 0 && y === 0 ? 0 : -1}" style="${this.box({ x, y })}" aria-label="${[y < 0 ? w.wall(x + 1) : w.square(x + 1, y + 1), ...names, ...(held ? [fits ? w.yes : w.no] : [])].join(', ')}"></button>`
    })).join('')
    const { min, max } = edgeRange(room.cols), keys = this.q('.edge-keys')
    keys.hidden = !!held
    // Up against the right side of the edge, so that the first picture beside it can still be tapped.
    keys.style.left = `${this.plan.x + (room.edge + 1) * this.plan.size}px`
    keys.style.top = `${this.plan.y - this.plan.wall / 2}px`
    keys.innerHTML = `<button data-build="edge-left" aria-label="${w.edgeLeft}" ${room.edge === min ? 'class="off"' : ''}>${ARROW(-1)}</button><button data-build="edge-right" aria-label="${w.edgeRight}" ${room.edge === max ? 'class="off"' : ''}>${ARROW(1)}</button>`
    this.q('aside').innerHTML = `<h2>${w.title}</h2><div class="coins">${money(s.coins)}</div>${held ? this.heldHtml(held) : this.idleHtml()}
      <div class="foot"><button class="back" data-build="undo" title="${w.undo}" aria-label="${w.undo}" ${this.steps.length ? '' : 'disabled'}>${BACK}</button><button class="go" data-build="done">${w.done}</button></div>`
    this.q('.shelf').innerHTML = GOODS.map(k => this.goodsHtml(k)).join('')
    this.preview(null)
    if (active?.build) (active.build === 'square' ? this.squareAt({ x: Number(active.x), y: Number(active.y) }) : this.q(`[data-build="${active.build}"]${active.kind ? `[data-kind="${active.kind}"]` : ''}:not(:disabled)`) ?? this.q('.go'))?.focus({ preventScroll: true })
  }
  private fits(at: Square) { return !!this.held && !!aim(this.spots, this.held.kind, at, this.held.grab) }
  /** Every square is green or red for the thing in hand, the red ones with a cross as well. */
  private drawMarks() {
    const { room } = this.save, { held } = this, marks: string[] = []
    if (held) {
      const wall = held.kind === 'picture'
      for (let y = wall ? -1 : 0; y < room.rows; y++) for (let x = y < 0 ? room.edge + 1 : 0; x < room.cols; x++) marks.push(`<i class="${this.fits({ x, y }) ? 'yes' : 'no'}" style="${this.box({ x, y }, 2)}"></i>`)
      const item = room.items.find(i => i.id === held.id)
      if (isDecor(held.kind)) for (let y = held.kind === 'picture' ? -1 : 0; y < room.rows; y++) for (let x = room.edge + 1; x < room.cols; x++) {
        const spot = aim(this.spots, held.kind, { x, y }, held.grab), gain = spot ? this.pleased(spot) : 0
        if (gain > 0) marks.push(`<i class="gain" style="${this.box({ x, y })}">${'<u></u>'.repeat(gain)}</i>`)
      }
      if (item) marks.push(`<i class="origin" style="${this.box({ ...item, ...FOOTPRINT[item.kind] })}"></i>`)
    }
    this.q('.marks').innerHTML = marks.join('')
  }
  /** The room with the thing in hand put on this spot, or as it is. */
  private furnished(spot: Square | null): Placed[] {
    const { items } = this.save.room, { held } = this
    return held && spot ? [...items.filter(i => i.id !== held.id), { id: held.id ?? -1, kind: held.kind, level: 1, ...spot }] : items
  }
  /** How many more tables would enjoy the decoration in hand on this spot than do without it. */
  private pleased(spot: Square): number {
    const others = this.save.room.items.filter(i => i.id !== this.held!.id), enjoys = (items: Placed[], table: Placed) => Math.min(DECOR.full, decorAt({ items }, table).length)
    return others.filter(i => isTable(i.kind) && enjoys([...others, { id: -1, kind: this.held!.kind, level: 1, ...spot }], i) > enjoys(others, i)).length
  }
  /** With decoration or a table in hand: how far the decoration reaches, and what every table has around it. */
  private drawDecor(spot: Square | null) {
    const { held } = this, { room } = this.save, w = t.papillote.break.reputation, node = this.q('.decor'), parts: string[] = []
    if (held && (isDecor(held.kind) || isTable(held.kind))) {
      const items = this.furnished(spot), own = items.find(i => i.id === (held.id ?? -1))
      if (own && isDecor(own.kind)) {
        const far = DECOR.reach[own.kind], size = FOOTPRINT[own.kind], left = Math.max(room.edge + 1, own.x - far), top = Math.max(0, own.y - far)
        parts.push(`<i class="reach" style="${this.box({ x: left, y: top, w: Math.min(room.cols, own.x + size.w + far) - left, h: Math.min(room.rows, own.y + size.h + far) - top })}"></i>`)
      }
      for (const table of items.filter(i => isTable(i.kind))) {
        const kinds = decorAt({ items }, table), n = Math.min(DECOR.full, kinds.length), { w: wide, h: high } = FOOTPRINT[table.kind], { size, x: left, y: top } = this.plan
        const near = own && isDecor(own.kind) && reaches(own, table)
        parts.push(`<b class="${near ? 'near' : ''}" role="img" aria-label="${w.tableHas(n)}" style="left:${left + (table.x + wide / 2) * size}px;top:${top + (table.y + high / 2) * size}px">${Array.from({ length: DECOR.full }, (_, i) => `<svg viewBox="0 0 24 24" class="${i < n ? 'on' : ''}">${BLOOM}</svg>`).join('')}</b>`)
      }
    }
    const html = parts.join('')
    if (node.innerHTML !== html) node.innerHTML = html
  }
  private goodsHtml(k: ItemKind) {
    const s = this.save, w = t.papillote.break.build, free = s.boxes.filter(b => b === k).length, locked = !free && !available(s, k), on = this.held?.kind === k && this.held.id === undefined
    const price = free ? `<em>${w.free}${free > 1 ? ` ${free}×` : ''}</em>` : locked ? starsHtml(starsFor(k)) : `<b>${money(PRICE[k])}</b>`
    return `<button class="${on ? 'on' : ''} ${locked ? 'locked' : ''} ${!free && s.coins < PRICE[k] ? 'poor' : ''}" data-build="goods" data-kind="${k}" aria-pressed="${on}" title="${w.names[k]}">${thingIcon(k, 78, 54)}<span>${w.short[k]}</span>${price}</button>`
  }
  private heldHtml({ kind, id }: Held) {
    const s = this.save, w = t.papillote.break.build, item = s.room.items.find(i => i.id === id), locked = !available(s, 'fast')
    let actions = ''
    if (item) {
      const fresh = s.fresh.includes(item.id) ? `<small>${w.full}</small>` : ''
      if (hasFast(kind)) {
        const gain = kind === 'pass' ? w.holds(PASS_ROOM[2]) : w.gain(Math.round((STATION_SPEED[2] - 1) * 100)), price = UPGRADE_PRICE[kind]
        actions += item.level === 2 ? `<small>${w.best}</small>` : `<button class="better ${locked || s.coins < price ? 'poor' : ''}" data-build="upgrade">${locked ? starsHtml(starsFor('fast')) : w.faster(money(price))}</button><small>${gain}</small>`
      }
      actions += `<button data-build="sell">${w.sell(money(resale(s, item)))}</button>${fresh}`
    }
    return `<div class="sheet"><h3>${w.names[kind]}</h3>${thingIcon(kind, 130, item ? 52 : 74, item?.level)}
      ${isDecor(kind) ? `<p class="about">${t.papillote.break.reputation.reach[kind]}</p><p class="key"><i class="gain"><u></u></i>${t.papillote.break.reputation.mark}</p>` : `<p class="key"><i class="yes"></i>${w.yes}</p><p class="key"><i class="no"></i>${w.no}</p>`}${actions}<button data-build="cancel">${item ? w.close : w.cancel}</button></div>`
  }
  private idleHtml() {
    const s = this.save, w = t.papillote.break.build, next = nextRoom(s), locked = next && !available(s, next.lock)
    return `<div class="sheet"><p>${w.start}</p><p>${w.mistake}</p></div><div class="sheet"><h3>${w.edge}</h3><p>${w.edgeText}</p></div>
      ${next ? `<div class="sheet"><h3>${w.bigger}</h3><p>${w.size(next.cols, next.rows)}</p><button class="better ${locked || s.coins < next.price ? 'poor' : ''}" data-build="extend">${locked ? starsHtml(starsFor(next.lock)) : w.extend(money(next.price))}</button></div>` : ''}`
  }
}

/** Sent to the place of the room to start building; the detail says what is missing, if anything. */
export const BUILD_EVENT = 'papillote-build'
/** The room as it stands, which leads to the screen for building. */
export const roomPart: Part = (host, context) => {
  const s = context.save, steps: Step[] = []
  let builder: Builder | null = null, leave = () => {}
  const draw = () => {
    const w = t.papillote.break.build, kinds = [...new Set(s.boxes)]
    host.innerHTML = `<button class="look" data-build="open" tabindex="-1" aria-hidden="true">${img(roomArt(s.room, planOf(s.room, BELOW), s.room.items, true))}</button>
      <div class="beside"><button class="big" data-build="open">${w.build}</button>${kinds.length ? `<div class="sheet"><h3>${w.boxes}</h3><p class="boxes">${kinds.map(k => {
        const n = s.boxes.filter(b => b === k).length
        return `<span title="${w.names[k]}">${thingIcon(k, 62, 46)}${n > 1 ? `<b>${n}×</b>` : ''}</span>`
      }).join('')}</p><p>${w.boxesText}</p></div>` : ''}${reputationSheet(s, kinds.length > 0)}</div>`
  }
  const open = (missing?: Missing) => {
    if (builder) return
    const over = host.closest<HTMLElement>('.papillote-break')!, behind = ([...over.children] as HTMLElement[]).filter(b => !b.inert)
    leave = () => {
      builder?.destroy()
      builder = null
      for (const b of behind) b.inert = false
    }
    builder = new Builder(context, steps, () => {
      leave()
      draw()
      host.querySelector<HTMLElement>('.big')!.focus({ preventScroll: true })
    })
    for (const b of behind) b.inert = true
    over.append(builder.root)
    builder.root.querySelector<HTMLElement>('.go')!.focus({ preventScroll: true })
    const kind = missing && remedy(s, missing)
    if (kind) builder.pick(kind)
  }
  const onClick = (e: Event) => {
    const what = (e.target as HTMLElement).closest<HTMLElement>('[data-build]')?.dataset.build
    if (what !== 'open' && what !== 'reputation') return
    unlock()
    sound.page()
    if (what === 'open') open()
    else openReputation(host.closest<HTMLElement>('.papillote-break')!, s, () => {
      context.changed()
      draw()
      host.querySelector<HTMLElement>('.fame-sheet')!.focus({ preventScroll: true })
    })
  }
  const onBuild = (e: Event) => open((e as CustomEvent<Missing | undefined>).detail)
  host.addEventListener('click', onClick)
  host.addEventListener(BUILD_EVENT, onBuild)
  draw()
  return () => {
    leave()
    host.removeEventListener('click', onClick)
    host.removeEventListener(BUILD_EVENT, onBuild)
  }
}
/** Below the room: what is still missing before the shift, each with a way to it. */
export function readyHtml(s: PapilloteSave): string {
  const w = t.papillote.break.build, missing = missingToOpen(s)
  return missing.length ? `<span>${w.missing}</span>${missing.map(m => `<button data-do="fix" data-missing="${m}">${w.need[m]}</button>`).join('')}` : `<span>${w.ready}</span>`
}
