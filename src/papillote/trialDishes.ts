/** The trial page for composing dishes. What it remembers is kept under a key of its own, away from the player's games. */
import '@fontsource/patrick-hand/latin-400.css'
import '@fontsource/patrick-hand/latin-ext-400.css'
import '../style.css'
import './compose.css'
import { language, setLanguage } from '../i18n'
import { grainArt } from '../ui/art'
import { ask } from '../ui/dialog'
import { el, escapeHtml, img } from '../ui/dom'
import { sound, unlock } from '../ui/sound'
import { ComposeView, dishName, dishPicture, heartsHtml, type Composed } from './composeView'
import { estimate, PAIR_KEYS, partsKey, PARTS, SPECIAL_IDS, type Known } from './dishes'
import type { StationKind } from './types'

const KEY = 'undercooked.trial.dishes'
const en = {
  title: 'Composing dishes, a trial', language: 'Česky', coins: '+100 coins', all: 'Uncover everything', again: 'Start again', start: 'Parts from the start', every: 'All parts',
  saved: 'Your dishes', none: 'The dishes you save will appear here. Tap one to change it.', sure: 'Start again?', sureText: 'Everything found and composed on this trial page will be gone.', yes: 'Start again', new: 'New dish',
}
const cs: typeof en = {
  title: 'Skládání jídel na zkoušku', language: 'English', coins: '+100 mincí', all: 'Odhalit vše', again: 'Začít znovu', start: 'Díly ze začátku', every: 'Všechny díly',
  saved: 'Tvoje jídla', none: 'Tady budou jídla, která uložíš. Klepnutím je upravíš.', sure: 'Začít znovu?', sureText: 'Zmizí všechno, co je na téhle zkušební stránce objevené a složené.', yes: 'Začít znovu', new: 'Nové jídlo',
}
interface Trial extends Known { coins: number; dishes: Composed[]; few: boolean }
const fresh = (): Trial => ({ coins: 200, tasted: [], specials: [], dishes: [], few: false })
let trial = { ...fresh(), ...JSON.parse(localStorage.getItem(KEY) ?? '{}') as Partial<Trial> }
const store = () => localStorage.setItem(KEY, JSON.stringify(trial))

const stage = document.getElementById('stage')!, screen = el('screen trial-dishes'), frame = document.getElementById('app')!
stage.append(screen, el('grain', img(grainArt())))
function fit() {
  const { clientWidth: w, clientHeight: h } = frame, scale = Math.min(w / 1280, h / 720)
  stage.style.transform = `translate(${(w - 1280 * scale) / 2}px, ${(h - 720 * scale) / 2}px) scale(${scale})`
}
new ResizeObserver(fit).observe(frame)
fit()

/** Which of the saved dishes is being changed. */
let editing: number | null = null
let view: ComposeView | null = null
/** What the first shift has. */
const FEW = { main: ['chicken', 'zucchini'], method: PARTS.method, side: ['potato', 'salad'], seasoning: ['butter', 'lemon'] } as const
const FEW_STATIONS: StationKind[] = ['stove', 'board']

/** `dish` puts another one on the plate; without it the one being composed stays. */
function show(dish: Composed | undefined = view?.dish) {
  const w = language === 'cs' ? cs : en, owned = trial.few ? FEW : undefined
  const fits = dish && (!owned || (owned.main as readonly string[]).includes(dish.main) && (owned.side as readonly string[]).includes(dish.side) && (owned.seasoning as readonly string[]).includes(dish.seasoning))
  document.title = `Papillote: ${w.title}`
  screen.innerHTML = `<header><h1>${w.title}</h1><button data-act="few">${trial.few ? w.every : w.start}</button><button data-act="coins">${w.coins}</button><button data-act="all">${w.all}</button><button data-act="again">${w.again}</button><button data-act="language">${w.language}</button></header>
    <main></main><aside><h2>${w.saved}</h2><div>${trial.dishes.map((d, i) => `<button data-act="edit" data-index="${i}" aria-pressed="${i === editing}">${img(dishPicture(d, trial))}<span>${escapeHtml(dishName(d, trial))}</span>${heartsHtml(estimate(d, trial).harmony)}</button>`).join('') || `<p>${w.none}</p>`}</div></aside>`
  view = new ComposeView({
    known: trial, owned, stations: trial.few ? FEW_STATIONS : undefined, dish: fits ? dish : undefined, onChange: () => { store(); refresh() },
    onSave(saved) {
      const at = editing ?? trial.dishes.findIndex(d => partsKey(d) === partsKey(saved))
      if (at >= 0) trial.dishes[at] = saved
      else trial.dishes.unshift(saved)
      trial.dishes.length = Math.min(trial.dishes.length, 24)
      editing = null
      store()
      show(saved)
    },
  })
  screen.querySelector('main')!.append(view.root)
}
/** A combination found just now also changes the name and the picture of dishes saved before. */
function refresh() {
  for (const [i, node] of screen.querySelectorAll('aside button').entries()) {
    const d = trial.dishes[i]
    node.innerHTML = `${img(dishPicture(d, trial))}<span>${escapeHtml(dishName(d, trial))}</span>${heartsHtml(estimate(d, trial).harmony)}`
  }
}
screen.addEventListener('click', async e => {
  const node = (e.target as HTMLElement).closest<HTMLElement>('[data-act]')
  if (!node) return
  unlock()
  sound.tap()
  switch (node.dataset.act) {
    case 'few': trial.few = !trial.few; editing = null; break
    case 'coins': trial.coins += 100; break
    case 'all': trial.tasted = [...PAIR_KEYS]; trial.specials = [...SPECIAL_IDS]; break
    case 'language': setLanguage(language === 'cs' ? 'en' : 'cs'); break
    case 'edit': editing = Number(node.dataset.index); return show(trial.dishes[editing])
    case 'again': {
      const w = language === 'cs' ? cs : en
      if (!await ask({ title: w.sure, text: w.sureText, yes: w.yes, danger: true })) return
      trial = fresh()
      editing = null
      view = null
    }
  }
  store()
  show()
})
show()
