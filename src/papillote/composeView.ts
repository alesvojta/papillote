/**
 * Composing a dish from its four parts and tasting it, and the cookbook of named combinations. The panel fills whatever
 * it is put into (it needs about 1040 × 530), so it does not care whether that is a window, a break or a trial page.
 */
import { t } from '../i18n'
import { openCard } from '../ui/dialog'
import { el, escapeHtml, img } from '../ui/dom'
import { money } from '../ui/money'
import { sound, unlock } from '../ui/sound'
import { dishArt, partArt } from './dishArt'
import { cleanName, discover, estimate, factsOf, NAME_LENGTH, PART_KINDS, PARTS, SPECIAL_IDS, SPECIALS, specialOf, taste, tastingPrice, type Estimate, type Known, type PartId, type PartKind, type SpecialId } from './dishes'
import { composedName } from './dishesTexts'
import type { Dish, Parts, StationKind } from './types'

/** The parts, and a name only if the player gave one. */
export type Composed = Parts & { name?: string }
export interface ComposeOptions {
  /** The purse and what tasting has revealed so far. Changed in place, `onChange` follows. */
  known: Known & { coins: number }
  /** What the player owns; everything when left out. The rest is shown but cannot be chosen. */
  owned?: { [K in PartKind]?: readonly Parts[K][] }
  /** Stations in the room; a dish for another one can be composed, but the panel says so. */
  stations?: readonly StationKind[]
  /** The dish to change; otherwise the first owned part of each kind. */
  dish?: Composed
  onChange(): void
  /** Without it the panel has no button for saving. */
  onSave?(dish: Composed): void
  /** With these a part the player does not own can be tried on and bought. `onBuy` buys all the dish still needs. */
  prices?: Partial<Record<PartId, number>>
  onBuy?(dish: Parts): boolean
  /** The dish already saved with these parts, so that it is not saved twice. A new name then goes to `onRename`. */
  saved?(parts: Parts): Dish | undefined
  onRename?(dish: Dish, name: string): void
  /** HTML for the corner above the plate, such as who will like the dish. */
  corner?(parts: Parts): string
}

/** The named combination the player may already know about. */
const foundSpecial = (p: Parts, { specials }: Known): SpecialId | null => { const s = specialOf(p); return s && specials.includes(s) ? s : null }
/** What a dish is called everywhere in the game: by the player, by the cookbook, or by its parts. Not escaped. */
export const dishName = (d: Composed, known: Known): string => {
  const special = foundSpecial(d, known), words = t.papillote.dishes
  // A Czech preposition never stays alone at the end of a line.
  return cleanName(d.name) ?? (special ? words.special[special] : composedName(d, words)).replace(/ (s|se|a|na|v|ze) /g, ' $1\u00a0')
}
/** The picture everywhere in the game, with a named combination only once found. */
export const dishPicture = (d: Parts, known: Known) => dishArt(d, foundSpecial(d, known))

const HEART = 'M12 21C2 13 1 9 3 5.5C5.5 1.5 10 2.5 12 6C14 2.5 18.5 1.5 21 5.5C23 9 22 13 12 21Z'
const heart = (kind: 'full' | 'maybe' | 'none') => `<svg viewBox="0 0 24 23" class="${kind}"><path d="${HEART}"/>${kind === 'maybe' ? '<text x="12" y="16.5">?</text>' : ''}</svg>`
/** Hearts that are certain, those that may still turn up, and those that cannot. */
export const heartsHtml = ([low, high]: readonly [number, number]) => `<span class="hearts" role="img" aria-label="${low === high ? t.papillote.dishes.heartsLabel(low) : t.papillote.dishes.heartsRange(low, high)}">${
  [1, 2, 3].map(i => heart(i <= low ? 'full' : i <= high ? 'maybe' : 'none')).join('')}</span>`

const partName = (kind: PartKind, id: PartId) => (t.papillote.dishes[kind] as Record<string, string>)[id]
const kindOf = (id: PartId) => PART_KINDS.find(k => (PARTS[k] as readonly string[]).includes(id))!
const FIT = { 1: 'fits', 0: 'neutral', [-1]: 'clashes' } as const
const SIGN = { fits: `<path d="${HEART}"/>`, neutral: '<path d="M4 9H20V14H4Z"/>', clashes: '<path d="M5 2L12 9L19 2L22 5L15 12L22 19L19 22L12 15L5 22L2 19L9 12L2 5Z"/>', untasted: '<text x="12" y="20">?</text>' }

export class ComposeView {
  readonly root = el('compose')
  /** The dish as it is on the screen. */
  dish: Composed
  /** The combination found just now, until something else is chosen. */
  private fresh: SpecialId | null = null

  constructor(private options: ComposeOptions) {
    const first = Object.fromEntries(PART_KINDS.map(k => [k, options.owned?.[k]?.[0] ?? PARTS[k][0]])) as unknown as Parts
    this.dish = { ...first, ...options.dish }
    this.root.addEventListener('click', e => this.act(e.target as HTMLElement))
    this.look()
    this.render()
  }

  /** Draws everything again, for example after the purse has changed elsewhere. */
  render() {
    const { known, onSave } = this.options, w = t.papillote.dishes, own = this.options.saved?.(this.dish), d = own ?? this.dish, facts = estimate(d, known)
    const focused = this.root.contains(document.activeElement) ? this.selector(document.activeElement as HTMLElement) : null
    this.root.innerHTML = `
      <div class="parts">${PART_KINDS.map(k => `<section><h3>${w.kind[k]}</h3><div role="group" aria-label="${w.kind[k]}">${PARTS[k].map(id => this.tile(k, id)).join('')}</div></section>`).join('')}</div>
      <div class="result">
        <div class="top"><button data-do="book">${w.book}<b>${w.bookCount(known.specials.length, SPECIAL_IDS.length)}</b></button><span class="purse">${money(known.coins)}</span>${this.options.corner?.(d) ?? ''}</div>
        <div class="plate ${this.fresh ? 'fresh' : ''}">${img(dishPicture(d, known))}</div>
        <button class="name" data-do="rename" title="${w.rename}"><span>${escapeHtml(dishName(d, known))}<svg viewBox="0 0 24 24" aria-label="${w.rename}"><path d="M3 21L4.5 15L16 3.5Q18 2 20 4Q22 6 20.5 8L9 19.5Z"/></svg></span></button>
        ${this.verdict(facts)}
        <div class="facts">${this.facts(facts)}</div>
        <div class="pairs">${facts.pairs.map(({ a, b, fit }) => {
          const kind = fit === null ? 'untasted' : FIT[fit], text = `${w.pair(partName(kindOf(a), a), partName(kindOf(b), b))}: ${w[kind]}`
          return `<span class="pair ${kind}" role="img" title="${text}" aria-label="${text}">${img(partArt(a))}${img(partArt(b))}<svg viewBox="0 0 24 24">${SIGN[kind]}</svg></span>`
        }).join('')}</div>
        <div class="actions">${this.missing().length ? this.buying() : `${facts.known ? `<span class="done">${w.tasted}</span>` : this.tasting()}${own ? `<span class="done">${t.papillote.menu.already}</span>` : onSave ? `<button class="save" data-do="save">${w.save}</button>` : ''}`}</div>
      </div>`
    if (focused) this.root.querySelector<HTMLElement>(focused)?.focus({ preventScroll: true })
  }

  private selector({ dataset: { do: what, part } }: HTMLElement) { return part ? `[data-part=${part}]` : what ? `[data-do=${what}]` : null }
  private tile(k: PartKind, id: PartId) {
    const w = t.papillote.dishes, owned = this.owns(k, id), price = this.options.onBuy && this.options.prices?.[id]
    return `<button data-do="part" data-kind="${k}" data-part="${id}" aria-pressed="${this.dish[k] === id}" ${owned ? '' : `class="locked" ${price ? '' : 'aria-disabled="true"'} title="${w.locked}"`}>${img(partArt(id))}<small>${partName(k, id)}</small>${
      owned ? '' : price ? `<b class="price">${money(price)}</b>` : '<svg viewBox="0 0 24 24"><path d="M6 10V8A6 6 0 0 1 18 8V10H20V22H4V10ZM9 10H15V8A3 3 0 0 0 9 8Z"/></svg>'}</button>`
  }
  private owns(k: PartKind, id: PartId) { return (this.options.owned?.[k] as readonly PartId[] | undefined)?.includes(id) ?? true }
  private verdict({ harmony, known, pairs }: Estimate) {
    const w = t.papillote.dishes
    const text = this.fresh ? w.found : known ? w.hearts[harmony[0]] : pairs.some(p => p.fit !== null) ? w.partly : w.unknown
    return `<div class="verdict ${this.fresh ? 'fresh' : ''}" aria-live="polite">${heartsHtml(harmony)}<span>${text}</span></div>`
  }
  private facts({ price, cost, seconds, station }: Estimate) {
    const w = t.papillote.dishes, there = this.options.stations?.includes(station) ?? true
    return `<span>${w.price}<b>${price[0] === price[1] ? money(price[0]) : w.range(String(price[0]), money(price[1]))}</b></span><span>${w.cost}<b>${money(cost)}</b></span>
      <span>${w.time}<b>${w.seconds(seconds)}</b></span><span class="${there ? '' : 'missing'}">${there ? w.needs : w.noStation}<b>${w.station[station]}</b></span>`
  }
  private tasting() {
    const w = t.papillote.dishes, price = tastingPrice(this.dish, this.options.known), poor = this.options.known.coins < price
    return `<button class="taste ${poor ? 'poor' : ''}" data-do="taste" ${poor ? `aria-disabled="true" title="${w.noMoney}"` : ''}>${w.taste} ${money(price)}</button>`
  }

  /** Parts on the plate the player would have to buy first. */
  private missing(): PartId[] { return this.options.onBuy ? PART_KINDS.filter(k => !this.owns(k, this.dish[k])).map(k => this.dish[k]) : [] }
  private buying() {
    const ids = this.missing(), price = ids.reduce((sum, id) => sum + (this.options.prices?.[id] ?? 0), 0), poor = this.options.known.coins < price
    return `<button class="buy ${poor ? 'poor' : ''}" data-do="buy" ${poor ? `aria-disabled="true" title="${t.papillote.dishes.noMoney}"` : ''}>${t.papillote.menu.buy(ids.map(id => partName(kindOf(id), id)).join(', '))} ${money(price)}</button>`
  }

  /** Whether what is on the plate completes something the player had all the clues for. */
  private look() {
    this.fresh = discover(this.options.known, this.dish)
    if (this.fresh) this.options.onChange()
  }
  private act(from: HTMLElement) {
    const node = from.closest<HTMLElement>('[data-do]')
    if (!node) return
    unlock()
    const { known, onChange, onSave } = this.options, { kind, part } = node.dataset
    switch (node.dataset.do) {
      case 'part':
        if (!this.owns(kind as PartKind, part as PartId) && !this.options.onBuy) return sound.refused()
        if (this.dish[kind as PartKind] === part) return
        this.dish = { ...this.dish, [kind as PartKind]: part }
        this.look()
        this.fresh ? sound.tierUp() : sound.tap()
        break
      case 'taste': {
        const result = taste(known, this.dish)
        if (!result) return sound.refused()
        this.fresh = result.fresh
        this.fresh ? sound.tierUp() : result.harmony === 1 ? sound.mistake() : sound.served()
        onChange()
        break
      }
      case 'buy':
        if (!this.options.onBuy!(this.dish)) return sound.refused()
        sound.buy()
        break
      case 'rename': return this.rename()
      case 'book': sound.page(); return void openCookbook(known)
      case 'save':
        sound.buy()
        onSave!({ ...this.dish })
        // The name belongs to the dish saved now, not to the next one.
        if (this.options.saved?.(this.dish)) { const { name, ...parts } = this.dish; this.dish = parts }
        break
    }
    this.render()
  }
  private rename() {
    const { name, ...parts } = this.dish, own = this.options.saved?.(parts)
    sound.page()
    openRename(own ?? this.dish, this.options.known, typed => {
      if (own) this.options.onRename?.(own, typed)
      else this.dish = typed ? { ...parts, name: typed } : parts
      sound.tap()
      this.render()
    })
  }
}

/** Asks for the name of a dish. `onDone` gets the new one, empty when the original should come back. Returns what closes it. */
export function openRename({ name, ...parts }: Composed, known: Known, onDone: (name: string) => void) {
  const w = t.papillote.dishes
  const close = openCard(document.getElementById('stage')!, 'compose-name', `<h2>${w.renameTitle}</h2>
    <form><input class="name-input" maxlength="${NAME_LENGTH}" autocomplete="off" spellcheck="false" aria-label="${w.renameTitle}" value="${escapeHtml(cleanName(name) ?? '')}" placeholder="${escapeHtml(dishName(parts, known))}"><p>${w.renameHint}</p>
    <button class="big">${w.renameDone}</button></form>`, () => {})
  const form = document.querySelector<HTMLFormElement>('.compose-name form')!, input = form.querySelector('input')!
  input.focus()
  input.select()
  form.addEventListener('submit', e => {
    e.preventDefault()
    close()
    onDone(cleanName(input.value) ?? '')
  })
  return close
}

/** The named combinations: found ones with what they are made of, the others only as an empty place. Returns what closes it. */
export function openCookbook(known: Known, over = document.getElementById('stage')!) {
  const w = t.papillote.dishes
  return openCard(over, 'compose-book', `<h2>${w.book}<b>${w.bookCount(known.specials.length, SPECIAL_IDS.length)}</b></h2><p>${w.bookAbout}</p><div>${SPECIAL_IDS.map(id => {
    const p = SPECIALS[id]
    return known.specials.includes(id)
      ? `<figure>${img(dishArt(p, id))}<figcaption>${w.special[id]}</figcaption><span>${PART_KINDS.map(k => img(partArt(p[k]))).join('')}</span><small>${money(factsOf(p).price)}</small></figure>`
      : `<figure class="hidden" role="img" aria-label="${w.hidden}"><b>?</b></figure>`
  }).join('')}</div>`, () => {})
}
