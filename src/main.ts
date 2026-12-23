import '@fontsource/patrick-hand/latin-400.css'
import '@fontsource/patrick-hand/latin-ext-400.css'
import './style.css'
import { nextRecord, type Save } from './game/save'
import { music } from './music/player'
import { storeSlot, type Slot } from './slots'
import { grainArt } from './ui/art'
import { BreakView } from './ui/breakView'
import { el, img } from './ui/dom'
import { ShiftView } from './ui/shiftView'
import { TitleView } from './ui/titleView'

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

let current: { root: HTMLElement; destroy(): void; frame?(dt: number): void } | null = null
function show(view: NonNullable<typeof current>) {
  current?.destroy()
  current = view
  screen.append(view.root)
}

function showTitle() {
  music.stop()
  show(new TitleView(showBreak))
}
function showBreak(slot: Slot, save: Save) {
  music.play(save.playing, 'break')
  show(new BreakView(save, () => storeSlot(slot, save), () => showShift(slot, save), showTitle))
}
function showShift(slot: Slot, save: Save) {
  music.play(nextRecord(save), 'shift')
  storeSlot(slot, save)
  // Saved again only after the shift, so a reload simply returns to the break before it.
  show(new ShiftView(save, () => { storeSlot(slot, save); showBreak(slot, save) }))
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
