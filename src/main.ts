import '@fontsource/patrick-hand/latin-400.css'
import '@fontsource/patrick-hand/latin-ext-400.css'
import './style.css'
import { newSave, parseSave, type Save } from './game/save'
import { t } from './i18n/cs'
import { dishArt, grainArt } from './ui/art'
import { BreakView } from './ui/breakView'
import { el, img } from './ui/dom'
import { ShiftView } from './ui/shiftView'
import { sound, unlock } from './ui/sound'

// The key names a slot already, so more save slots can be added later.
const SAVE_KEY = 'undercooked.save.1'
const stage = document.getElementById('stage')!
const screen = el('screen')
stage.append(screen, el('grain', img(grainArt())))

// Measured on the frame, not the window: tablets report a window as wide as the unscaled stage.
const frame = document.getElementById('app')!
function fit() {
  const { clientWidth: w, clientHeight: h } = frame
  const scale = Math.min(w / 1280, h / 720)
  stage.style.transform = `translate(${(w - 1280 * scale) / 2}px, ${(h - 720 * scale) / 2}px) scale(${scale})`
}
new ResizeObserver(fit).observe(frame)
fit()

const stored = parseSave(localStorage.getItem(SAVE_KEY))
let save: Save = stored ?? newSave()
const persist = () => localStorage.setItem(SAVE_KEY, JSON.stringify(save))

let current: { root: HTMLElement; destroy(): void; frame?(dt: number): void } | null = null
function show(view: NonNullable<typeof current>) {
  current?.destroy()
  current = view
  screen.append(view.root)
}

function showBreak() {
  show(new BreakView(save, persist, showShift))
}
function showShift() {
  persist()
  // Saved again only after the shift, so a reload simply returns to the break before it.
  show(new ShiftView(save, () => { persist(); showBreak() }))
}
function showTitle() {
  const root = el('title', `<div class="card">
    <h1>Undercooked</h1><p>${t.title.tagline}</p>
    <ol>${t.title.how.map(h => `<li>${h}</li>`).join('')}</ol>
    <button class="big" data-do="start">${stored ? t.title.resume : t.title.start}</button>
    ${stored ? `<button class="plain" data-do="reset">${t.title.reset}</button>` : ''}
    </div>${img(dishArt('cheeseburger'), 'hero')}`)
  root.addEventListener('click', e => {
    const what = (e.target as HTMLElement).closest<HTMLElement>('[data-do]')?.dataset.do
    if (!what || (what === 'reset' && !confirm(t.title.confirmReset))) return
    if (what === 'reset') { save = newSave(); persist() }
    unlock()
    sound.page()
    showBreak()
  })
  show({ root, destroy: () => root.remove() })
}
showTitle()

let last = performance.now()
requestAnimationFrame(function loop(now) {
  // Scheduled first, so one failing frame cannot stop the game.
  requestAnimationFrame(loop)
  const dt = Math.min(0.1, (now - last) / 1000)
  last = now
  current?.frame?.(dt)
})
