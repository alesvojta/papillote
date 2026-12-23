/** The shift computed in this browser and shared with the other one. */
import type { RecipeId, Tier } from '../game/content'
import { DUO } from '../game/movement'
import type { Save } from '../game/save'
import { Shift, type GameEvent } from '../game/shift'
import { readCommand, type DuoShift, type FromHost, type Halt, type Person, type State } from './protocol'

const MOTION_EVERY = 0.05
const STATE_EVERY = 0.2
const COUNTDOWN = 3
const HOST = 0, GUEST = 1

export interface HostWire {
  readonly together: boolean
  readonly online: boolean
  readonly replaced: boolean
  send(m: { t: 'shift' } & FromHost): void
}

export class HostShift extends Shift implements DuoShift {
  readonly me = HOST
  private stop: Halt = { why: 'wait' }
  private hidden = [false, false]
  private ack = 0
  private motionIn = 0
  private stateIn = 0

  constructor(save: Save, private wire: HostWire, readonly people: Person[], tiers?: Partial<Record<RecipeId, Tier>>[], rng?: () => number) {
    super(save, rng, { stands: DUO, tiers })
  }

  get halt(): Halt {
    if (this.wire.replaced) return { why: 'replaced' }
    if (!this.wire.online) return { why: 'offline' }
    return this.stop
  }

  // ---- Standing still

  pause(who: number = HOST) {
    if (!this.stop || this.stop.why === 'count') this.stop = { why: 'paused', who }
    this.publish()
  }
  resume() {
    if (this.stop?.why === 'paused') this.stop = { why: 'count', left: COUNTDOWN }
  }
  /** A player's game went out of sight or came back. It stays paused until someone resumes. */
  hide(who: number, on: boolean) {
    this.hidden[who] = on
    if (on) this.stop = { why: 'hidden', who }
    else if (this.stop?.why === 'hidden') {
      const other = this.hidden.indexOf(true)
      this.stop = other < 0 ? { why: 'paused', who } : { why: 'hidden', who: other }
    }
    this.publish()
  }

  override tick(dt: number) {
    if (!this.wire.together) {
      this.stop = { why: 'wait' }
      // A closing page also reports being hidden; whoever returns says how they are.
      this.hidden[GUEST] = false
    } else if (this.stop?.why === 'wait') {
      const away = this.hidden.indexOf(true)
      this.stop = away < 0 ? { why: 'count', left: COUNTDOWN } : { why: 'hidden', who: away }
    } else if (this.stop?.why === 'count') {
      const left = this.stop.left - dt
      this.stop = left > 0 ? { why: 'count', left } : null
    }
    if (!this.stop) super.tick(dt)
    this.motionIn -= dt
    this.stateIn -= dt
    if (this.motionIn <= 0) this.sendMotion()
  }
  /** Read once per frame by the screen, so this is also when the other browser hears the news. */
  override drain(): GameEvent[] {
    const events = super.drain()
    if (events.length || this.stateIn <= 0) this.publish(events)
    return events
  }

  // ---- The other player

  /** Starts over with a browser that just connected and knows nothing. */
  welcome() {
    this.ack = 0
    this.publish()
  }
  command(n: unknown, raw: unknown) {
    if (Number.isSafeInteger(n)) this.ack = n as number
    const c = readCommand(raw)
    if (!c || this.stop) return
    switch (c.do) {
      case 'send': this.send(c.target, GUEST); break
      case 'cook': if (this.menu.includes(c.recipe)) this.cook(c.recipe, GUEST); break
      case 'pick': this.pick(c.item, GUEST); break
      case 'use': this.use(c.powerup, GUEST); break
      case 'peek': this.peek(GUEST); break
      case 'leave': this.leaveTable(GUEST); break
      case 'close': this.close(); break
    }
    // Answered with the next frame.
    this.stateIn = 0
  }

  private publish(events?: GameEvent[]) {
    this.stateIn = STATE_EVERY
    const { timeLeft, orders, plates, players, espresso, bell, stats, over, ack } = this
    const { coins, stock, powerups } = this.save
    const state: State = { timeLeft, orders, plates, players, espresso, bell, stats, over, ack, save: { coins, stock, powerups } }
    this.wire.send({ t: 'shift', state, events })
    this.sendMotion()
  }
  private sendMotion() {
    this.motionIn = MOTION_EVERY
    const spots = this.players.flatMap(p => [p.at.x, p.at.y]).map(v => Math.round(v * 10) / 10)
    this.wire.send({ t: 'shift', motion: { at: performance.now(), spots, halt: this.stop } })
  }
}
