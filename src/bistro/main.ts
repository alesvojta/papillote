/**
 * Development page for the bistro until the game itself leads there. It plays with the real saved
 * games of this browser; the published game does not contain it.
 */
import '@fontsource/patrick-hand/latin-400.css'
import '@fontsource/patrick-hand/latin-ext-400.css'
import '../style.css'
import './bistro.css'
import { newSave, openBistro, type Save } from '../game/save'
import { SLOTS, solo, type Slot } from '../slots'
import { grainArt } from '../ui/art'
import { el, escapeHtml, img } from '../ui/dom'
import { money } from '../ui/money'
import { grownBistro, newBistro, type BistroSave } from './save'
import { BistroBreakView } from './breakView'
import { BISTRO_STOCK_IDS } from './content'
import { BistroView } from './view'

const stage = document.getElementById('stage')!, frame = document.getElementById('app')!
const screen = el('screen')
stage.append(screen, el('grain', img(grainArt())))
function fit() {
  const { clientWidth: w, clientHeight: h } = frame, scale = Math.min(w / 1280, h / 720)
  stage.style.transform = `translate(${(w - 1280 * scale) / 2}px, ${(h - 720 * scale) / 2}px) scale(${scale})`
}
new ResizeObserver(fit).observe(frame)
fit()

let view: BistroView | BistroBreakView | null = null
function show(next: NonNullable<typeof view>) {
  view?.destroy()
  view = next
  screen.append(view.root)
}
function showBreak(slot: Slot, save: Save) {
  const bistro = openBistro(save), store = () => solo.store(slot, save)
  show(new BistroBreakView(bistro, save.look, store, () => {
    // Stored only after the shift, so a reload simply returns to the break before it.
    show(new BistroView(bistro, save.look, () => { store(); showBreak(slot, save) }))
  }, start))
}
/** Just one shift with plenty of everything, for trying out the pace. */
function tryOut(bistro: BistroSave) {
  for (const i of BISTRO_STOCK_IDS) bistro.stock[i] = 50
  show(new BistroView(bistro, newSave().look, start))
}
function start() {
  view?.destroy()
  view = null
  const node = el('bistro-start', `<div class="card"><h1>U Reného</h1><ol>
      <li><b>Klikni na jídlo</b> na lístku a zabal suroviny do papíru. Můžeš naklikat víc jídel za sebou.</li>
      <li>Balíček se peče sám. Až se nafoukne, <b>vyndej ho z trouby</b>, jinak vyschne.</li>
      <li><b>Zazvoň na Reného</b> (nebo stiskni mezerník). Jen on nosí talíře.</li>
      <li><b>Zlatý lístek platí o 30 % víc</b>, když celý stůl dostane jídlo naráz. Kuře se peče nejdéle, začni jím.</li>
      <li>Nestíháš? Klikni na talíř a René odnese stolu <b>aspoň část</b>. Hosty to uklidní, bonus ale propadne.</li></ol>
    <div class="setups">${SLOTS.map(slot => {
      const save = solo.load(slot), b = save?.bistro
      return save ? `<button class="big" data-slot="${slot}">${escapeHtml(save.name || `Pozice ${slot}`)}<small>${b ? `${money(b.coins)}, směna ${b.shifts + 1}` : 'otevřít bistro'}</small></button>` : ''
    }).join('')}</div>
    <p>Nanečisto, nic se neuloží:</p>
    <div class="setups"><button class="big" data-setup="start">Začátky<small>2 stoly, 2 jídla</small></button>
      <button class="big" data-setup="grown">Rozjeté bistro<small>3 stoly, 3 jídla a dezert</small></button></div></div>`)
  node.addEventListener('click', e => {
    const button = (e.target as HTMLElement).closest<HTMLElement>('.setups button')
    if (!button) return
    node.remove()
    const { slot, setup } = button.dataset
    if (slot) showBreak(Number(slot) as Slot, solo.load(Number(slot) as Slot)!)
    else tryOut(setup === 'grown' ? grownBistro() : newBistro())
  })
  screen.append(node)
}
start()

let last = performance.now()
requestAnimationFrame(function loop(now) {
  requestAnimationFrame(loop)
  const dt = Math.min(0.1, (now - last) / 1000)
  last = now
  if (view instanceof BistroView) view.frame(dt)
})
