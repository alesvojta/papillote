/**
 * Two players in their shared restaurant, from connecting to leaving: keeps both copies equal
 * and takes both browsers from a break to a shift and back.
 */
import { RECORD_IDS } from '../game/content'
import { nextRecord } from '../game/save'
import { DuoBreak, type Wire } from './duoBreak'
import { GuestShift } from './guestShift'
import { HostShift } from './hostShift'
import type { Message } from './link'
import type { FromHost } from './protocol'
import { isNewer, readCopy, readPerson, toSend, type Seat, type Shared } from './shared'

export interface Screens {
  store(): void
  /** The break has something new to show, if it is on the screen. */
  refresh(): void
  /** The break replaces whatever is on the screen. */
  toBreak(): void
  toShift(shift: HostShift | GuestShift): void
}

export class Session {
  readonly rest: DuoBreak
  /** The shift being played; null during a break, even while the summary is still on the screen. */
  shift: HostShift | GuestShift | null = null
  private number = 0
  private hidden = [false, false]

  constructor(readonly shared: Shared, private wire: Wire, private screens: Screens) {
    this.rest = new DuoBreak(shared, wire, () => screens.store(), () => screens.refresh(), () => this.begin())
  }

  private get host() { return this.shift instanceof HostShift ? this.shift : null }
  private get guest() { return this.shift instanceof GuestShift ? this.shift : null }

  receive(m: Message) {
    switch (m.t) {
      case 'peer':
        this.rest.restart()
        if (m.on) this.wire.send({ t: 'hello', me: this.shared.people[this.shared.seat], hidden: this.hidden[this.shared.seat], copy: toSend(this.shared) })
        else this.hidden[1 - this.shared.seat] = false
        return
      case 'hello': return this.greet(m)
      case 'leave': return this.dropShift()
      case 'hidden': return this.hide(1 - this.shared.seat, m.on === true)
    }
    if (this.shared.seat === 0) this.fromGuest(m)
    else this.fromHost(m)
  }
  private greet(m: Message) {
    const other = 1 - this.shared.seat as Seat
    this.shared.people[other] = readPerson(m.me)
    this.hidden[other] = m.hidden === true
    if (this.shared.seat === 1) {
      this.screens.store()
      return this.screens.refresh()
    }
    if (this.host) {
      this.sendShift()
      return this.host.hide(1, this.hidden[1])
    }
    const theirs = readCopy(m.copy)
    if (theirs && isNewer(theirs, this.shared)) Object.assign(this.shared, theirs)
    this.rest.settle()
    this.screens.refresh()
  }
  private fromGuest(m: Message) {
    const { host } = this
    if (m.t === 'cmd') host?.command(m.n, m.c)
    else if (m.t === 'pause') host?.pause(1)
    else if (m.t === 'resume') host?.resume()
    else if (m.t === 'act' && !host) this.rest.receiveAct(m.n, m.a)
    else if (m.t === 'ready' && !host) this.rest.receiveReady(m.on === true, m.seen)
  }
  private fromHost(m: Message) {
    if (m.t === 'shift') this.guest?.receive(m as FromHost)
    else if (m.t === 'setup') {
      if (this.guest && this.number === m.number) return this.guest.restart()
      const copy = readCopy(m.copy)
      if (!copy) return
      this.number = Number(m.number)
      this.rest.news = null
      this.rest.unready()
      this.shift = new GuestShift(copy.burgers, this.wire, [...this.shared.people])
      this.screens.toShift(this.shift)
    } else if (m.t === 'break') {
      const { guest } = this, before = this.shared.burgers.shifts
      this.shift = null
      this.rest.accept(m)
      // After a finished shift the summary stays until the player closes it.
      if (!guest || guest.over) return
      if (this.shared.burgers.shifts === before) this.rest.news = { lostShift: true }
      this.screens.toBreak()
    }
  }

  // ---- Shifts

  private begin() {
    nextRecord(RECORD_IDS, this.shared.burgers)
    this.rest.unready()
    this.rest.news = null
    this.screens.store()
    // Played on a copy, so a lost shift leaves the restaurant as it was during the break.
    const shift = new HostShift(structuredClone(this.shared.burgers), this.wire, [...this.shared.people], structuredClone(this.shared.tiers))
    this.shift = shift
    this.number = Date.now()
    this.sendShift()
    this.hidden.forEach((on, who) => { if (on) shift.hide(who, true) })
    this.screens.toShift(shift)
  }
  private sendShift() {
    this.wire.send({ t: 'setup', number: this.number, copy: toSend({ ...this.shared, burgers: this.host!.save }) })
    this.host!.welcome()
  }
  /** Called every frame, after the screen. */
  tick() {
    if (!this.wire.together) this.rest.unready()
    if (!this.host?.over) return
    this.shared.burgers = this.host.save
    this.shift = null
    this.rest.settle()
  }
  /** One of the two left on purpose, so there is nobody to wait for. */
  private dropShift() {
    if (!this.shift || this.shift.over) return
    this.shift = null
    this.rest.news = { lostShift: true }
    this.screens.toBreak()
  }

  hide(who: number, on: boolean) {
    this.hidden[who] = on
    this.host?.hide(who, on)
    if (who === this.shared.seat) this.wire.send({ t: 'hidden', on })
  }
  /** The player goes back to the title screen. */
  leave() {
    if (this.shift && !this.shift.over) this.wire.send({ t: 'leave' })
    this.shift = null
  }
}
