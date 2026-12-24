import { RECIPES, TIER, type ItemId, type RecipeId } from '../game/content'
import { portions } from '../game/save'
import { toCook, type ShiftSource, type TableItem, type TableSession } from '../game/shift'
import { t } from '../i18n'
import { dishArt, itemArt } from './art'
import { el, img, Keyed, place } from './dom'

/** The open cookbook: recipe on the left page, ingredients laid out on the right. */
export class BookView {
  readonly root = el('book-layer')
  /** The dish on the page; the object itself may be replaced by an update from the other player. */
  private session: number | undefined
  private choosing = false
  private items: Keyed<TableItem> | null = null
  private bar: HTMLElement | null = null
  private list: HTMLElement | null = null
  private listState = ''

  constructor(private shift: ShiftSource, private who = 0) {}

  update() {
    const { table, choosing } = this.shift.players[this.who]
    if (table?.id !== this.session || choosing !== this.choosing) {
      this.session = table?.id
      this.choosing = choosing
      this.root.innerHTML = ''
      this.root.classList.toggle('open', !!table || choosing)
      if (table) this.openRecipe(table)
      else if (choosing) this.openChooser()
    }
    if (table) this.updateRecipe(table)
    else if (choosing) this.updateChooser()
  }

  shake(itemId: number) {
    const node = this.root.querySelector(`[data-item="${itemId}"] img`)
    node?.animate(
      [{ transform: 'translateX(0)' }, { transform: 'translateX(-9px)' }, { transform: 'translateX(9px)' }, { transform: 'translateX(0)' }],
      { duration: 220 },
    )
    this.bar?.parentElement?.animate([{ background: '#c9604b' }, { background: '#e0cfae' }], { duration: 400 })
  }

  private openRecipe(s: TableSession) {
    const rule = TIER[s.tier]
    const book = el('book', `
      <div class="page left">
        <h2>${t.recipe[s.recipe]}</h2>
        <p class="rule ${rule.ordered ? 'strict' : ''}">${'★'.repeat(s.tier)} ${rule.ordered ? t.shift.inOrder : t.shift.anyOrder}</p>
        <div class="steps ${RECIPES[s.recipe].steps.length > 6 ? 'many' : ''}"></div>
        ${rule.hint ? '' : `<button class="peek" data-do="peek">${t.shift.peek}<small>${t.shift.peekCost}</small></button>`}
      </div>
      <div class="page right"><div class="items"></div><div class="bar time"><i></i></div></div>
      <button class="round close" data-do="leave" aria-label="✕">✕</button>`)
    this.root.append(book)
    this.bar = book.querySelector('.time i')
    this.list = book.querySelector('.steps')
    this.listState = ''
    this.items = new Keyed<TableItem>(
      book.querySelector('.items')!,
      i => i.id,
      i => {
        const node = el('item', img(itemArt(i.item)), 'button')
        node.dataset.do = 'pick'
        node.dataset.item = String(i.id)
        node.setAttribute('aria-label', t.item[i.item])
        return node
      },
      (node, i) => {
        const wobble = (i.id * 47) % 24 - 12
        place(node, 6 + (i.slot % 5) * 113 + wobble / 2, 14 + Math.floor(i.slot / 5) * 112 - wobble / 2, `rotate(${wobble}deg)`)
        node.classList.toggle('picked', i.picked)
      },
    )
  }

  private updateRecipe(s: TableSession) {
    this.items!.sync(s.items)
    const left = Math.max(0, s.time / s.maxTime)
    this.bar!.style.transform = `scaleX(${left})`
    this.bar!.classList.toggle('low', left < 0.3)

    const open = TIER[s.tier].hint || s.peekLeft > 0
    const state = `${open}${s.picked.join()}`
    if (state === this.listState) return
    this.listState = state
    const steps = RECIPES[s.recipe].steps
    const ordered = TIER[s.tier].ordered
    const row = (i: number, item: ItemId | undefined, done: boolean) => `
      <div class="step ${done ? 'done' : ''}">
        ${ordered ? `<b>${i + 1}.</b>` : ''}${item ? img(itemArt(item)) + `<span>${t.item[item]}</span>` : '<span class="unknown">?</span>'}
      </div>`
    this.list!.innerHTML = open
      ? steps.map((item, i) => row(i, item, s.picked.includes(item))).join('')
      : steps.map((_, i) => row(i, s.picked[i], i < s.picked.length)).join('')
  }

  private openChooser() {
    const cards = this.shift.menu.map(r => `<button class="dish-card" data-do="cook" data-recipe="${r}">
        ${img(dishArt(r))}<b>${t.recipe[r]}</b><small></small><i class="badge" hidden></i></button>`)
    this.root.append(el('book chooser', `<div class="page wide"><h2>${t.shift.what}</h2><div class="dishes">${cards.join('')}</div></div>
      <button class="round close" data-do="leave" aria-label="✕">✕</button>`))
  }

  /** Orders keep coming, and cooks take them over and use up stock while the chooser is open. Cards stay in place so that a tap is not lost. */
  private updateChooser() {
    for (const card of this.root.querySelectorAll<HTMLElement>('.dish-card')) {
      const recipe = card.dataset.recipe as RecipeId
      const waiting = toCook(this.shift, recipe)
      const badge = card.querySelector<HTMLElement>('.badge')!, stock = card.querySelector('small')!
      const count = String(waiting), left = t.break.portions(portions(this.shift.save, recipe))
      if (badge.textContent !== count) { badge.textContent = count; badge.hidden = !waiting }
      if (stock.textContent !== left) stock.textContent = left
    }
  }
}
