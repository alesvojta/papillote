/** The trial page of a shift in Papillote, only on the dev server at /papillote-smena.html. */
import '@fontsource/patrick-hand/latin-400.css'
import '@fontsource/patrick-hand/latin-ext-400.css'
import '../style.css'
import './shift.css'
import { t } from '../i18n'
import { music } from '../music/player'
import { grainArt } from '../ui/art'
import { el, img } from '../ui/dom'
import { openSettings, settingsButton } from '../ui/settings'
import { unlock } from '../ui/sound'
import { TRIALS, type TrialId } from './content'
import { PapilloteView } from './view'

const stage = document.getElementById('stage')!, frame = document.getElementById('app')!
const screen = el('screen')
stage.append(screen, el('grain', img(grainArt())))
function fit() {
  const { clientWidth: w, clientHeight: h } = frame, scale = Math.min(w / 1280, h / 720)
  stage.style.transform = `translate(${(w - 1280 * scale) / 2}px, ${(h - 720 * scale) / 2}px) scale(${scale})`
}
new ResizeObserver(fit).observe(frame)
fit()

let view: PapilloteView | null = null
function intro() {
  view?.destroy()
  view = null
  music.stop()
  const node = el('screen papillote-intro'), text = () => t.papillote.shift.trial
  const draw = () => {
    node.innerHTML = `<div class="card">${settingsButton()}<h1>${text().title}</h1><ol>${text().how.map(h => `<li>${h}</li>`).join('')}</ol>
      <button class="big" data-setup="start">${text().start}</button><button class="big" data-setup="grown">${text().grown}</button></div>`
  }
  draw()
  node.addEventListener('click', e => {
    const button = (e.target as HTMLElement).closest<HTMLElement>('button'), id = button?.dataset.setup
    if (button?.dataset.do === 'settings') openSettings({ onLanguage: draw })
    if (!id) return
    unlock()
    node.remove()
    music.play('swing', 'shift')
    view = new PapilloteView(TRIALS[id as TrialId], { skin: 0, hair: 0, cut: 0, scarf: 0, shirt: 0 }, intro)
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
