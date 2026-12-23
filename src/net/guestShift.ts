/**
 * The shift computed in the other browser. Walking and picking react at once: the likely outcome
 * is shown right away and repeated on top of each update until the host has included it.
 */
import type { PowerupId, RecipeId } from '../game/content'
import { DUO } from '../game/movement'
import { menuOf, type Save } from '../game/save'
import { enqueue, pickItem, type GameEvent, type Order, type Plate, type Player, type Stats, type Target } from '../game/shift'
import { Playback } from './playback'
import type { Command, DuoShift, FromHost, Halt, Person, State } from './protocol'

export interface GuestWire {
  readonly together: boolean
  readonly online: boolean
  readonly replaced: boolean
  send(m: { t: 'cmd'; n: number; c: Command } | { t: 'pause' | 'resume' }): void
}

export class GuestShift implements DuoShift {
  readonly me = 1
  readonly menu: RecipeId[]
  timeLeft = 0
  orders: Order[] = []
  plates: Plate[] = []
  readonly cooks = []
  readonly waiter = null
  players: Player[] = DUO.start.map((at, spot) => ({ at: { ...at }, queue: [], carrying: [], table: null, choosing: false, spot, cooked: 0, served: 0 }))
  espresso = 0
  bell = 0
  stats: Stats = { served: 0, lost: 0, ruined: 0, earned: 0, bonus: 0, emergency: 0, tierUps: [] }
  over = false

  private stop: Halt = { why: 'wait' }
  private events: GameEvent[] = []
  private playback = new Playback()
  private known = false
  private last = 0
  private waiting: { n: number; c: Command }[] = []

  constructor(readonly save: Save, private wire: GuestWire, readonly people: Person[]) {
    this.menu = menuOf(save)
  }

  get seats() { return 3 + this.save.upgrades.seat }
  get closing() { return this.known && this.timeLeft <= 0 }
  get halt(): Halt {
    if (this.wire.replaced) return { why: 'replaced' }
    if (!this.wire.online) return { why: 'offline' }
    return this.wire.together && this.known ? this.stop : { why: 'wait' }
  }
  pause() { this.wire.send({ t: 'pause' }) }
  resume() { this.wire.send({ t: 'resume' }) }

  // ---- Commands

  send(target: Target): boolean {
    if (this.over || !enqueue([...this.players[1].queue], target)) return false
    this.command({ do: 'send', target })
    return true
  }
  cook(recipe: RecipeId) { this.command({ do: 'cook', recipe }) }
  pick(item: number): boolean {
    const { table } = this.players[1]
    const result = table && pickItem(structuredClone(table), item)
    if (!result) return false
    this.events.push({ type: result === 'right' ? 'pick' : 'mistake', who: 1 })
    this.command({ do: 'pick', item })
    return result === 'right'
  }
  peek() { this.command({ do: 'peek' }) }
  leaveTable() { this.command({ do: 'leave' }) }
  use(powerup: PowerupId) { this.command({ do: 'use', powerup }) }
  close() { this.command({ do: 'close' }) }

  private command(c: Command) {
    const sent = { n: ++this.last, c }
    this.waiting.push(sent)
    this.foresee(c)
    this.wire.send({ t: 'cmd', ...sent })
  }
  private foresee(c: Command) {
    const me = this.players[1]
    if (c.do === 'send') enqueue(me.queue, c.target)
    else if (c.do === 'pick') pickItem(me.table, c.item)
    else if (c.do === 'leave') { me.table = null; me.choosing = false }
  }

  // ---- News from the host

  /** The connection was made anew; commands sent before are lost. */
  restart() {
    this.last = 0
    this.waiting = []
    this.known = false
    this.playback.reset()
  }
  receive({ state, motion, events }: FromHost) {
    if (state) this.accept(state)
    if (motion) {
      this.playback.add(motion.at, motion.spots, performance.now())
      this.stop = motion.halt
    }
    // Own picks were heard when made; the end is read from the state, which cannot get lost.
    if (events) this.events.push(...events.filter(e => e.type !== 'end' && !((e.type === 'pick' || e.type === 'mistake') && e.who === 1)))
  }
  private accept({ save, ack, over, players, ...rest }: State) {
    players.forEach((p, i) => { p.at = this.players[i].at })
    Object.assign(this, rest, { players })
    Object.assign(this.save, save)
    this.known = true
    this.waiting = this.waiting.filter(w => w.n > ack)
    for (const w of this.waiting) this.foresee(w.c)
    if (over && !this.over) this.events.push({ type: 'end' })
    this.over = over
  }

  tick(dt: number) {
    if (!this.wire.together) this.playback.reset()
    const spots = this.playback.view(performance.now())
    if (spots) this.players.forEach((p, i) => { p.at = { x: spots[i * 2], y: spots[i * 2 + 1] } })
    if (this.halt || this.over) return
    // Clocks run on between updates, so bars shrink evenly.
    const down = (v: number) => Math.max(0, v - dt)
    this.timeLeft = down(this.timeLeft)
    this.espresso = down(this.espresso)
    for (const o of this.orders) { o.patience = down(o.patience); o.bonusLeft = down(o.bonusLeft) }
    for (const { table } of this.players) if (table) { table.time = down(table.time); table.peekLeft = down(table.peekLeft) }
  }
  drain(): GameEvent[] {
    const out = this.events
    this.events = []
    return out
  }
}
