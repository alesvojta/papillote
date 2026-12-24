import { describe, expect, it } from 'vitest'
import { newSave, parseSave } from '../src/game/save'
import { RECIPES } from '../src/game/content'
import { GuestShift } from '../src/net/guestShift'
import { HostShift } from '../src/net/hostShift'
import { readCommand, type FromHost, type Person } from '../src/net/protocol'
import { seeded } from './seeded'

const people: Person[] = ['A', 'B'].map(name => ({ name, look: newSave().look }))

/** Two browsers joined by a wire that delivers `late` frames later. */
function pair(late = 0) {
  const air: { due: number; go: () => void }[] = []
  let frame = 0, largest = 0
  const wire = (deliver: (m: any) => void) => ({
    together: true, online: true, replaced: false,
    send(m: object) {
      const text = JSON.stringify(m)
      largest = Math.max(largest, text.length)
      air.push({ due: frame + late, go: () => deliver(JSON.parse(text)) })
    },
  })
  const toGuest = wire(m => guest.receive(m as FromHost))
  const toHost = wire(m => m.t === 'cmd' ? host.command(m.n, m.c) : m.t === 'pause' ? host.pause(1) : host.resume())
  const host: HostShift = new HostShift(newSave(), toGuest, people, undefined, seeded(4))
  const guest = new GuestShift(parseSave(JSON.stringify(newSave()))!, toHost, people)
  const events: { host: string[]; guest: string[] } = { host: [], guest: [] }
  const run = (seconds: number) => {
    for (let i = 0; i < seconds * 20; i++) {
      frame++
      for (const m of air.splice(0).filter(m => m.due <= frame || !air.push(m))) m.go()
      host.tick(0.05)
      guest.tick(0.05)
      events.host.push(...host.drain().map(e => e.type))
      events.guest.push(...guest.drain().map(e => e.type))
    }
  }
  return { host, guest, run, events, toGuest, toHost, size: () => largest }
}
const ready = (late = 0) => { const p = pair(late); p.run(4 + late / 10); return p }

describe.each([['at once', 0], ['0.2 s late', 4]])('a guest whose messages arrive %s', (_, late) => {
  it('cooks and delivers, and both browsers agree', () => {
    const p = ready(late)
    p.run(2)
    const { recipe } = p.guest.orders[0]
    p.guest.send({ kind: 'table', recipe })
    expect(p.guest.players[1].queue).toHaveLength(1)
    p.run(4)
    const table = () => p.guest.players[1].table!
    for (const step of RECIPES[recipe].steps) {
      const before = table().picked.length
      expect(p.guest.pick(table().items.find(i => i.item === step)!.id)).toBe(true)
      expect(table().picked).toHaveLength(before + 1)
      p.run(0.1)
      if (p.guest.players[1].table) expect(table().picked).toHaveLength(before + 1)
    }
    p.run(1)
    expect(p.host.plates).toHaveLength(1)
    p.guest.send({ kind: 'plate', id: p.guest.plates[0].id })
    p.guest.send({ kind: 'pass' })
    p.run(5)
    expect(p.host.players[1]).toMatchObject({ cooked: 1, served: 1 })
    expect(p.guest.players[1]).toMatchObject({ cooked: 1, served: 1, queue: [] })
    expect(p.guest.save.coins).toBe(p.host.save.coins)
    // Heard once each, although both browsers know about every pick.
    expect(p.events.guest.filter(e => e === 'pick')).toHaveLength(RECIPES[recipe].steps.length)
    expect(p.events.guest.filter(e => e === 'served')).toHaveLength(1)
  })

  it('counts a wrong pick once', () => {
    const p = ready(late)
    p.guest.cook('burger')
    p.run(1)
    const t = p.guest.players[1].table!
    expect(p.guest.pick(t.items.find(i => !RECIPES.burger.steps.includes(i.item))!.id)).toBe(false)
    p.run(1)
    expect(p.host.players[1].table!.mistakes).toBe(1)
    expect(p.guest.players[1].table!.mistakes).toBe(1)
  })
})

describe('standing still', () => {
  it('starts with a countdown, and anyone may pause and resume', () => {
    const p = pair()
    p.run(1)
    expect(p.guest.halt).toMatchObject({ why: 'count' })
    p.run(3)
    expect(p.host.halt).toBeNull()
    p.guest.pause()
    p.run(0.2)
    const { timeLeft } = p.host
    expect(p.host.halt).toEqual({ why: 'paused', who: 1 })
    p.run(2)
    expect(p.host.timeLeft).toBe(timeLeft)
    p.host.resume()
    p.run(3.2)
    expect(p.guest.halt).toBeNull()
  })

  it('cannot go on while anyone has the game hidden', () => {
    const p = ready()
    p.host.hide(1, true)
    p.host.hide(0, true)
    p.host.hide(1, false)
    p.guest.resume()
    p.run(4)
    expect(p.host.halt).toEqual({ why: 'hidden', who: 0 })
    p.host.hide(0, false)
    expect(p.host.halt).toMatchObject({ why: 'paused' })
  })

  it('goes on by itself after a reload, which first looks like hiding the game', () => {
    const p = ready()
    p.host.hide(1, true)
    p.toGuest.together = false
    p.run(0.5)
    p.toGuest.together = true
    p.run(0.1)
    p.host.hide(1, false)
    p.run(4)
    expect(p.host.halt).toBeNull()
  })

  it('waits for a lost player and goes on where it stopped', () => {
    const p = ready()
    p.host.cook('burger')
    p.toGuest.together = false
    p.run(5)
    const { timeLeft } = p.host
    p.run(5)
    expect(p.host.halt).toEqual({ why: 'wait' })
    expect(p.host.timeLeft).toBe(timeLeft)
    // A click made just before the outage never arrives and must not haunt the guest.
    p.guest.send({ kind: 'bin' })
    p.toGuest.together = true
    p.guest.restart()
    p.host.welcome()
    p.run(4)
    expect(p.host.halt).toBeNull()
    expect(p.guest.players[0].table!.recipe).toBe('burger')
  })
})

it('tells the guest about the end even when the news itself got lost', () => {
  const p = ready()
  p.host.timeLeft = 0
  p.host.tick(0)
  p.host.drain()
  p.guest.restart()
  p.host.welcome()
  p.run(1)
  expect(p.guest.over).toBe(true)
  expect(p.events.guest).toContain('end')
})

it('fits every message through the relay', () => {
  const p = ready()
  p.run(40)
  p.host.cook('burger')
  p.guest.cook('fries')
  for (let i = 0; i < 6; i++) p.host.stats.tierUps.push({ recipe: 'mushroomburger', tier: 2 })
  p.run(1)
  expect(p.size()).toBeLessThan(6000)
})

it('refuses commands that make no sense', () => {
  const p = ready()
  for (const c of [null, 5, {}, { do: 'cook', recipe: 'toString' }, { do: 'pick', item: 'x' }, { do: 'send', target: { kind: 'plate' } }, { do: 'send', target: { kind: 'counter', slot: 3 } },
    { do: 'send', target: { kind: 'crate', stock: '__proto__' } }, { do: 'use', powerup: 'gun' }, { do: 'over' }]) expect(readCommand(c)).toBeNull()
  expect(readCommand({ do: 'send', target: { kind: 'table', recipe: 'burger', spot: 7, extra: 1 } })).toEqual({ do: 'send', target: { kind: 'table', recipe: 'burger' } })
  // Known, but not on the menu.
  p.host.command(1, { do: 'cook', recipe: 'farmburger' })
  expect(p.host.players[1].table).toBeNull()
})
