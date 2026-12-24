/** The trial page of the sushi bar, only on the dev server at /sushi.html. Plays a saved game, or a shift that changes nothing. */
import '@fontsource/patrick-hand/latin-400.css'
import '@fontsource/patrick-hand/latin-ext-400.css'
import '../style.css'
import '../bistro/bistro.css'
import './sushi.css'
import { newSave, nextRecord, openSushi, type Save } from '../game/save'
import { t } from '../i18n'
import { music } from '../music/player'
import { grainArt } from '../ui/art'
import { SLOTS, solo, type Slot } from '../slots'
import { el, escapeHtml, img } from '../ui/dom'
import { money } from '../ui/money'
import { closeSettings } from '../ui/settings'
import { unlock } from '../ui/sound'
import { SushiBreakView } from './breakView'
import { grownSushi, newSushi } from './save'
import { SushiView } from './view'

const stage = document.getElementById('stage')!, frame = document.getElementById('app')!
const screen = el('screen')
stage.append(screen, el('grain', img(grainArt())))
function fit() {
  const { clientWidth: w, clientHeight: h } = frame, scale = Math.min(w / 1280, h / 720)
  stage.style.transform = `translate(${(w - 1280 * scale) / 2}px, ${(h - 720 * scale) / 2}px) scale(${scale})`
}
new ResizeObserver(fit).observe(frame)
fit()

let view: { root: HTMLElement; destroy(): void; frame?(dt: number): void } | null = null
function show(next: typeof view) {
  closeSettings()
  view?.destroy()
  view = next
  if (next) screen.append(next.root)
}
/** The break and the shifts of a saved game, over and over, as the game itself will do it. */
function rest(slot: Slot, save: Save) {
  const store = () => solo.store(slot, save), sushi = save.sushi!
  store()
  music.play(sushi.playing, 'break')
  show(new SushiBreakView(save, store, () => {
    music.play(nextRecord(save, Math.random, sushi), 'shift')
    store()
    // Saved again only after the shift, like in the other venues.
    show(new SushiView(sushi, save.look, () => rest(slot, save)))
  }, intro))
}
/** The button for one saved game. Only a player with a bistro can have a sushi bar. */
function saved(slot: Slot): string {
  const save = solo.load(slot)
  if (!save) return ''
  const name = escapeHtml(save.name || t.title.slot(slot)), { coins, shifts } = save.sushi ?? newSushi()
  return `<button data-slot="${slot}" ${save.bistro ? '' : 'disabled'}><b>${name}</b><br>${save.bistro ? `${money(coins)} ${t.break.shift(shifts + 1)}` : 'nejdřív bistro'}</button>`
}
function intro() {
  show(null)
  music.stop()
  const node = el('screen sushi-intro', `<div class="card"><h1>${t.sushi.howTitle}</h1><ol>${t.sushi.how.map(h => `<li>${h}</li>`).join('')}</ol>
    <p>Uložená hra (sushi bar se otevře zadarmo, nákupy i výdělek zůstanou v jeho kase):</p><div class="saved">${SLOTS.map(saved).join('')}</div>
    <p>Nanečisto (nic se neuloží):</p><div><button data-setup="start">Začátky</button><button data-setup="grown">Rozjetý podnik</button></div></div>`)
  node.addEventListener('click', e => {
    const { setup, slot } = (e.target as HTMLElement).closest<HTMLElement>('[data-setup], [data-slot]')?.dataset ?? {}
    const save = slot && solo.load(Number(slot) as Slot)
    if (!setup && !(save && openSushi(save))) return
    unlock()
    node.remove()
    if (save) return rest(Number(slot) as Slot, save)
    music.play('swing', 'shift')
    show(new SushiView(setup === 'grown' ? grownSushi() : newSushi(), newSave().look, intro))
  })
  screen.append(node)
}
intro()

let last = performance.now()
requestAnimationFrame(function loop(now) {
  requestAnimationFrame(loop)
  const dt = Math.min(0.1, (now - last) / 1000)
  last = now
  view?.frame?.(dt)
})
