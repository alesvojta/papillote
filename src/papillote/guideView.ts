/**
 * The guide for new owners of Papillote on screen. `BreakGuide` says on the break what comes next and points at the right
 * button, `ShiftGuide` stops the first shift for a moment whenever something can be done for the first time.
 */
import { t } from '../i18n'
import { cookArt, waiterArt } from '../ui/art'
import { el, img } from '../ui/dom'
import { sound, unlock } from '../ui/sound'
import { PART_KINDS } from './dishes'
import { canTaste, endStep, hintOf, noteSteps, secondStation, stepOf, suggestion, waysIn, type Hint } from './guide'
import { savedDish } from './menu'
import { signArt } from './roomArt'
import { canCook, menuDishes, type PapilloteSave } from './save'
import type { PapilloteShift, Work } from './shift'
import type { ItemKind, Parts } from './types'

// ---- The break

/** What to say in one place and what to point at. */
interface Word { text: string; at: string | null }
const CLOSE = '.papillote-window [data-close]'

function inStrip(s: PapilloteSave, hint: Hint): Word {
  const w = t.papillote.break.guide, build = '.beside [data-build=open]', nav = (id: string) => `nav [data-window=${id}]`
  switch (hint) {
    case 'build': return { text: w.strip.build(s.room.items.length > 0), at: build }
    case 'again': return { text: w.strip.again(secondStation(s)!), at: build }
    case 'cook': return { text: w.strip.cook(waysIn(s).map(m => w.method[m]).join(w.or)), at: nav('compose') }
    case 'place': return { text: w.strip.place, at: build }
    case 'menu': case 'offer': return { text: w.strip[hint], at: nav('menu') }
    case 'open': return { text: w.strip.open, at: 'header [data-do=open]' }
    default: return { text: w.strip[hint as 'first' | 'second' | 'taste'], at: nav('compose') }
  }
}
function inBuilder(s: PapilloteSave, hint: Hint, held: ItemKind | null): Word | null {
  const w = t.papillote.break.guide, goods = (k: ItemKind) => `.shelf [data-kind=${k}]`, again = hint === 'again' && secondStation(s)
  if (held) return w.drop[held] ? { text: w.drop[held], at: null } : null
  if (again) return { text: w.another(again), at: goods(again) }
  if (s.boxes.length) return { text: w.pick[s.boxes[0] as keyof typeof w.pick], at: goods(s.boxes[0]) }
  return { text: w.built, at: '.build [data-build=done]' }
}
function inCompose(s: PapilloteSave, hint: Hint, dish: Parts): Word | null {
  const w = t.papillote.break.guide, part = (id: string) => `.compose [data-part=${id}]`, save = '.compose [data-do=save]', ways = waysIn(s), { dishes } = s
  if (s.shifts) return !s.guide.includes('taste') && canTaste(s) ? { text: w.window.taste, at: '.compose .taste:not(.poor)' } : null
  const teaches = hint === 'cook' || (!dishes.length && !s.guide.includes('first')) || (dishes.length < 2 && !s.guide.includes('second'))
  if (!teaches) return dishes.length > 1 && !s.guide.includes('menu') ? { text: w.window.composed, at: CLOSE } : null
  if (ways.length && !ways.includes(dish.method)) return { text: w.window.away(ways.map(m => w.method[m]).join(w.or)), at: part(ways[0]) }
  if (!dishes.length || hint === 'cook') return { text: w.window.first, at: save }
  const { main, method } = suggestion(s), text = w.window.second(main, method)
  if (dishes.some(d => d.main === dish.main)) return { text, at: part(main) }
  // Another way of cooking keeps the first station free, if there is another one.
  if (dishes.some(d => d.method === dish.method) && !dishes.some(d => d.method === method)) return { text, at: part(method) }
  return { text, at: savedDish(s, dish) ? null : save }
}
function inMenu(s: PapilloteSave, hint: Hint): Word | null {
  const w = t.papillote.break.guide.window
  if (s.shifts) return null
  if (!s.dishes.length) return { text: w.empty, at: '.papillote-menu [data-do=compose]' }
  if (!menuDishes(s).some(d => canCook(s, d)) && s.dishes.some(d => canCook(s, d))) return { text: w.offer, at: '.dish-list .main[aria-pressed=false]:not(.cannot)' }
  return hint === 'menu' || !s.guide.includes('menu') ? { text: w.menu, at: CLOSE } : null
}

const face = (hint: Hint) => img(['first', 'second', 'cook', 'taste'].includes(hint) ? cookArt(0) : waiterArt())
/** Puts html into a node, unless it is there already. */
function fill(node: Element, html: string) {
  const had = node as { said?: string }
  if (had.said === html) return
  had.said = html
  node.innerHTML = html
}
/** Moves the ring around the one thing to tap. */
function point(root: HTMLElement, node: Element | null) {
  for (const old of root.querySelectorAll('[data-guide]')) if (old !== node) old.removeAttribute('data-guide')
  if (node && !node.hasAttribute('data-guide')) node.setAttribute('data-guide', '')
}

export class BreakGuide {
  /** The windows and the building draw themselves whenever they like, so the guide looks after every change of the page. */
  private observer = new MutationObserver(() => this.update())

  /** `refresh` stores the game and draws the break again. */
  constructor(private root: HTMLElement, private save: PapilloteSave, private refresh: () => void) {
    noteSteps(save)
    root.addEventListener('click', this.onClick)
    this.observer.observe(root, { childList: true, subtree: true })
    this.update()
  }
  destroy() {
    this.observer.disconnect()
    this.root.removeEventListener('click', this.onClick)
  }
  /** The player has closed one of the windows. */
  left(window: string) {
    if (window !== 'menu' || !this.save.dishes.length || this.save.guide.includes('menu')) return
    endStep(this.save, 'menu')
    this.refresh()
  }
  private onClick = (e: Event) => {
    const step = stepOf(this.save)
    if (!step || !(e.target as HTMLElement).closest('[data-skip]')) return
    unlock()
    sound.page()
    endStep(this.save, step)
    this.refresh()
    this.root.querySelector<HTMLElement>('[data-skip]')?.focus({ preventScroll: true })
  }

  private update() {
    const s = this.save, hint = hintOf(s), q = (at: string) => this.root.querySelector<HTMLElement>(at)
    if (!hint) {
      for (const old of this.root.querySelectorAll('.guide-sheet, .guide-line')) old.remove()
      return point(this.root, null)
    }
    const w = t.papillote.break.guide, strip = inStrip(s, hint)
    let node = q('.guide-strip')
    if (!node) {
      node = el('guide-strip')
      node.setAttribute('role', 'status')
      node.ariaLabel = w.label
      q('.goods')!.replaceChildren(node)
    }
    fill(node, `<i class="guide-face">${face(hint)}</i><p>${strip.text}</p>${stepOf(s) ? `<button data-skip>${w.skip}</button>` : ''}`)

    const builder = q('.build'), menu = q('.menu-window'), compose = q('.compose-window')
    let word: Word | null = strip
    if (builder) {
      word = builder.querySelector('.lifted') ? null : inBuilder(s, hint, (builder.querySelector<HTMLElement>('.shelf [aria-pressed=true]')?.dataset.kind ?? null) as ItemKind | null)
      this.put('guide-sheet sheet', word, sheet => builder.querySelector(word?.at ? 'aside .coins' : 'aside > .sheet')?.after(sheet), hint)
    } else if (compose || menu) {
      const dish = () => Object.fromEntries(PART_KINDS.map(k => [k, q(`.compose [data-kind=${k}][aria-pressed=true]`)?.dataset.part])) as unknown as Parts
      word = compose ? inCompose(s, hint, dish()) : inMenu(s, hint)
      this.put('guide-line', word, line => q('.window-top p')!.after(line), hint)
    } else if (q('.papillote-window')) word = null
    point(this.root, word?.at ? q(word.at) : null)
  }
  /** One more thing said inside a window or beside the room being built. */
  private put(className: string, word: Word | null, add: (node: HTMLElement) => void, hint: Hint) {
    let node = this.root.querySelector<HTMLElement>(`.${className.split(' ')[0]}`)
    if (!word) return node?.remove()
    if (!node) add(node = el(className))
    fill(node, `<i class="guide-face">${face(hint)}</i><p>${word.text}</p>`)
  }
}

// ---- The first shift

type Tip = 'order' | 'cook' | 'carry' | 'clear' | 'rush' | 'calm'
const WORK: Work['kind'][] = ['order', 'cook', 'carry', 'clear']

export class ShiftGuide {
  private tip: Tip | null = null
  private seen = new Set<Tip>()
  private over = false
  private plans = 0
  private node = el('sheet tip')

  /** `onOff` runs when the player wants no more tips. */
  constructor(private root: HTMLElement, private shift: PapilloteShift, private onOff: () => void) {
    this.node.setAttribute('role', 'status')
    this.node.addEventListener('click', e => {
      const what = (e.target as HTMLElement).closest<HTMLElement>('[data-tip]')?.dataset.tip
      if (!what) return
      sound.tap()
      if (what === 'off') {
        this.over = true
        this.onOff()
      }
      this.end()
    })
    // The first piece of each kind of work is left to the player, or the staff would take it before anybody could look.
    shift.spared = work => !this.over && !shift.closed && !this.seen.has(work.kind as Tip)
  }
  /** The restaurant waits while the player reads. */
  get stopped() { return !!this.tip }

  /** After every drawing of the shift. */
  update() {
    // Whatever the player has just tapped is their answer.
    if (this.tip && this.shift.plans.length > this.plans) this.end()
    if (!this.tip) this.start(this.next())
    if (this.tip) point(this.root, this.root.querySelector(this.target(this.tip)))
  }
  private next(): Tip | null {
    const s = this.shift
    if (this.over || s.closed) return null
    const open = s.open(), ready: Record<Tip, boolean> = {
      order: false, cook: false, carry: false, clear: false, rush: s.rushing, calm: s.parties.some(p => s.calmable(p) && !(p.state === 'ready' && !s.doer({ kind: 'order', table: p.table! }))),
    }
    for (const k of WORK) ready[k as Tip] = open.some(w => w.kind === k)
    return (Object.keys(ready) as Tip[]).find(k => ready[k] && !this.seen.has(k)) ?? null
  }
  private target(tip: Tip) {
    return { order: '.bubble .paper:has(> .wishes > .todo.open)', cook: '.wish.open', carry: '.over.pass .todo.open', clear: '.clear .todo.open', rush: '.rush', calm: '.heart:not([hidden]) .todo.open' }[tip]
  }
  private start(tip: Tip | null) {
    if (!tip) return
    const w = t.papillote.break.guide
    this.tip = tip
    this.plans = this.shift.plans.length
    this.node.innerHTML = `${tip === 'rush' ? '' : `<i>${img(signArt(tip))}</i>`}<p>${w.tip[tip]}</p><button class="big" data-tip="ok">${w.got}</button><button data-tip="off">${w.off}</button>`
    this.root.querySelector('.plan')!.parentElement!.after(this.node)
    this.root.classList.add('guided')
    sound.page()
  }
  private end() {
    if (this.tip) this.seen.add(this.tip)
    this.tip = null
    this.node.remove()
    this.root.classList.remove('guided')
    point(this.root, null)
  }
}
