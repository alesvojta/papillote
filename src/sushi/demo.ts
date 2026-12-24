/** The trial page of the sushi bar, only on the dev server at /sushi.html. Plays a saved game, or a shift that changes nothing. */
import '@fontsource/patrick-hand/latin-400.css'
import '@fontsource/patrick-hand/latin-ext-400.css'
import '../style.css'
import '../bistro/bistro.css'
import './sushi.css'
import { newSave, nextRecord, openSushi, type Look } from '../game/save'
import { t } from '../i18n'
import { music } from '../music/player'
import { grainArt } from '../ui/art'
import { SLOTS, solo, type Slot } from '../slots'
import { el, escapeHtml, img } from '../ui/dom'
import { money } from '../ui/money'
import { unlock } from '../ui/sound'
import { grownSushi, newSushi, type SushiSave } from './save'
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

let view: SushiView | null = null
function play(from: HTMLElement, sushi: SushiSave, look: Look, done: () => void) {
  unlock()
  from.remove()
  view = new SushiView(sushi, look, done)
  screen.append(view.root)
}
/** The button for one saved game. Only a player with a bistro can have a sushi bar. */
function saved(slot: Slot): string {
  const save = solo.load(slot)
  if (!save) return ''
  const name = escapeHtml(save.name || t.title.slot(slot)), { coins, shifts } = save.sushi ?? newSushi()
  return `<button data-slot="${slot}" ${save.bistro ? '' : 'disabled'}><b>${name}</b><br>${save.bistro ? `${money(coins)} ${t.break.shift(shifts + 1)}` : 'nejdřív bistro'}</button>`
}
function intro() {
  view?.destroy()
  view = null
  music.stop()
  const node = el('screen sushi-intro', `<div class="card"><h1>Kolem dokola</h1><ol>
    <li>Hosté si berou z pásu, na co mají zrovna chuť. Malý obrázek ukazuje, co budou chtít potom.</li>
    <li>Vpravo vyber rolku. Další si můžeš naplánovat, už když krájíš.</li>
    <li>Řízni třikrát, vždy když je nůž nad červenou čárkou: klepni na prkénko, na tlačítko, nebo zmáčkni mezerník.</li>
    <li>Z rolky jsou čtyři talířky. Křivé se prodají levněji.</li>
    <li>Talířek s hodinami jede poslední kolečko: všechny hosty ještě jednou objede a před prkénkem zmizí.</li>
    <li>Kdo dostane všechno, přidá bonus, větší za vyšší komínek.</li></ol>
    <p>Uložená hra (podnik se otevře zadarmo, výdělek zůstane v jeho kase):</p><div class="saved">${SLOTS.map(saved).join('')}</div>
    <p>Nanečisto (nic se neuloží):</p><div><button data-setup="start">Začátky</button><button data-setup="grown">Rozjetý podnik</button></div></div>`)
  node.addEventListener('click', e => {
    const { setup, slot } = (e.target as HTMLElement).closest<HTMLElement>('[data-setup], [data-slot]')?.dataset ?? {}
    if (setup) {
      music.play('swing', 'shift')
      return play(node, setup === 'grown' ? grownSushi() : newSushi(), newSave().look, intro)
    }
    if (!slot) return
    const s = Number(slot) as Slot, save = solo.load(s), sushi = save && openSushi(save)
    if (!sushi) return
    music.play(nextRecord(save, Math.random, sushi), 'shift')
    // Saved only after the shift, like in the other venues.
    play(node, sushi, save.look, () => { solo.store(s, save); intro() })
  })
  screen.append(node)
}
intro()

let last = performance.now()
requestAnimationFrame(function loop(now) {
  requestAnimationFrame(loop)
  const dt = Math.min(0.1, (now - last) / 1000)
  last = now
  view?.frame(dt)
})
