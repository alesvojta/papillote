import { newSave, starCount, type Look, type Save } from '../game/save'
import { t } from '../i18n/cs'
import { deleteSlot, exportSave, importSave, loadSlot, SLOTS, storeSlot, type Slot } from '../slots'
import { dishArt, LOOKS, playerArt } from './art'
import { ask, tell } from './dialog'
import { el, escapeHtml, img } from './dom'
import { money } from './money'
import { sound, unlock } from './sound'

/** Choosing a save slot, and dressing the player character. */
export class TitleView {
  readonly root = el('title')
  private editing: { slot: Slot; save: Save; isNew: boolean } | null = null
  private showHow = false

  constructor(private onPlay: (slot: Slot, save: Save) => void) {
    this.root.addEventListener('click', e => this.act(e.target as HTMLElement))
    this.root.addEventListener('change', e => void this.load(e.target as HTMLInputElement))
    this.root.addEventListener('keydown', e => {
      if (e.key === 'Enter' && e.target instanceof HTMLInputElement && e.target.type === 'text') this.saveCharacter()
    })
    this.render()
  }

  destroy() { this.root.remove() }

  private act(from: HTMLElement) {
    const node = from.closest<HTMLElement>('[data-do]')
    if (!node) return
    unlock()
    const slot = Number(node.dataset.slot) as Slot
    const save = slot ? loadSlot(slot) : null
    switch (node.dataset.do) {
      case 'play': if (save) { sound.page(); this.onPlay(slot, save) } return
      case 'new': this.editing = { slot, save: newSave(), isNew: true }; break
      case 'edit': if (save) this.editing = { slot, save, isNew: false }; break
      case 'delete': if (save) void this.remove(slot, save); return
      case 'export': if (save) exportSave(save); return
      case 'cancel': this.editing = null; break
      case 'done': this.saveCharacter(); return
      case 'how': this.showHow = !this.showHow; break
      case 'look': {
        const part = node.dataset.part as keyof Look
        this.keepName()
        this.editing!.save.look[part] = Number(node.dataset.value)
      }
    }
    sound.tap()
    this.render()
  }

  private async remove(slot: Slot, save: Save) {
    sound.tap()
    const title = t.title.deleteTitle(save.name || t.title.slot(slot))
    if (!await ask({ title, text: t.title.deleteText, yes: t.title.delete, danger: true })) return
    deleteSlot(slot)
    this.render()
  }
  private keepName() {
    if (this.editing) this.editing.save.name = this.root.querySelector<HTMLInputElement>('.name-input')!.value.trim()
  }
  private saveCharacter() {
    const e = this.editing!
    this.keepName()
    storeSlot(e.slot, e.save)
    this.editing = null
    sound.page()
    if (e.isNew) this.onPlay(e.slot, e.save)
    else this.render()
  }
  private async load(input: HTMLInputElement) {
    const file = input.files?.[0]
    if (!file) return
    const save = await importSave(file)
    if (save) storeSlot(Number(input.dataset.slot) as Slot, save)
    this.render()
    if (!save) await tell(t.title.badFile, t.title.badFileText)
  }

  private render() {
    this.root.innerHTML = this.editing ? this.editor() : `
      <h1>Undercooked</h1><p>${t.title.tagline}</p>
      <div class="slots">${SLOTS.map(s => this.slot(s)).join('')}</div>
      <button class="plain" data-do="how">${t.title.howTitle}</button>
      ${img(dishArt('cheeseburger'), 'hero')}
      ${this.showHow ? `<div class="overlay" data-do="how"><div class="card">${this.how()}<button class="big" data-do="how">${t.title.gotIt}</button></div></div>` : ''}`
  }
  private how() {
    return `<h2>${t.title.howTitle}</h2><ol>${t.title.how.map(h => `<li>${h}</li>`).join('')}</ol>`
  }
  private slot(slot: Slot): string {
    const save = loadSlot(slot)
    if (!save) {
      return `<div class="slot empty"><button class="new" data-do="new" data-slot="${slot}"><b>+</b>${t.title.newGame}</button>
        <label class="plain">${t.title.fromFile}<input type="file" accept=".json,application/json" data-slot="${slot}" hidden></label></div>`
    }
    const on = `data-slot="${slot}"`
    return `<div class="slot"><h2>${escapeHtml(save.name || t.title.slot(slot))}</h2>
      ${img(playerArt(save.look))}
      <div class="facts"><span>${money(save.coins)}</span><span>${starCount(save)} ★</span><span>${t.break.shift(save.shifts + 1)}</span></div>
      <button class="big" data-do="play" ${on}>${t.title.play}</button>
      <div class="tools"><button data-do="edit" ${on}>${t.title.edit}</button><button data-do="export" ${on}>${t.title.export}</button><button data-do="delete" ${on}>${t.title.delete}</button></div></div>`
  }
  private editor(): string {
    const { save, isNew } = this.editing!
    const row = (part: keyof Look, label: string) => `<div class="choice"><span>${label}</span>${LOOKS[part].map((c, i) => `
      <button class="${save.look[part] === i ? 'chosen' : ''} ${part === 'cut' ? 'word' : ''}" data-do="look" data-part="${part}" data-value="${i}"
        aria-label="${label} ${i + 1}" style="${part === 'cut' ? '' : `background:${c}`}">${part === 'cut' ? t.title.cuts[i] : ''}</button>`).join('')}</div>`
    return `<div class="card editor"><div class="preview">${img(playerArt(save.look))}</div>
      <div><h2>${t.title.who}</h2>
        <input class="name-input" type="text" maxlength="14" placeholder="${t.title.name}" aria-label="${t.title.name}" value="${escapeHtml(save.name)}">
        ${row('skin', t.title.skin)}${row('hair', t.title.hair)}${row('cut', t.title.cut)}${row('scarf', t.title.scarf)}${row('shirt', t.title.shirt)}
        <div class="actions"><button class="plain" data-do="cancel">${t.title.cancel}</button>
        <button class="big" data-do="done">${isNew ? t.title.start : t.title.done}</button></div></div>
      ${isNew ? `<div class="how">${this.how()}</div>` : ''}</div>`
  }
}
