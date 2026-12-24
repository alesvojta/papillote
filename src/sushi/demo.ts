/** The trial page of the sushi bar, only on the dev server at /sushi.html. */
import '@fontsource/patrick-hand/latin-400.css'
import '@fontsource/patrick-hand/latin-ext-400.css'
import '../style.css'
import '../bistro/bistro.css'
import './sushi.css'
import { music } from '../music/player'
import { grainArt } from '../ui/art'
import { el, img } from '../ui/dom'
import { unlock } from '../ui/sound'
import { SETUPS, type SetupId } from './content'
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
    <div><button class="big" data-setup="start">Začátky</button><button class="big" data-setup="grown">Rozjetý podnik</button></div></div>`)
  node.addEventListener('click', e => {
    const id = (e.target as HTMLElement).closest<HTMLElement>('[data-setup]')?.dataset.setup
    if (!id) return
    unlock()
    node.remove()
    music.play('swing', 'shift')
    view = new SushiView(SETUPS[id as SetupId], { skin: 0, hair: 0, cut: 0, scarf: 0, shirt: 0 }, intro)
    screen.append(view.root)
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
