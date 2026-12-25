import { describe, expect, it } from 'vitest'
import { DUTIES, PACE, PASS_ROOM, SKILLS, TRIALS, type TrialId } from '../src/papillote/content'
import { cutOff, Floor, follow, isSolid, squaresOf } from '../src/papillote/room'
import { PapilloteShift, type Job, type Party, type Work, type Worker } from '../src/papillote/shift'
import { doorOf, SEATS, type Placed, type Room, type Setup, type StaffId, type TableKind } from '../src/papillote/types'
import { seeded } from './seeded'

/** Set to true to see the numbers. */
const SHOW = false
const STEP = 0.05

// ---- Simulated players

/** `react` = seconds between two looks around. A careful one weighs what is worth doing and plans the next job just before finishing the last; the other takes the first thing they notice once they are done. */
interface Habits { react: number; careful: boolean }
const PLAYERS = { clumsy: { react: 3.5, careful: false }, good: { react: 0.6, careful: true } } satisfies Record<string, Habits>

/** Everything the player could tap now, calming included. */
const choices = (s: PapilloteShift): Work[] => [...s.open(), ...s.parties.filter(p => s.calmable(p) && !s.doer({ kind: 'calm', table: p.table! }) && !s.doer({ kind: 'order', table: p.table! }))
  .map((p): Work => ({ kind: 'calm', table: p.table!, from: p.table!, since: s.time }))]
const partyOf = (s: PapilloteShift, w: Work) => w.kind === 'cook' ? s.partyOf(w.wish) : w.kind === 'carry' ? s.partyOf(w.wishes[0]) : s.partyAt(w.table)
const tapFor = (s: PapilloteShift, w: Work) => w.kind === 'cook' ? s.tap(s.partyOf(w.wish)!.table!, w.wish.id) : s.tap(w.from)
/** What a good player would rather do first: save guests about to leave, then help where work piles up, starting with whoever has the least patience left. */
function worth(s: PapilloteShift, w: Work, all: Work[]): number {
  const p = partyOf(s, w), left = p ? p.patience : 60
  // Calm guests leave tips, so a good player does not wait until they are about to go.
  if (w.kind === 'calm') return p && left < p.maxPatience / 2 ? 120 - left : 0
  if (w.kind === 'clear' && !s.parties.some(p => p.state === 'outside')) return 10
  const helpers = s.staff.filter(x => DUTIES[x.who as StaffId].includes(w.kind as 'cook')).length, pile = all.filter(x => x.kind === w.kind).length / Math.max(helpers, 0.5)
  return 50 + pile * 10 - left / 2 + (s.time - w.since) / 2
}
function play(s: PapilloteShift, habits: Habits | null, rng: () => number, onTick = () => {}) {
  let wait = 1, ticks = 0, choice = 0, idle = 0, kinds = 0, looks = 0, options = 0
  while (!s.over && ticks < 400 / STEP) {
    s.tick(STEP)
    onTick()
    ticks++
    const now = choices(s)
    if (now.length > 1) choice++
    if (new Set(now.map(w => w.kind)).size > 1) kinds++
    if (!s.player.job) idle++
    if (!habits || (wait -= STEP) > 0) continue
    wait = habits.react * (0.7 + rng() * 0.6)
    const { job, step, left, path } = s.player, soon = habits.careful && (step === 'work' ? job?.kind !== 'cook' && left < 1 : step === 'bring' && path.length < 3)
    if (s.plans.length || (job && !soon)) continue
    looks++
    if (now.length > 1) options++
    const [best] = habits.careful ? now.map(w => ({ w, n: worth(s, w, now) })).filter(x => x.n > 0).sort((a, b) => b.n - a.n).map(x => x.w) : [now[Math.floor(rng() * now.length)]]
    if (best) tapFor(s, best)
  }
  return { ticks, choice: choice / ticks, kinds: kinds / ticks, idle: idle / ticks, options: options / Math.max(1, looks) }
}

describe('simulated shifts', () => {
  const SHIFTS = SHOW ? 40 : 12
  const average = (id: TrialId, habits: Habits | null, crowd = 1) => {
    const sum: Record<string, number> = {}
    const add = (k: string, n: number) => { sum[k] = (sum[k] ?? 0) + n / SHIFTS }
    for (let i = 0; i < SHIFTS; i++) {
      const s = new PapilloteShift({ ...TRIALS[id], crowd: (TRIALS[id].crowd ?? PACE.crowd) * crowd }, seeded(i + 1)), seen = play(s, habits, seeded(i + 1000))
      add('profit', s.result.earned - s.result.spent)
      add('served', s.stats.served)
      add('lost', s.stats.lost)
      add('mood', s.stats.mood / Math.max(1, s.stats.parties))
      add('length', s.time)
      add('choice', seen.choice)
      add('kinds', seen.kinds)
      add('idle', seen.idle)
      add('options', seen.options)
      add('p_cook', s.practice.cook)
      add('p_table', s.practice.table)
      add('p_carry', s.player.carried)
      for (const w of s.staff) add(w.who, w.busy / s.time)
      for (const [k, v] of Object.entries(s.waits)) add('w_' + k, v)
    }
    if (SHOW) console.log(id, habits ? (habits.careful ? 'good  ' : 'clumsy') : 'nobody', `×${crowd}`, Object.entries(sum).map(([k, v]) => `${k} ${v.toFixed(v < 5 ? 2 : 0)}`).join('  '))
    return sum
  }
  for (const id of ['start', 'grown'] as const) it(`helping pays off in the ${id} room`, () => {
    const nobody = average(id, null), clumsy = average(id, PLAYERS.clumsy), good = average(id, PLAYERS.good)
    // The staff manage quiet times on their own, but not a rush.
    const quiet = average(id, null, 0.5), rush = average(id, null, 1.4)
    expect(quiet.lost / (quiet.lost + quiet.served)).toBeLessThan(0.08)
    expect(rush.lost / (rush.lost + rush.served)).toBeGreaterThan(0.25)
    expect(clumsy.profit).toBeGreaterThan(nobody.profit * 1.1)
    expect(good.profit).toBeGreaterThan(clumsy.profit * (id === 'start' ? 1.02 : 1.08))
  }, 30_000)
})

// ---- Finding the way

const item = (id: number, kind: Placed['kind'], x: number, y: number, level: 1 | 2 = 1): Placed => ({ id, kind, x, y, level })
describe('the room', () => {
  const room = (...items: Placed[]): Room => ({ cols: 8, rows: 5, edge: 3, items })
  it('the way goes around things, never through a corner, and takes the shortest side', () => {
    const floor = new Floor(room(item(1, 'pass', 3, 1), item(2, 'pass', 3, 2), item(3, 'pass', 3, 3)))
    const way = floor.path({ x: 2, y: 1 }, [{ x: 4, y: 1 }])!
    expect(way[0]).toEqual({ x: 2, y: 1 })
    expect(way[way.length - 1]).toEqual({ x: 4, y: 1 })
    expect(way).toContainEqual({ x: 3, y: 0 })
    way.slice(1).forEach((b, i) => {
      const a = way[i]
      expect(Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y))).toBe(1)
      for (const s of [b, { x: a.x, y: b.y }, { x: b.x, y: a.y }]) expect(floor.isFree(s)).toBe(true)
    })
  })
  it('goes straight on from between two squares when the aim changes', () => {
    expect(new Floor(room()).path({ x: 1.4, y: 2 }, [{ x: 5, y: 2 }])![0]).toEqual({ x: 2, y: 2 })
    expect(new Floor(room()).path({ x: 1.4, y: 2 }, [{ x: 0, y: 2 }])![0]).toEqual({ x: 1, y: 2 })
  })
  it('things are used from the reachable squares next to them', () => {
    // The stove in the corner is walled off by two boards.
    const boxed = room(item(1, 'stove', 0, 0), item(2, 'board', 1, 0), item(3, 'board', 0, 1), item(4, 'table2', 4, 0))
    const floor = new Floor(boxed)
    expect(floor.beside(boxed.items[0])).toEqual([])
    expect(floor.beside(boxed.items[1])).toHaveLength(2)
    expect(cutOff(boxed).map(i => i.id)).toEqual([1])
    expect(cutOff(room(item(1, 'stove', 0, 0), item(2, 'lamp', 7, 2)))).toHaveLength(1)
    expect(floor.path({ x: 5, y: 3 }, [{ x: 0, y: 0 }])).toBeNull()
  })
  it('carpets and pictures are no obstacle', () => {
    expect(new Floor(room(item(1, 'carpet', 4, 1), item(2, 'picture', 2, -1))).squares).toHaveLength(40)
  })
  it('a person walks at an even speed around bends', () => {
    const p = { at: { x: 0, y: 0 }, path: [{ x: 1, y: 0 }, { x: 1, y: 1 }] }
    expect(follow(p, 1.5)).toBe(1.5)
    expect(p.at).toEqual({ x: 1, y: 0.5 })
    expect(follow(p, 1.5)).toBe(0.5)
    expect(p.path).toEqual([])
  })
  it.each(['start', 'grown'] as const)('everything in the %s room can be reached', id => expect(cutOff(TRIALS[id].room)).toEqual([]))
})

// ---- Rules

const none: Setup = { ...TRIALS.start, staff: [] }
/** Waits for one party of a given size; nobody else comes after it. */
function withGuests(setup: Setup, size: number, seed = 1, state: Party['state'] = 'ready') {
  for (; ; seed++) {
    const s = new PapilloteShift(setup, seeded(seed))
    until(s, () => s.parties.length > 0)
    if (s.parties[0].guests.length !== size) continue
    ;(s as unknown as { nextIn: number }).nextIn = 1e9
    until(s, () => s.parties[0].state === state)
    return s
  }
}
function until(s: PapilloteShift, what: () => unknown, limit = 120) {
  for (let t = 0; !what(); t += STEP) {
    if (t > limit) throw new Error('It never happened')
    s.tick(STEP)
  }
}
const run = (s: PapilloteShift, seconds: number) => { for (let t = 0; t < seconds; t += STEP) s.tick(STEP) }
const [, board, pass] = TRIALS.start.room.items
const only = (staff: 'rene' | 'vendy') => ({ ...TRIALS.start, staff: [{ id: staff, skills: SKILLS[staff] }] })

describe('guests', () => {
  it('sit down at the smallest free table that is big enough', () => {
    const { room } = TRIALS.grown
    const kind = (p: Party) => room.items.find(i => i.id === p.table)!.kind
    for (const [size, table] of [[1, 'table2'], [2, 'table2'], [3, 'table4'], [5, 'table6']] as const) {
      const s = withGuests({ ...TRIALS.grown, staff: [] }, size)
      expect(kind(s.parties[0])).toBe(table)
      expect(new Set(s.parties[0].guests.map(g => `${g.at.x} ${g.at.y}`)).size).toBe(size)
    }
  })
  it('order at once, get dishes one by one, eat, pay and leave a table to clear', () => {
    const s = withGuests(none, 2), [party] = s.parties, table = party.table!
    s.tap(table)
    until(s, () => party.state === 'ordered')
    const price = party.wishes.reduce((n, w) => n + w.dish.price, 0), cost = party.wishes.reduce((n, w) => n + w.dish.cost, 0)
    s.tap(table, party.wishes[0].id)
    until(s, () => party.wishes[0].place === 'pass')
    s.tap(pass.id)
    until(s, () => party.wishes[0].place === 'eating')
    s.tap(table, party.wishes[1].id)
    until(s, () => party.wishes[1].place === 'pass')
    s.tap(table, party.wishes[1].id)
    until(s, () => !s.parties.length)
    expect(s.result.tips).toBeGreaterThan(0)
    expect(s.result).toMatchObject({ earned: price + s.result.tips!, spent: cost, served: 2, lost: 0, practice: { cook: 2, table: 1 } })
    expect(s.used.has(table)).toBe(true)
    s.tap(table)
    until(s, () => !s.used.size)
    expect(s.result.practice.table).toBe(2)
    expect(s.result.practice.walk).toBeGreaterThan(10)
  })
  it('lose patience with every wait and get part of it back once when calmed', () => {
    const s = withGuests(none, 2), [party] = s.parties, table = party.table!
    expect(s.calmable(party)).toBe(false)
    until(s, () => s.calmable(party))
    // Waiting for somebody to take the order: that comes first, so the calming goes to a table that has ordered.
    s.tap(table)
    until(s, () => party.state === 'ordered')
    const before = party.patience
    s.tap(table)
    until(s, () => party.calmed)
    expect(party.patience).toBeGreaterThan(before)
    until(s, () => party.patience < party.maxPatience * 0.3)
    s.drain()
    s.tap(table)
    expect(s.drain()).toEqual([{ type: 'refused', why: 'calmed' }])
    until(s, () => !s.parties.length)
    expect(s.stats).toMatchObject({ lost: 2, earned: 0, spent: 0 })
    expect(s.used.size).toBe(0)
  })
  it('pay only for what they got when they leave cross', () => {
    const s = withGuests(none, 2), [party] = s.parties, table = party.table!
    s.tap(table)
    until(s, () => party.state === 'ordered')
    s.tap(table, party.wishes[0].id)
    until(s, () => party.wishes[0].place === 'pass')
    s.tap(pass.id)
    until(s, () => !s.parties.length)
    expect(s.stats).toMatchObject({ served: 1, lost: 1, earned: party.wishes[0].dish.price })
    expect(s.used.has(table)).toBe(true)
  })
  it('finish their meal after closing time, and nobody new comes', () => {
    const s = new PapilloteShift(TRIALS.grown, seeded(3))
    until(s, () => s.closed, 200)
    const inside = s.parties.map(p => p.id)
    expect(inside.length).toBeGreaterThan(0)
    until(s, () => { expect(s.parties.every(p => inside.includes(p.id))).toBe(true); return s.over })
    expect(s.time).toBeGreaterThan(PACE.shiftLength)
    expect(s.drain().filter(e => e.type === 'end')).toHaveLength(1)
  })
})

describe('staff', () => {
  it('take what has waited the longest', () => {
    const s = new PapilloteShift(TRIALS.grown, seeded(1)), [rene] = s.staff
    for (let t = 0; t < 150; t += STEP) {
      const before = rene.job, open = s.open().filter(w => w.kind !== 'cook')
      s.tick(STEP)
      const { job } = rene
      // Work that came up during the very step cannot be older.
      if (job && job !== before && open.length) expect(job.since).toBeLessThanOrEqual(open[0].since)
    }
  })
  it('keep their work: the player cannot take it over', () => {
    const s = withGuests(only('rene'), 2)
    until(s, () => s.staff[0].job)
    s.drain()
    s.tap(s.parties[0].table!)
    expect(s.plans).toEqual([])
    expect(s.drain()).toEqual([{ type: 'refused', why: 'taken' }])
  })
  it('leave planned work alone until it is called off', () => {
    const slow = new PapilloteShift(TRIALS.start, seeded(1))
    slow.player.skills = { ...SKILLS.player, walk: 1e-6 }
    until(slow, () => slow.open().some(w => w.kind === 'cook'))
    for (const w of slow.open()) if (w.kind === 'cook') slow.tap(w.from, w.wish.id)
    const mine = slow.cancellable().flatMap(j => j.kind === 'cook' ? [j] : [])
    expect(mine.length).toBeGreaterThan(0)
    run(slow, 8)
    for (const j of mine) expect(j.wish.place).toBe('wanted')
    for (const j of mine) slow.cancel(j.id)
    expect(slow.cancellable()).toEqual([])
    until(slow, () => mine.some(j => j.wish.place !== 'wanted' || !slow.partyOf(j.wish)))
  })
  it('a cook with nothing to do goes back to the station they used last, and turns around for new work', () => {
    const s = withGuests(only('vendy'), 1), [vendy] = s.staff, [party] = s.parties
    const byStation = () => { const { x, y } = vendy.station!; return Math.abs(vendy.at.x - x) + Math.abs(vendy.at.y - y) <= 1.01 }
    s.tap(party.table!)
    until(s, () => party.wishes[0]?.place === 'pass' && !vendy.job)
    expect(byStation()).toBe(false)
    until(s, () => byStation() && !vendy.path.length)
    run(s, 3)
    expect(byStation()).toBe(true)
    // On the way back again, and an order comes up.
    vendy.at = { x: vendy.at.x, y: vendy.at.y + 2 }
    run(s, STEP * 2)
    expect(vendy.path.length).toBeGreaterThan(0)
    const wish = party.wishes[0]
    ;(s as unknown as { move(w: typeof wish, to: 'wanted'): void }).move(wish, 'wanted')
    wish.pass = null
    run(s, 1)
    expect(vendy.job?.kind).toBe('cook')
  })
  it('a better station and training make the work faster', () => {
    const time = (setup: Setup) => {
      const s = withGuests(setup, 1), [party] = s.parties
      s.tap(party.table!)
      until(s, () => party.state === 'ordered')
      s.tap(party.table!, party.wishes[0].id)
      until(s, () => party.wishes[0].place === 'cooking')
      return s.player.total / party.wishes[0].dish.seconds
    }
    expect(time(none)).toBe(1)
    expect(time({ ...none, room: { ...none.room, items: none.room.items.map(i => ({ ...i, level: 2 as const })) } })).toBeCloseTo(1 / 1.4)
    expect(time({ ...none, player: { ...SKILLS.player, cook: 1.16 } })).toBeCloseTo(1 / 1.16)
  })
})

describe('plans of the player', () => {
  const ordered = (setup: Setup, size = 2) => {
    const s = withGuests(setup, size), [party] = s.parties
    s.tap(party.table!)
    until(s, () => party.state === 'ordered')
    s.drain()
    return { s, party }
  }
  it('are done one after another, and a second tap calls one off', () => {
    const { s, party } = ordered(none), [a, b] = party.wishes
    s.tap(party.table!, a.id)
    s.tap(party.table!, b.id)
    expect(s.cancellable()).toHaveLength(2)
    s.tap(party.table!, a.id)
    expect(s.cancellable().map(j => j.kind === 'cook' && j.wish)).toEqual([b])
    until(s, () => b.place === 'pass')
    expect(a.place).toBe('wanted')
    // It can be taken again.
    s.tap(party.table!, a.id)
    until(s, () => a.place === 'pass')
  })
  it('what has started cannot be called off', () => {
    const { s, party } = ordered(none)
    s.tap(party.table!, party.wishes[0].id)
    until(s, () => party.wishes[0].place === 'cooking')
    s.cancel(s.player.job!.id)
    s.tap(party.table!, party.wishes[0].id)
    expect(s.player.job).not.toBeNull()
  })
  it('there is only so much room for them', () => {
    const s = withGuests({ ...TRIALS.grown, staff: [] }, 6), [party] = s.parties
    s.tap(party.table!)
    until(s, () => party.state === 'ordered')
    s.drain()
    for (const w of party.wishes) s.tap(party.table!, w.id)
    expect(s.plans).toHaveLength(PACE.plans)
    expect(s.drain().pop()).toEqual({ type: 'refused', why: 'plansFull' })
  })
  it('two plates from one pass make one trip', () => {
    const { s, party } = ordered(none), [a, b] = party.wishes
    for (const w of [a, b]) s.tap(party.table!, w.id)
    until(s, () => b.place === 'pass')
    s.tap(party.table!, a.id)
    s.tap(party.table!, b.id)
    expect(s.cancellable()).toHaveLength(1)
    until(s, () => b.place === 'eating')
    expect(a.place).toBe('eating')
    expect(s.player.carried).toBe(2)
  })
  it('a dish waits for a taken station while the player does something else', () => {
    const { s, party } = ordered(only('vendy')), taken = s.staff[0]
    until(s, () => taken.job)
    const kind = s.setup.room.items.find(i => i === taken.job!.station)!.kind
    const other = party.wishes.find(w => s.doer(w)?.worker !== taken)!
    other.dish = s.menu.find(d => d.station === kind)!
    s.tap(party.table!, other.id)
    until(s, () => other.place === 'cooking')
    expect(s.player.job?.kind).toBe('cook')
  })
})

describe('nobody gets stuck', () => {
  /** Two dishes cooked by the player fill the only pass. */
  const fullPass = (setup: Setup) => {
    const s = withGuests({ ...setup, room: TRIALS.start.room, menu: TRIALS.start.menu }, 2), [party] = s.parties
    s.tap(party.table!)
    until(s, () => party.state === 'ordered')
    for (const w of party.wishes) s.tap(party.table!, w.id)
    until(s, () => party.wishes.every(w => w.place === 'pass'))
    party.patience = party.maxPatience = 1000
    return { s, party }
  }
  const another = (s: PapilloteShift) => {
    ;(s as unknown as { nextIn: number }).nextIn = 0
    until(s, () => s.parties.length > 1 && s.parties[1].state === 'ready')
    ;(s as unknown as { nextIn: number }).nextIn = 1e9
    s.parties[1].patience = s.parties[1].maxPatience = 1000
    s.tap(s.parties[1].table!)
    until(s, () => s.parties[1].state === 'ordered')
    return s.parties[1]
  }
  it('with a full pass the player takes the dish straight to the guest', () => {
    const { s } = fullPass(none), next = another(s)
    s.tap(next.table!, next.wishes[0].id)
    until(s, () => next.wishes[0].place === 'eating')
    expect(s.platesOn(pass.id)).toHaveLength(PASS_ROOM[1])
  })
  it('with a full pass a cook waits and goes on as soon as there is a place', () => {
    const { s } = fullPass(none), next = another(s)
    const vendy: Worker = { ...s.player, who: 'vendy', skills: SKILLS.vendy, at: { x: 1, y: 2 }, path: [], job: null }
    s.staff.push(vendy)
    until(s, () => next.wishes.some(w => w.place === 'held'))
    run(s, 10)
    expect(next.wishes.some(w => w.place === 'held')).toBe(true)
    s.tap(pass.id)
    until(s, () => next.wishes.some(w => w.place === 'pass'))
    expect(vendy.job?.kind === 'cook' && vendy.job.wish.place === 'held').toBe(false)
  })
  for (const place of ['wanted', 'cooking', 'held', 'pass', 'tray'] as const) it(`a table leaving while its food is ${place} frees everybody`, () => {
    const s = withGuests(none, 1), [party] = s.parties
    s.tap(party.table!)
    until(s, () => party.state === 'ordered')
    const [w] = party.wishes
    s.tap(party.table!, w.id)
    if (place === 'tray') { until(s, () => w.place === 'pass'); s.tap(pass.id) }
    until(s, () => w.place === place)
    ;(s as unknown as { leave(p: Party): void }).leave(party)
    s.tick(STEP)
    s.tick(STEP)
    expect(s.player.job).toBeNull()
    expect(s.cancellable()).toEqual([])
    expect(s.platesOn(pass.id)).toEqual([])
    expect(s.stats.spent).toBe(place === 'wanted' ? 0 : w.dish.cost)
    expect(s.stats.wasted).toBe(s.stats.spent)
    // The station and the pass work again.
    ;(s as unknown as { nextIn: number }).nextIn = 0
    until(s, () => s.parties[0]?.state === 'ready')
    s.tap(s.parties[0].table!)
    until(s, () => s.parties[0].state === 'ordered')
    const [next] = s.parties[0].wishes
    s.tap(s.parties[0].table!, next.id)
    until(s, () => next.place === 'pass')
  })
  it('a room without a pass, a station or a table simply stays empty', () => {
    for (const kind of ['pass', 'stove', 'table2'] as const) {
      const items = TRIALS.start.room.items.filter(i => i.kind !== kind && !(kind === 'stove' && i === board))
      const s = new PapilloteShift({ ...TRIALS.start, room: { ...TRIALS.start.room, items } }, seeded(1))
      until(s, () => s.over, 200)
      expect(s.result).toMatchObject({ earned: 0, spent: 0, served: 0, lost: 0 })
    }
  })

  /** A room thrown together at random. Some things in it may be out of reach. */
  function anyRoom(rng: () => number): Room {
    const big = rng() < 0.5, cols = big ? 16 : 10, rows = big ? 9 : 7, edge = 2 + Math.floor(rng() * 4), taken = new Set<string>(), items: Placed[] = []
    const door = doorOf({ cols, rows })
    taken.add(`${door.x} ${door.y}`)
    const put = (kind: Placed['kind'], from: number, to: number) => {
      const thing = item(items.length + 1, kind, from + Math.floor(rng() * (to - from)), Math.floor(rng() * rows), rng() < 0.3 ? 2 : 1)
      const squares = squaresOf(thing)
      if (squares.some(s => s.x >= cols || s.y >= rows || taken.has(`${s.x} ${s.y}`))) return
      for (const s of squares) if (isSolid(kind)) taken.add(`${s.x} ${s.y}`)
      items.push(thing)
    }
    for (let i = 0; i < (big ? 9 : 5); i++) put((['stove', 'oven', 'grill', 'board'] as const)[i % 4], 0, edge)
    for (let i = 0; i < 4; i++) put('pass', edge, edge + 1)
    for (let i = 0; i < (big ? 12 : 6); i++) put((['table2', 'table4', 'table6', 'flowers'] as const)[Math.floor(rng() * 4)], edge + 1, cols - 1)
    return { cols, rows, edge, items }
  }
  /** What must hold at every moment. Returns what does not; one `expect` for each would take ages. */
  function wrong(s: PapilloteShift): string | undefined {
    const wishes = s.parties.flatMap(p => p.wishes), workers = [s.player, ...s.staff]
    const doing = [...workers.flatMap(w => w.job ? [w.job] : []), ...s.plans]
    const keys = doing.flatMap((j: Job) => j.kind === 'cook' ? [`w${j.wish.id}`] : j.kind === 'carry' ? j.wishes.map(w => `w${w.id}`) : [`${j.kind}${j.table}`])
    if (new Set(keys).size < keys.length) return 'two people have the same work'
    const stations = doing.flatMap(j => j.station ? [j.station.id] : [])
    if (new Set(stations).size < stations.length) return 'two people cook at one station'
    if (wishes.some(w => ['cooking', 'held', 'tray'].includes(w.place) && !s.doer(w))) return 'a dish floats in the air'
    if (s.setup.room.items.some(i => i.kind === 'pass' && wishes.filter(w => w.pass === i.id).length > PASS_ROOM[i.level])) return 'a pass holds too much'
    if (s.parties.some(p => p.table !== null && p.guests.length > SEATS[s.thing(p.table).kind as TableKind])) return 'somebody has no chair'
    for (const { at } of workers) for (const x of [Math.floor(at.x), Math.ceil(at.x)]) for (const y of [Math.floor(at.y), Math.ceil(at.y)]) if (!s.floor.isFree({ x, y })) return 'somebody walks through things'
  }
  it('holds with a wild player in random rooms, with and without staff', () => {
    let served = 0
    for (let seed = 1; seed <= 120; seed++) {
      const rng = seeded(seed * 77), all = TRIALS.grown.staff
      const setup: Setup = { ...TRIALS.grown, room: anyRoom(rng), staff: all.filter(() => rng() < 0.8), crowd: 6 + rng() * 25, player: { walk: 0.5 + rng(), cook: 0.5 + rng(), table: 1, hands: 1 + Math.floor(rng() * 3) } }
      const s = new PapilloteShift(setup, rng), step = 0.02 + rng() * 0.08
      const same = new Map<Worker, { key: string; since: number }>()
      while (!s.over) {
        s.tick(step)
        const fault = wrong(s)
        if (fault) throw new Error(`${fault}, seed ${seed}, ${s.time.toFixed(1)} s`)
        if (rng() < 0.15) {
          const thing = setup.room.items[Math.floor(rng() * setup.room.items.length)], wishes = s.partyAt(thing?.id)?.wishes ?? []
          if (thing) s.tap(thing.id, wishes[Math.floor(rng() * (wishes.length + 1))]?.id)
        }
        const mine = s.cancellable()
        if (mine.length && rng() < 0.03) s.cancel(mine[Math.floor(rng() * mine.length)].id)
        // Nobody stays on one thing for long, except a cook with a full pass and nobody to empty it.
        for (const w of [s.player, ...s.staff]) {
          const key = w.job ? `${w.job.id} ${w.step} ${w.job.kind === 'carry' ? w.job.wishes.length : ''}` : ''
          if (same.get(w)?.key !== key) same.set(w, { key, since: s.time })
          const waits = w.job?.kind === 'cook' && w.step === 'bring' && w.job.wish.pass === null
          if (w.job && !waits && s.time - same.get(w)!.since > 50) throw new Error(`${w.who} is stuck, seed ${seed}, ${key}`)
        }
        if (s.time > PACE.shiftLength + 200) throw new Error(`the shift never ends, seed ${seed}`)
      }
      expect(s.parties).toEqual([])
      expect([s.player, ...s.staff].every(w => !w.job || w.job.kind === 'clear')).toBe(true)
      const { earned, spent } = s.result
      expect(earned).toBeGreaterThanOrEqual(0)
      expect(spent).toBeGreaterThanOrEqual(s.stats.wasted)
      served += s.stats.served
    }
    expect(served).toBeGreaterThan(500)
  }, 60000)
  it('the same seed plays the same shift', () => {
    const play1 = () => { const s = new PapilloteShift(TRIALS.grown, seeded(5)); play(s, PLAYERS.good, seeded(6)); return { ...s.result, time: s.time } }
    expect(play1()).toEqual(play1())
  })
})
