import '@fontsource/patrick-hand/latin-400.css'
import '@fontsource/patrick-hand/latin-ext-400.css'
import './style.css'
import './bistro/bistro.css'
import './sushi/sushi.css'
import { BistroBreakView } from './bistro/breakView'
import { BistroView } from './bistro/view'
import { SoloBreak } from './game/break'
import { nextRecord, type Save } from './game/save'
import { t } from './i18n'
import { music } from './music/player'
import { Inviter, Joiner, newCode } from './net/pairing'
import type { Person } from './net/protocol'
import { joinInvite, joinRoom } from './net/relay'
import { Session } from './net/session'
import { secret, type Shared } from './net/shared'
import { freeSlot, shared as sharedShelf, slotOf, solo, type Slot } from './slots'
import { SushiBreakView } from './sushi/breakView'
import { SushiView } from './sushi/view'
import { grainArt, prepareKitchen } from './ui/art'
import { BreakView } from './ui/breakView'
import { tell } from './ui/dialog'
import { el, img } from './ui/dom'
import { PairView } from './ui/pairView'
import { closeSettings } from './ui/settings'
import { ShiftView } from './ui/shiftView'
import { openStreet } from './ui/street'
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
  closeSettings()
  current?.destroy()
  current = view
  screen.append(view.root)
}

/** The shared restaurant being played. */
let session: Session | null = null
/** Ends whatever connection the current screen holds. */
let disconnect = () => {}

function showTitle() {
  disconnect()
  disconnect = () => {}
  session = null
  music.stop()
  show(new TitleView({ play: showBreak, playShared, invite, join }))
}

// ---- Alone

function showBreak(slot: Slot, save: Save) {
  const store = () => solo.store(slot, save)
  const street = (over: HTMLElement) => openStreet(over, save, () => { store(); showBreak(slot, save) })
  if (save.venue === 'bistro') {
    music.play(save.bistro!.playing, 'break')
    show(new BistroBreakView(save, store, () => showBistroShift(slot, save), showTitle, street))
    return
  }
  if (save.venue === 'sushi') {
    music.play(save.sushi!.playing, 'break')
    // No street yet: it does not show the sushi bar, so there would be no way back.
    show(new SushiBreakView(save, store, () => showSushiShift(slot, save), showTitle))
    return
  }
  prepareKitchen()
  music.play(save.playing, 'break')
  show(new BreakView(new SoloBreak(save, store), () => showShift(slot, save), showTitle, street))
}
function showBistroShift(slot: Slot, save: Save) {
  music.play(nextRecord(save, Math.random, save.bistro!), 'shift')
  solo.store(slot, save)
  // Saved again only after the shift, like in the burger bar.
  show(new BistroView(save.bistro!, save.look, () => { solo.store(slot, save); showBreak(slot, save) }))
}
function showSushiShift(slot: Slot, save: Save) {
  music.play(nextRecord(save, Math.random, save.sushi!), 'shift')
  solo.store(slot, save)
  show(new SushiView(save.sushi!, save.look, () => { solo.store(slot, save); showBreak(slot, save) }))
}
function showShift(slot: Slot, save: Save) {
  music.play(nextRecord(save), 'shift')
  solo.store(slot, save)
  // Saved again only after the shift, so a reload simply returns to the break before it.
  show(new ShiftView(save, () => { solo.store(slot, save); showBreak(slot, save) }))
}

// ---- Two players

function playShared(slot: Slot, game: Shared) {
  disconnect()
  const link = joinRoom(game, m => here.receive(m))
  const toBreak = () => {
    prepareKitchen(true)
    music.play(game.save.playing, 'break')
    show(new BreakView(here.rest, () => {}, showTitle, () => {}, here.rest, () => invite(slot, game)))
  }
  const here: Session = new Session(game, link, {
    store: () => sharedShelf.store(slot, game),
    refresh: () => { if (current instanceof BreakView) current.refresh() },
    toBreak,
    toShift(shift) {
      music.play(shift.save.playing, 'shift')
      show(new ShiftView(shift.save, toBreak, shift, showTitle))
    },
  })
  here.hide(game.seat, document.hidden)
  session = here
  disconnect = () => { here.leave(); link.close() }
  toBreak()
}

function invite(slot: Slot, game: Shared) {
  disconnect()
  session = null
  music.stop()
  const key = secret()
  const open = () => {
    const code = newCode()
    const inviter = new Inviter(game, m => link.send(m), done => {
      sharedShelf.store(slot, done)
      playShared(slot, done)
    })
    const link = joinInvite(code, 'host', key, m => inviter.receive(m))
    disconnect = () => link.close()
    // When someone else happens to be using this very code, another one is tried.
    show(new PairView(code, true, link, showTitle, () => { link.close(); open() }))
  }
  open()
}

function join(code: string, me: Person) {
  disconnect()
  const refuse = (title: string, text: string) => { showTitle(); void tell(title, text) }
  const joiner = new Joiner(me, {
    find: (id, seat) => { const slot = slotOf(id, seat); return slot ? sharedShelf.load(slot) : null },
    hasSpace: () => !!freeSlot(),
  }, m => link.send(m), game => {
    const slot = slotOf(game.id, game.seat) ?? freeSlot()!
    sharedShelf.store(slot, game)
    playShared(slot, game)
  }, () => refuse(t.pair.full, t.pair.fullText))
  const link = joinInvite(code, 'guest', secret(), m => joiner.receive(m))
  disconnect = () => link.close()
  show(new PairView(code, false, link, showTitle, () => refuse(t.pair.taken, t.pair.takenText)))
}

document.addEventListener('visibilitychange', () => session?.hide(session.shared.seat, document.hidden))

showTitle()

let last = performance.now()
requestAnimationFrame(function loop(now) {
  // Scheduled first, so one failing frame cannot stop the game.
  requestAnimationFrame(loop)
  const dt = Math.min(0.1, (now - last) / 1000)
  last = now
  current?.frame?.(dt)
  session?.tick()
})
