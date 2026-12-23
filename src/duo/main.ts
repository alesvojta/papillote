/**
 * Trial of a shift for two, before shared restaurants exist: every shift starts from the same
 * well-stocked kitchen and nothing is saved. Open /duo.html; ?lag=60&jitter=40 pretends a slow network.
 */
import '@fontsource/patrick-hand/latin-400.css'
import '@fontsource/patrick-hand/latin-ext-400.css'
import '../style.css'
import './duo.css'
import { nextRecord, newSave, parseSave, type Look, type Save } from '../game/save'
import { STOCK_IDS } from '../game/content'
import { music } from '../music/player'
import { GuestShift } from '../net/guestShift'
import { HostShift } from '../net/hostShift'
import { Link, type Message, type Role } from '../net/link'
import type { FromHost, Person } from '../net/protocol'
import { loadSlot, SLOTS } from '../slots'
import { grainArt } from '../ui/art'
import { el, img } from '../ui/dom'
import { ShiftView } from '../ui/shiftView'
import { unlock } from '../ui/sound'

const LETTERS = 'ABCDEFHJKLMNPRSTUVXYZ'
const params = new URLSearchParams(location.search)
// Online the relay serves this page as well; at home it runs beside the dev server.
const RELAY = location.protocol === 'https:' ? `wss://${location.host}` : `ws://${location.hostname}:${Number(params.get('port')) || 8787}`
const LOOKS: Look[] = [{ skin: 0, hair: 0, cut: 1, scarf: 0, shirt: 0 }, { skin: 2, hair: 2, cut: 0, scarf: 3, shirt: 3 }]

const stage = document.getElementById('stage')!
const frame = document.getElementById('app')!
const screen = el('screen')
stage.append(screen, el('grain', img(grainArt())))
new ResizeObserver(() => {
  const { clientWidth: w, clientHeight: h } = frame
  const scale = Math.min(w / 1280, h / 720)
  stage.style.transform = `translate(${(w - 1280 * scale) / 2}px, ${(h - 720 * scale) / 2}px) scale(${scale})`
}).observe(frame)

function showStart() {
  const invited = /^#([A-Z]{4})$/.exec(location.hash)?.[1] ?? ''
  screen.innerHTML = `<div class="title duo-start"><div class="card">
    <h1>Směna ve dvou</h1>
    <input class="name-input who" maxlength="14" placeholder="Jméno" aria-label="Jméno">
    <div class="ways">
      <button class="big found">Založit kuchyni</button><span>nebo</span>
      <input class="name-input code" maxlength="4" placeholder="Kód" aria-label="Kód" value="${invited}" autocapitalize="characters" autocomplete="off">
      <button class="big join">Připojit se</button>
    </div></div></div>`
  const q = <T extends HTMLElement>(s: string) => screen.querySelector<T>(s)!
  const who = q<HTMLInputElement>('.who'), code = q<HTMLInputElement>('.code')
  const solo = SLOTS.map(loadSlot).find(s => s)
  who.value = solo?.name ?? ''
  const start = (role: Role, room: string) => {
    unlock()
    const i = role === 'host' ? 0 : 1
    play(role, room, { name: who.value.trim() || ['První', 'Druhý'][i], look: solo?.look ?? LOOKS[i] })
  }
  q('.found').onclick = () => {
    const random = crypto.getRandomValues(new Uint32Array(4))
    start('host', [...random].map(n => LETTERS[n % LETTERS.length]).join(''))
  }
  const join = () => {
    const room = code.value.trim().toUpperCase()
    if (/^[A-Z]{4}$/.test(room)) start('guest', room)
    else code.focus()
  }
  q('.join').onclick = join
  code.onkeydown = e => { if (e.key === 'Enter') join() }
}

/** A kitchen a few shifts into the game. */
function trialSave(): Save {
  const s = newSave()
  s.coins = 100
  s.shifts = 4
  for (const r of ['cheeseburger', 'milkshake'] as const) Object.assign(s.recipes[r], { owned: true, onMenu: true })
  for (const i of STOCK_IDS) s.stock[i] = 12
  s.powerups.espresso = s.powerups.pretzels = 2
  return s
}

function play(role: Role, code: string, me: Person) {
  let shift: HostShift | GuestShift | null = null
  let view: ShiftView | null = null
  let partner: Person | null = null
  let number = 0

  const link = new Link(`${RELAY}/room/${code}?role=${role}`, receive, Number(params.get('lag')) || 0, Number(params.get('jitter')) || 0)
  const leave = () => { link.close(); location.hash = ''; location.reload() }

  const waiting = el('title duo-start', `<div class="card"><h1>Kód ${code}</h1><p>${role === 'host'
    ? `${location.origin}${location.pathname}#${code}` : 'Čeká se na druhého hráče'}</p></div>`)
  screen.replaceChildren(waiting)

  function open(next: HostShift | GuestShift) {
    view?.destroy()
    waiting.remove()
    shift = next
    music.play(next.save.playing, 'shift')
    view = new ShiftView(next.save, () => role === 'host' ? begin() : link.send({ t: 'next' }), next, leave)
    screen.append(view.root)
  }
  /** The host opens the kitchen. */
  function begin() {
    if (!partner) return
    const save = trialSave()
    save.playing = nextRecord(save)
    number = Date.now()
    open(new HostShift(save, link, [me, partner]))
    invite()
  }
  function invite() {
    const host = shift as HostShift
    link.send({ t: 'setup', number, save: host.save, people: host.people })
    host.welcome()
  }

  function receive(m: Message) {
    if (m.t === 'peer') {
      if (m.on) link.send({ t: 'hello', me, hidden: document.hidden })
    } else if (m.t === 'hello') {
      const { name, look } = m.me as Person
      partner = { name: String(name).slice(0, 14), look: parseSave(JSON.stringify({ ...newSave(), look }))!.look }
      if (role === 'guest') return
      if (shift) invite()
      else begin()
      ;(shift as HostShift | null)?.hide(1, m.hidden === true)
    } else if (role === 'host') {
      const host = shift as HostShift | null
      if (m.t === 'cmd') host?.command(m.n, m.c)
      else if (m.t === 'pause') host?.pause(1)
      else if (m.t === 'resume') host?.resume()
      else if (m.t === 'hidden') host?.hide(1, m.on === true)
      else if (m.t === 'next' && shift && 'over' in shift && shift.over) begin()
    } else if (m.t === 'setup') {
      const save = parseSave(JSON.stringify(m.save))
      if (!save) return
      if (number !== m.number) {
        number = Number(m.number)
        open(new GuestShift(save, link, m.people as Person[]))
      } else (shift as GuestShift).restart()
    } else if (m.t === 'shift') (shift as GuestShift | null)?.receive(m as FromHost)
  }

  document.addEventListener('visibilitychange', () => {
    if (role === 'host') (shift as HostShift | null)?.hide(0, document.hidden)
    else link.send({ t: 'hidden', on: document.hidden })
  })
  let last = performance.now()
  requestAnimationFrame(function loop(now) {
    requestAnimationFrame(loop)
    const dt = Math.min(0.1, (now - last) / 1000)
    last = now
    view?.frame(dt)
  })
}

showStart()
