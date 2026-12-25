import { describe, expect, it } from 'vitest'
import type { Message } from '../src/net/link'
import { Inviter, Joiner, readCode } from '../src/net/pairing'
import { HostShift } from '../src/net/hostShift'
import { Session } from '../src/net/session'
import { found, isNewer, parseShared, readCopy, type Seat, type Shared } from '../src/net/shared'
import { newLook } from '../src/game/save'

const look = newLook()
const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x))

/** The first meeting, with the invited device holding `shelf`. */
function pairUp(game: Shared, shelf: Shared[] = [], space = true) {
  let host: Shared | null = null, guest: Shared | null = null, full = false
  const inviter: Inviter = new Inviter(game, m => joiner.receive(clone(m)), s => { host = s })
  const joiner: Joiner = new Joiner({ name: 'Jana', look }, {
    find: (id, seat) => shelf.find(s => s.id === id && s.seat === seat) ?? null, hasSpace: () => space,
  }, m => inviter.receive(clone(m)), s => { guest = s }, () => { full = true })
  inviter.receive({ t: 'peer', on: true })
  return { host: host as Shared | null, guest: guest as Shared | null, full }
}

/** Both devices, each with its own memory, joined by a wire that can be cut. */
class Table {
  sides: { session: Session; stored: Shared; screen: string; wire: { together: boolean; online: boolean; replaced: boolean; send(m: object): void } }[] = []
  private air: { to: number; m: Message }[] = []
  constructor(games: [Shared, Shared]) { games.forEach((g, i) => this.open(i, g)) }

  /** Starts a browser from what the device has stored. */
  open(i: number, stored = this.sides[i].stored) {
    const game = clone(stored)
    const wire = { together: false, online: true, replaced: false, send: (m: object) => { if (wire.together) this.air.push({ to: 1 - i, m: clone(m) as Message }) } }
    const side = {
      stored: clone(stored), screen: 'break', wire,
      session: new Session(game, wire, {
        store: () => { side.stored = clone(game) }, refresh: () => {},
        toBreak: () => { side.screen = 'break' }, toShift: () => { side.screen = 'shift' },
      }),
    }
    this.sides[i] = side
  }
  connect() { for (const s of this.sides) { s.wire.together = true; s.session.receive({ t: 'peer', on: true }) } this.deliver() }
  cut(tell = true) {
    this.air = []
    for (const s of this.sides) { s.wire.together = false; if (tell) s.session.receive({ t: 'peer', on: false }) }
  }
  deliver() { for (let x; (x = this.air.shift());) this.sides[x.to].session.receive(x.m) }
  run(seconds: number) {
    for (let i = 0; i < seconds * 20; i++) {
      for (const { session } of this.sides) { session.shift?.tick(0.05); session.shift?.drain(); session.tick() }
      this.deliver()
    }
  }
  get a() { return this.sides[0] }
  get b() { return this.sides[1] }
  startShift() { this.a.session.rest.setReady(true); this.b.session.rest.setReady(true); this.deliver(); this.run(4) }
  finishShift() { const s = this.a.session.shift as HostShift; s.save.coins += 50; s.timeLeft = 0; s.tick(0); this.run(0.2) }
  agree() { expect(readCopy(this.a.stored)).toEqual(readCopy(this.b.stored)) }
}
function table(change = (_: Shared) => {}) {
  const game = found({ name: 'Petr', look })
  game.burgers.coins = 500
  change(game)
  const { host, guest } = pairUp(game)
  const t = new Table([host!, guest!])
  t.connect()
  return t
}

describe('the first meeting', () => {
  it('gives both devices the same restaurant, each with its own seat', () => {
    const game = found({ name: 'Petr', look }), { host, guest } = pairUp(game)
    expect(host!.room).toBe(guest!.room)
    expect(host!.room).not.toBe(game.room)
    expect([host!.seat, guest!.seat]).toEqual([0, 1])
    expect(guest!.people.map(p => p.name)).toEqual(['Petr', 'Jana'])
    expect(host!.people).toEqual(guest!.people)
    expect(parseShared(JSON.stringify(guest))).toEqual(guest)
  })
  it('can happen again when a device lost its copy, whichever it was', () => {
    const { host, guest } = pairUp(found({ name: 'Petr', look }))
    guest!.burgers.shifts = 5
    const again = pairUp(guest!)
    expect(again.guest!.seat).toBe(0)
    expect(again.guest!.burgers.shifts).toBe(5)
    expect(again.guest!.room).not.toBe(host!.room)
  })
  it('keeps the newer copy when the invited device still has one', () => {
    const { host, guest } = pairUp(found({ name: 'Petr', look }))
    guest!.burgers.shifts = 3
    const again = pairUp(host!, [guest!], false)
    expect(again.guest!.burgers.shifts).toBe(3)
    expect(again.guest!.room).toBe(again.host!.room)
  })
  it('changes nothing when the invited device has no space', () => {
    expect(pairUp(found({ name: 'Petr', look }), [], false)).toEqual({ host: null, guest: null, full: true })
  })
  it('reads a code typed by hand or taken from a link', () => {
    expect([' abcd', '#ABCD', 'ABC', 'AB1D'].map(readCode)).toEqual(['ABCD', 'ABCD', null, null])
  })
})

describe('a break for two', () => {
  it('lets both act at once and ends with equal copies', () => {
    const t = table()
    t.a.session.rest.act({ do: 'upgrade', upgrade: 'boots' })
    t.b.session.rest.act({ do: 'upgrade', upgrade: 'clock' })
    expect(t.b.session.rest.save.upgrades.clock).toBe(1)
    t.deliver()
    expect(t.a.stored.burgers).toMatchObject({ coins: 300, upgrades: { boots: 1, clock: 1 } })
    t.agree()
  })
  it('sells to only one when the coins do not cover both', () => {
    const t = table(g => { g.burgers.coins = 150 })
    t.a.session.rest.act({ do: 'upgrade', upgrade: 'boots' })
    expect(t.b.session.rest.act({ do: 'upgrade', upgrade: 'clock' })).toBe(true)
    t.deliver()
    expect(t.b.session.rest.save).toMatchObject({ coins: 50, upgrades: { boots: 1, clock: 0 } })
    t.agree()
  })
  it('leaves each player their own tier', () => {
    const t = table(g => { g.burgers.recipes.burger.unlocked = 3 })
    t.b.session.rest.act({ do: 'tier', recipe: 'burger', tier: 3 })
    t.deliver()
    expect(t.sides.map(s => s.session.rest.tier('burger'))).toEqual([1, 3])
    t.startShift()
    const shift = t.a.session.shift as HostShift
    shift.cook('burger', 0)
    shift.cook('burger', 1)
    expect(shift.players.map(p => p.table!.tier)).toEqual([1, 3])
  })
  it('opens only when both agree, and any change takes the consent back', () => {
    const t = table()
    t.a.session.rest.setReady(true)
    t.deliver()
    expect(t.b.session.rest.ready).toEqual([true, false])
    t.b.session.rest.act({ do: 'stock', stock: 'bun', count: 1 })
    t.b.session.rest.setReady(true)
    t.deliver()
    expect(t.a.session.rest.ready).toEqual([false, true])
    expect(t.a.screen).toBe('break')
    t.a.session.rest.setReady(true)
    t.deliver()
    expect(t.sides.map(s => s.screen)).toEqual(['shift', 'shift'])
  })
  it('ignores consent given before the latest change arrived', () => {
    const t = table()
    t.a.session.rest.setReady(true)
    t.deliver()
    t.a.session.rest.act({ do: 'stock', stock: 'bun', count: 5 })
    t.a.session.rest.setReady(true)
    t.b.session.rest.setReady(true)
    t.deliver()
    expect(t.a.session.shift).toBeNull()
    expect(t.b.session.rest.ready).toEqual([true, false])
  })
  it('cannot be used alone', () => {
    const t = table()
    t.cut()
    expect(t.a.session.rest.act({ do: 'upgrade', upgrade: 'boots' })).toBe(false)
    t.a.session.rest.setReady(true)
    expect(t.a.session.rest.ready).toEqual([false, false])
  })
  it('refuses nonsense from the other browser', () => {
    const t = table()
    for (const a of [null, { do: 'stock', stock: 'bun', count: -5 }, { do: 'upgrade', upgrade: 'toString' }, { do: 'tier', recipe: 'burger', tier: 4 }]) {
      t.a.session.receive({ t: 'act', n: 1, a })
    }
    expect(t.a.session.rest.save.coins).toBe(500)
  })
})

describe('a shift in a shared restaurant', () => {
  it('is stored on both devices as soon as it ends', () => {
    const t = table()
    t.startShift()
    t.finishShift()
    expect(t.sides.map(s => s.stored.burgers.shifts)).toEqual([1, 1])
    expect(t.b.stored.burgers.coins).toBe(550)
    t.agree()
    // The summary stays on both screens.
    expect(t.sides.map(s => s.screen)).toEqual(['shift', 'shift'])
  })
  it('goes on after the joining player reloads', () => {
    const t = table()
    t.startShift()
    const { shift } = t.a.session
    t.cut()
    t.open(1)
    t.connect()
    t.run(4)
    expect(t.a.session.shift).toBe(shift)
    expect(shift!.halt).toBeNull()
    expect(t.b.screen).toBe('shift')
  })
  it('is lost when the founder reloads, and both return to the break before it', () => {
    const t = table()
    t.startShift()
    ;(t.a.session.shift as HostShift).save.coins = 9999
    t.run(1)
    t.cut()
    t.open(0)
    t.connect()
    expect(t.b.screen).toBe('break')
    expect(t.b.session.rest.news).toEqual({ lostShift: true })
    expect(t.b.stored.burgers).toMatchObject({ coins: 500, shifts: 0 })
    t.agree()
  })
  it.each([0, 1])('ends for both when player %i leaves', who => {
    const t = table()
    t.startShift()
    t.sides[who].session.leave()
    t.deliver()
    expect(t.sides[1 - who].screen).toBe('break')
    expect(t.sides[1 - who].session.shift).toBeNull()
  })
  it('reaches a player whose connection failed right at the end', () => {
    const t = table()
    t.startShift()
    const s = t.a.session.shift as HostShift
    s.timeLeft = 0
    s.tick(0)
    t.cut()
    t.a.session.tick()
    t.connect()
    expect(t.b.stored.burgers.shifts).toBe(1)
    expect(t.b.screen).toBe('break')
    expect(t.b.session.rest.news).toBeNull()
    t.agree()
  })
  it('starts paused when someone has the game hidden', () => {
    const t = table()
    t.b.session.hide(1, true)
    t.deliver()
    t.startShift()
    expect(t.a.session.shift!.halt).toEqual({ why: 'hidden', who: 1 })
  })
})

it('the copy with more shifts wins on either device', () => {
  for (const seat of [0, 1] as Seat[]) {
    const t = table()
    t.cut()
    const ahead = clone(t.sides[seat].stored)
    ahead.burgers.shifts = 4
    ahead.burgers.coins = 777
    t.open(seat, ahead)
    t.connect()
    expect(t.sides.map(s => s.stored.burgers.coins)).toEqual([777, 777])
  }
  const copy = readCopy(found({ name: '', look }))!
  expect(isNewer({ ...copy, changes: 2 }, copy)).toBe(true)
  expect(isNewer(copy, copy)).toBe(false)
})
