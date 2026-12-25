import '@fontsource/patrick-hand/latin-400.css'
import '@fontsource/patrick-hand/latin-ext-400.css'
import './style.css'
import './bistro/bistro.css'
import './sushi/sushi.css'
import './papillote/break.css'
import './papillote/build.css'
import './papillote/compose.css'
import './papillote/critic.css'
import './papillote/feast.css'
import './papillote/menu.css'
import './papillote/reputation.css'
import './papillote/shift.css'
import './papillote/staff.css'
import './papillote/guide.css'
import { BistroBreakView } from './bistro/breakView'
import { BistroView } from './bistro/view'
import { SoloBreak } from './game/break'
import { giveFinalHats, nextRecord, type Save } from './game/save'
import { t } from './i18n'
import { music } from './music/player'
import { Inviter, Joiner, newCode } from './net/pairing'
import type { Person } from './net/protocol'
import { joinInvite, joinRoom } from './net/relay'
import { Session } from './net/session'
import { secret, type Shared } from './net/shared'
import { availableIn } from './papillote/advice'
import { PapilloteBreakView } from './papillote/breakView'
import { verdictHtml } from './papillote/criticView'
import { openFeast } from './papillote/feastView'
import { endStep } from './papillote/guide'
import { MOST_STARS } from './papillote/reputation'
import { celebrate, changeHtml, starRow } from './papillote/reputationView'
import { bookShift, settledBy, setupOf as papilloteSetup } from './papillote/save'
import { practiceHtml } from './papillote/staffView'
import { PapilloteView } from './papillote/view'
import { shared as sharedShelf, slotOf, solo, type Slot } from './slots'
import { SushiBreakView } from './sushi/breakView'
import { SushiView } from './sushi/view'
import { grainArt, prepareKitchen } from './ui/art'
import { BreakView } from './ui/breakView'
import { tell } from './ui/dialog'
import { el, img } from './ui/dom'
import { PairView } from './ui/pairView'
import { closeSettings } from './ui/settings'
import { ShiftView } from './ui/shiftView'
import { openShop } from './ui/shop'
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

/** `star` is a new star of Papillote to celebrate. */
function showBreak(slot: Slot, save: Save, star: number | null = null) {
  const store = () => solo.store(slot, save)
  const shop = (which: 'shop' | 'street', over: HTMLElement, redraw: () => void) => openShop(which, over, save, { store, onMove: () => { store(); showBreak(slot, save) }, onClose: redraw })
  if (save.venue === 'bistro') {
    music.play(save.venues.bistro!.playing, 'break')
    show(new BistroBreakView(save, store, () => showBistroShift(slot, save), showTitle, shop))
    return
  }
  if (save.venue === 'sushi') {
    music.play(save.venues.sushi!.playing, 'break')
    show(new SushiBreakView(save, store, () => showSushiShift(slot, save), showTitle, shop))
    return
  }
  if (save.venue === 'papillote') {
    music.play(save.venues.papillote!.playing, 'break')
    // The finale belongs to the fifth star. The hats are stored before it opens, and only its end stores that it has been seen, so a reload loses nothing.
    const own = save.venues.papillote!, ending = own.reputation.stars === MOST_STARS && !own.finale
    if (ending) { giveFinalHats(save.player); store() }
    const view = new PapilloteBreakView(save, store, () => showPapilloteShift(slot, save), showTitle, shop)
    show(view)
    const feast = () => { if (ending && current === view) openFeast(view.root, save.player, () => { own.finale = true; store() }) }
    if (star) celebrate(view.root, star, feast)
    else feast()
    return
  }
  prepareKitchen()
  music.play(save.venues.burgers.playing, 'break')
  show(new BreakView(new SoloBreak(save, store), () => showShift(slot, save), showTitle, shop))
}
function showBistroShift(slot: Slot, save: Save) {
  music.play(nextRecord(save.player.records, save.venues.bistro!), 'shift')
  solo.store(slot, save)
  // Saved again only after the shift, like in the burger bar.
  show(new BistroView(save.venues.bistro!, save.player.look, () => { solo.store(slot, save); showBreak(slot, save) }))
}
function showSushiShift(slot: Slot, save: Save) {
  music.play(nextRecord(save.player.records, save.venues.sushi!), 'shift')
  solo.store(slot, save)
  show(new SushiView(save.venues.sushi!, save.player.look, () => { solo.store(slot, save); showBreak(slot, save) }))
}
function showPapilloteShift(slot: Slot, save: Save) {
  const own = save.venues.papillote!, setup = papilloteSetup(own)
  music.play(nextRecord(save.player.records, own), 'shift')
  solo.store(slot, save)
  // The shift knows nothing about the save, so its result is booked here, and only once it is over.
  show(new PapilloteView(setup, save.player.look, result => { const { star } = bookShift(own, result); solo.store(slot, save); showBreak(slot, save, star) }, {
    stars: starRow(own.reputation.stars), reputation: result => changeHtml(settledBy(own, result)), critic: visit => verdictHtml(visit, own),
    // The first receipt names the most useful purchase, a second stove, before any training.
    available: ({ earned, spent }) => ({ ...availableIn(own, Math.max(0, own.coins + earned - spent)), ...(own.shifts ? {} : { train: [] }) }),
    extra: result => {
      const after = structuredClone(own)
      bookShift(after, result)
      return practiceHtml(own, after)
    },
  }, own.shifts || own.guide.includes('tips') ? undefined : () => { endStep(own, 'tips'); solo.store(slot, save) }))
}
function showShift(slot: Slot, save: Save) {
  music.play(nextRecord(save.player.records, save.venues.burgers), 'shift')
  solo.store(slot, save)
  // Saved again only after the shift, so a reload simply returns to the break before it.
  show(new ShiftView(save.venues.burgers, [save.player], () => { solo.store(slot, save); showBreak(slot, save) }))
}

// ---- Two players

function playShared(slot: Slot, game: Shared) {
  disconnect()
  const link = joinRoom(game, m => here.receive(m))
  const toBreak = () => {
    prepareKitchen(true)
    music.play(game.burgers.playing, 'break')
    show(new BreakView(here.rest, () => {}, showTitle, () => {}, here.rest, () => invite(slot, game)))
  }
  const here: Session = new Session(game, link, {
    store: () => sharedShelf.store(slot, game),
    refresh: () => { if (current instanceof BreakView) current.refresh() },
    toBreak,
    toShift(shift) {
      music.play(shift.save.playing, 'shift')
      show(new ShiftView(shift.save, shift.people, toBreak, shift, showTitle))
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
    hasSpace: () => !!sharedShelf.free(),
  }, m => link.send(m), game => {
    const slot = slotOf(game.id, game.seat) ?? sharedShelf.free()!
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
