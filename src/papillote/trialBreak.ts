/** The trial page of the break. It keeps a saved game under a key of its own, so the player's games stay as they are. */
import '@fontsource/patrick-hand/latin-400.css'
import '@fontsource/patrick-hand/latin-ext-400.css'
import '../style.css'
import './break.css'
import './build.css'
import './compose.css'
import './menu.css'
import './reputation.css'
import './staff.css'
import { goTo, newSave, openBistro, openPapillote, openSushi, parseSave, type Save } from '../game/save'
import { language } from '../i18n'
import { music } from '../music/player'
import { grainArt } from '../ui/art'
import { ask, tell } from '../ui/dialog'
import { el, img } from '../ui/dom'
import { openShop } from '../ui/shop'
import { PapilloteBreakView, type Part, type Parts } from './breakView'
import { roomPart } from './buildView'
import { composePart, menuPart } from './menuView'
import { bookShift, grownPapillote, GUIDE_STEPS } from './save'
import { staffPart } from './staffView'
import type { ShiftResult } from './types'

const KEY = 'undercooked.trial.papillote'

const en = {
  fresh: 'Start again', grown: 'A grown restaurant', coins: '+1000 coins', sure: 'Replace the trial game?', sureText: 'Only the saved game of this trial page is replaced.', yes: 'Replace',
  shift: 'The shift is not here yet', booked: 'A made-up result was booked instead: takings 240, ingredients 90.', title: 'This only works in the game', titleText: 'The trial page has nothing but the break in Papillote.',
}
const cs: typeof en = {
  fresh: 'Začít znovu', grown: 'Rozjetá restaurace', coins: '+1000 mincí', sure: 'Nahradit zkušební hru?', sureText: 'Nahradí se jen uložená hra téhle zkušební stránky.', yes: 'Nahradit',
  shift: 'Směna tu ještě není', booked: 'Místo ní se zapsal vymyšlený výsledek: tržba 240, suroviny 90.', title: 'Tohle funguje jen ve hře', titleText: 'Zkušební stránka má jen přestávku v podniku Papillote.',
}
const words = () => (language === 'cs' ? cs : en)
const SAMPLE: ShiftResult = { earned: 240, spent: 90, served: 9, lost: 1, practice: { walk: 210, cook: 6, table: 11 } }

const stage = document.getElementById('stage')!, screen = el('screen'), frame = document.getElementById('app')!
stage.append(screen, el('grain', img(grainArt())))
function fit() {
  const { clientWidth: w, clientHeight: h } = frame, scale = Math.min(w / 1280, h / 720)
  stage.style.transform = `translate(${(w - 1280 * scale) / 2}px, ${(h - 720 * scale) / 2}px) scale(${scale})`
}
new ResizeObserver(fit).observe(frame)
fit()

function fresh(grown = false): Save {
  const s = newSave()
  openBistro(s)
  openSushi(s)
  const own = openPapillote(s)!
  own.guide = [...GUIDE_STEPS]
  if (grown) Object.assign(own, grownPapillote(), { coins: 2000, shifts: 40 })
  goTo(s, 'papillote')
  return s
}
const stored = parseSave(localStorage.getItem(KEY))
let save = stored?.papillote ? stored : fresh()
save.venue = 'papillote'
const store = () => localStorage.setItem(KEY, JSON.stringify(save))

async function replace(grown: boolean) {
  const w = words()
  if (!await ask({ title: w.sure, text: w.sureText, yes: w.yes })) return
  save = fresh(grown)
  store()
  show()
}
/** The room as in the game, with a corner to start the trial over. */
const room: Part = (host, context) => {
  const w = words(), leave = roomPart(host, context), s = context.save
  const node = el('trial', `<button data-grown="">${w.fresh}</button><button data-grown="yes">${w.grown}</button><button data-coins="">${w.coins}</button>`)
  node.addEventListener('click', e => {
    const { grown, coins } = (e.target as HTMLElement).closest('button')?.dataset ?? {}
    if (grown !== undefined) void replace(!!grown)
    if (coins !== undefined) { s.coins += 1000; context.changed() }
  })
  host.parentElement!.querySelector('.trial')?.remove()
  host.parentElement!.append(node)
  return () => { leave?.(); node.remove() }
}
const parts: Parts = { room, menu: menuPart, compose: composePart, staff: staffPart }

let view: PapilloteBreakView | null = null
function show() {
  view?.destroy()
  music.play(save.papillote!.playing, 'break')
  view = new PapilloteBreakView(save, store, async () => {
    const w = words()
    bookShift(save.papillote!, SAMPLE)
    store()
    show()
    await tell(w.shift, w.booked)
  }, () => void tell(words().title, words().titleText), (which, over, redraw) => openShop(which, over, save, {
    store, onClose: redraw,
    // Other venues are not on this page.
    onMove: () => { save.venue = 'papillote'; store(); show(); void tell(words().title, words().titleText) },
  }), parts)
  screen.append(view.root)
}
show()
