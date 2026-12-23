import { newSave, starCount, type Bistro, type Look, type Save, type Venue } from '../game/save'
import { language, setLanguage, t } from '../i18n'
import { LANGUAGES, type Language } from '../i18n/language'
import { readCode } from '../net/pairing'
import type { Person } from '../net/protocol'
import { found, readPerson, type Shared } from '../net/shared'
import { exportGame, freeSlot, shared, slotOf, SLOTS, solo, type Slot } from '../slots'
import { dishArt, LOOKS, playerArt } from './art'
import { ask, tell } from './dialog'
import { el, escapeHtml, img } from './dom'
import { money } from './money'
import { nameOf } from './names'
import { sound, unlock } from './sound'

export interface TitleActions {
  play(slot: Slot, save: Save): void
  playShared(slot: Slot, game: Shared): void
  /** Waits for the other player; a new restaurant is stored once they come. */
  invite(slot: Slot, game: Shared): void
  join(code: string, me: Person): void
}
/** The player character being dressed, and what for. */
type Editing = Person & ({ goal: 'new' | 'edit' | 'found' | 'editShared'; slot: Slot } | { goal: 'join'; code: string })

/** Remembered, so leaving a shared restaurant leads back to it. */
let forTwo = false

/** Choosing a saved game, and dressing the player character. */
export class TitleView {
  readonly root = el('title')
  private editing: Editing | null = null
  private showHow = false

  constructor(private actions: TitleActions) {
    this.root.addEventListener('click', e => this.act(e.target as HTMLElement))
    this.root.addEventListener('change', e => { if ((e.target as HTMLInputElement).type === 'file') void this.load(e.target as HTMLInputElement) })
    this.root.addEventListener('keydown', e => {
      if (e.key === 'Enter' && e.target instanceof HTMLInputElement && e.target.type === 'text') this.finish()
    })
    addEventListener('hashchange', this.onLink)
    if (!this.onLink()) this.render()
  }

  destroy() {
    removeEventListener('hashchange', this.onLink)
    this.root.remove()
  }

  /** An invitation came as a link. */
  private onLink = (): boolean => {
    const code = location.hash && readCode(location.hash)
    if (!code) return false
    // Used up, so a reload does not ask again.
    history.replaceState(null, '', location.pathname + location.search)
    forTwo = true
    this.editing = { goal: 'join', code, ...this.me(true) }
    this.render()
    return true
  }
  /** The look from the first game for one; without any, the two players should at least differ. */
  private me(joining = false): Person {
    const save = SLOTS.map(solo.load).find(s => s)
    return save ? { name: save.name, look: { ...save.look } }
      : { name: '', look: joining ? { skin: 1, hair: 2, cut: 1, scarf: 3, shirt: 1 } : newSave().look }
  }

  private act(from: HTMLElement) {
    const node = from.closest<HTMLElement>('[data-do]')
    if (!node) return
    unlock()
    const slot = Number(node.dataset.slot) as Slot
    const save = slot && !forTwo ? solo.load(slot) : null, game = slot && forTwo ? shared.load(slot) : null
    switch (node.dataset.do) {
      case 'play':
        sound.page()
        if (save) this.actions.play(slot, save)
        if (game) this.actions.playShared(slot, game)
        return
      case 'one': case 'two': forTwo = node.dataset.do === 'two'; break
      case 'new': this.editing = { goal: 'new', slot, name: '', look: newSave().look }; break
      case 'found': this.editing = { goal: 'found', slot, ...this.me() }; break
      case 'join': this.editing = { goal: 'join', code: '', ...this.me(true) }; break
      case 'edit':
        if (save) this.editing = { goal: 'edit', slot, name: save.name, look: save.look }
        if (game) this.editing = { goal: 'editShared', slot, ...game.people[game.seat] }
        break
      case 'delete': void this.remove(slot); return
      case 'export': if (save ?? game) exportGame((save ?? game)!, game ? t.pair.fileName : 'papillote'); return
      case 'cancel': this.editing = null; break
      case 'done': this.finish(); return
      case 'language': this.keepTexts(); setLanguage(node.dataset.language as Language); break
      case 'how': this.showHow = !this.showHow; break
      case 'look': {
        const part = node.dataset.part as keyof Look
        this.keepTexts()
        this.editing!.look[part] = Number(node.dataset.value)
      }
    }
    sound.tap()
    this.render()
  }

  private async remove(slot: Slot) {
    const save = solo.load(slot), game = shared.load(slot), two = forTwo
    sound.tap()
    const [title, text] = two ? [t.pair.deleteTitle(this.names(game!)), t.pair.deleteText] : [t.title.deleteTitle(save!.name || t.title.slot(slot)), t.title.deleteText]
    if (!await ask({ title, text, yes: t.title.delete, danger: true })) return
    ;(two ? shared : solo).remove(slot)
    this.render()
  }
  private keepTexts() {
    const e = this.editing
    if (!e) return
    e.name = this.root.querySelector<HTMLInputElement>('.name-input')!.value.trim()
    if (e.goal === 'join') e.code = this.root.querySelector<HTMLInputElement>('.code-input')!.value
  }
  private finish() {
    this.keepTexts()
    const e = this.editing!, { name, look } = e
    if (e.goal === 'join') {
      const code = readCode(e.code)
      if (!code) {
        sound.refused()
        return this.root.querySelector<HTMLInputElement>('.code-input')!.focus()
      }
      sound.page()
      return this.actions.join(code, readPerson({ name, look }))
    }
    this.editing = null
    sound.page()
    if (e.goal === 'found') return this.actions.invite(e.slot, found({ name, look }))
    if (e.goal === 'editShared') {
      const game = shared.load(e.slot)!
      game.people[game.seat] = readPerson({ name, look })
      shared.store(e.slot, game)
    } else {
      const save = e.goal === 'new' ? newSave() : solo.load(e.slot)!
      Object.assign(save, { name, look })
      solo.store(e.slot, save)
      if (e.goal === 'new') return this.actions.play(e.slot, save)
    }
    this.render()
  }
  private async load(input: HTMLInputElement) {
    const file = input.files?.[0]
    if (!file) return
    const text = await file.text(), slot = Number(input.dataset.slot) as Slot
    const save = solo.parse(text), game = shared.parse(text)
    // The file itself says which kind of game it holds.
    const free = save && (forTwo ? SLOTS.find(s => !solo.load(s)) : slot)
    const known = game && slotOf(game.id, game.seat), place = game && (forTwo ? slot : freeSlot())
    if (save && free) { solo.store(free, save); forTwo = false }
    else if (game && !known && place) { shared.store(place, game); forTwo = true }
    this.render()
    if (known) await tell(t.pair.exists, t.pair.existsText)
    else if (!save && !game) await tell(t.title.badFile, t.title.badFileText)
    else if (save && !free) await tell(t.pair.full, t.pair.fullSolo)
    else if (game && !place) await tell(t.pair.full, t.pair.fullText)
  }

  private render() {
    this.root.innerHTML = this.languages() + (this.editing ? this.editor(this.editing) : `
      <h1>Papillote</h1><p>${t.title.tagline}</p>
      <div class="kinds"><button data-do="one" aria-pressed="${!forTwo}">${t.pair.solo}</button><button data-do="two" aria-pressed="${forTwo}">${t.pair.duo}</button></div>
      <div class="slots">${SLOTS.map(s => forTwo ? this.sharedSlot(s) : this.slot(s)).join('')}</div>
      <button class="plain" data-do="how">${t.title.howTitle}</button>
      ${img(dishArt('cheeseburger'), 'hero')}
      ${this.showHow ? `<div class="overlay" data-do="how"><div class="card">${this.how(t.title.how)}<button class="big" data-do="how">${t.title.gotIt}</button></div></div>` : ''}`)
  }
  private languages() {
    return `<div class="languages" role="group" aria-label="${t.title.language}">${Object.entries(LANGUAGES).map(([id, name]) =>
      `<button data-do="language" data-language="${id}" lang="${id}" aria-pressed="${id === language}">${name}</button>`).join('')}</div>`
  }
  private how(lines: string[]) {
    return `<h2>${t.title.howTitle}</h2><ol>${lines.map(h => `<li>${h}</li>`).join('')}</ol>`
  }
  private fromFile(slot: Slot) {
    return `<label class="plain">${t.title.fromFile}<input type="file" accept=".json,application/json" data-slot="${slot}" hidden></label>`
  }
  private slot(slot: Slot): string {
    const save = solo.load(slot)
    if (!save) return `<div class="slot empty"><button class="new" data-do="new" data-slot="${slot}"><b>+</b>${t.title.newGame}</button>${this.fromFile(slot)}</div>`
    return this.game(slot, save.name || t.title.slot(slot), img(playerArt(save.look)), save)
  }
  private sharedSlot(slot: Slot): string {
    const game = shared.load(slot)
    if (!game) {
      return `<div class="slot empty"><button class="new" data-do="found" data-slot="${slot}"><b>+</b>${t.pair.found}</button>
        <button class="join" data-do="join" data-slot="${slot}">${t.pair.join}</button>${this.fromFile(slot)}</div>`
    }
    return this.game(slot, this.names(game), `<div class="couple">${game.people.map(p => img(playerArt(p.look))).join('')}</div>`, game.save)
  }
  private names({ people }: Shared) { return t.pair.names(nameOf(people, 0), nameOf(people, 1)) }
  private game(slot: Slot, name: string, picture: string, save: Save): string {
    const on = `data-slot="${slot}"`
    return `<div class="slot"><h2 class="${name.length > 16 ? 'long' : ''}">${escapeHtml(name)}</h2>
      ${picture}
      ${save.bistro ? this.places(save, save.bistro) : `<div class="facts"><span>${money(save.coins)}</span><span>${starCount(save)} ★</span><span>${t.break.shift(save.shifts + 1)}</span></div>`}
      <button class="big" data-do="play" ${on}>${t.title.play}</button>
      <div class="tools"><button data-do="edit" ${on}>${t.title.edit}</button><button data-do="export" ${on}>${t.title.export}</button><button data-do="delete" ${on}>${t.title.delete}</button></div></div>`
  }
  /** Each venue with its own purse; the marked one is where the game goes on. */
  private places(save: Save, bistro: Bistro): string {
    const row = (venue: Venue, at: { coins: number; shifts: number }) => `<div class="${save.venue === venue ? 'here' : ''}"><b>${t.street[venue]}</b><span>${money(at.coins)}</span><span>${t.break.shift(at.shifts + 1)}</span></div>`
    return `<div class="places">${row('burgers', save)}${row('bistro', bistro)}</div>`
  }
  private editor(e: Editing): string {
    const row = (part: keyof Look, label: string) => `<div class="choice"><span>${label}</span>${LOOKS[part].map((c, i) => `
      <button class="${e.look[part] === i ? 'chosen' : ''} ${part === 'cut' ? 'word' : ''}" data-do="look" data-part="${part}" data-value="${i}"
        aria-label="${label} ${i + 1}" style="${part === 'cut' ? '' : `background:${c}`}">${part === 'cut' ? t.title.cuts[i] : ''}</button>`).join('')}</div>`
    const done = { new: t.title.start, edit: t.title.done, editShared: t.title.done, found: t.pair.invite, join: t.pair.connect }[e.goal]
    const side = e.goal === 'new' ? this.how(t.title.how) : e.goal === 'found' ? this.how(t.pair.how)
      : e.goal === 'join' ? `<h2>${t.pair.codeTitle}</h2><input class="code-input" type="text" maxlength="4" placeholder="${t.pair.code}" aria-label="${t.pair.code}"
        value="${escapeHtml(e.code)}" autocapitalize="characters" autocomplete="off" spellcheck="false"><p>${t.pair.codeText}</p>` : ''
    return `<div class="card editor"><div class="preview">${img(playerArt(e.look))}</div>
      <div><h2>${t.title.who}</h2>
        <input class="name-input" type="text" maxlength="14" placeholder="${t.title.name}" aria-label="${t.title.name}" value="${escapeHtml(e.name)}">
        ${row('skin', t.title.skin)}${row('hair', t.title.hair)}${row('cut', t.title.cut)}${row('scarf', t.title.scarf)}${row('shirt', t.title.shirt)}
        <div class="actions"><button class="plain" data-do="cancel">${t.title.cancel}</button>
        <button class="big" data-do="done">${done}</button></div></div>
      ${side ? `<div class="how">${side}</div>` : ''}</div>`
  }
}
