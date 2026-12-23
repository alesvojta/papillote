/**
 * Development page for the bistro until the game itself leads there. It plays with the real saved
 * games of this browser; the published game does not contain it.
 */
import '@fontsource/patrick-hand/latin-400.css'
import '@fontsource/patrick-hand/latin-ext-400.css'
import '../style.css'
import './bistro.css'
import { newSave, openBistro, type Look } from '../game/save'
import { SLOTS, solo, type Slot } from '../slots'
import { grainArt } from '../ui/art'
import { el, escapeHtml, img } from '../ui/dom'
import { money } from '../ui/money'
import { grownBistro, newBistro, type BistroSave } from './save'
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

let view: BistroView | null = null
function play(bistro: BistroSave, look: Look, onDone: () => void) {
  view = new BistroView(bistro, look, () => { onDone(); start() }, start)
  screen.append(view.root)
}
/** Stored only after the shift, so leaving or reloading loses just that one. */
function playSaved(slot: Slot) {
  const save = solo.load(slot)!
  play(openBistro(save), save.look, () => solo.store(slot, save))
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
    if (slot) playSaved(Number(slot) as Slot)
    else play(setup === 'grown' ? grownBistro() : newBistro(), newSave().look, () => {})
  })
  screen.append(node)
}
start()

let last = performance.now()
requestAnimationFrame(function loop(now) {
  requestAnimationFrame(loop)
  const dt = Math.min(0.1, (now - last) / 1000)
  last = now
  view?.frame(dt)
})
