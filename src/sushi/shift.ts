/** One shift in the sushi bar, without any drawing. The view sends commands, calls `tick` and drains events. */
import type { Tier } from '../game/content'
import { practise } from '../game/mastery'
import { wasteFine } from '../game/save'
import { emergencyCost, missingFor, platePrice, rollCost, setupOf, type SushiSave } from './save'
import { DROP, PACE, ROLL_TIER, rollNeeds, ROLLS, SEATS, type Kind, type Setup } from './content'

export interface Plate { id: number; kind: Kind; crooked: boolean; /** What a guest pays for it. */ price: number; /** Laps travelled. */ age: number; /** On its last lap, which always leads past every guest. */ last: boolean }
export interface Guest {
  id: number; seat: number; face: number
  /** Everything they will want, in order; the first one not on the stack is the craving. */
  wants: Kind[]
  stack: Plate[]
  /** What they are eating and for how much longer. */
  plate: Plate | null; eating: number
  patience: number
}
export interface Roll {
  id: number; kind: Kind; tier: Tier
  /** Seconds the knife takes to cross it. */
  sweep: number
  marks: { at: number; cut: number | null; precise: boolean }[]
  /** The knife above the roll, 0 to 1, and which way it goes. */
  knife: number; way: 1 | -1
  /** Seconds until the next cut counts. */
  pause: number
}
export type SushiEvent =
  | { type: 'arrived' | 'lost' | 'took'; guest: Guest }
  | { type: 'paid'; guest: Guest; sum: number; bonus: number }
  | { type: 'cut'; precise: boolean }
  | { type: 'tierUp'; kind: Kind; tier: Tier }
  | { type: 'rolled' | 'landed' | 'spoiled' | 'full' | 'bought' | 'noMoney' | 'end' }

export class SushiShift {
  timeLeft = PACE.shiftLength
  over = false
  /** Earned so far, before anything spent. The save gets it only when the shift ends, so an unfinished one changes nothing. */
  coins = 0
  readonly setup: Setup
  readonly stock: SushiSave['stock']
  /** Rolls practised so far; like the coins, the save gets them at the end. */
  readonly stars: SushiSave['stars']
  readonly tierUps: { kind: Kind; tier: Tier }[] = []
  guests: Guest[] = []
  roll: Roll | null = null
  /** The roll to cut next, chosen ahead. */
  next: Kind | null = null
  /** Cut plates waiting for a free place on the belt. */
  waiting: Plate[] = []
  belt: (Plate | null)[]
  /** Laps the belt has made. */
  turn = 0
  /** `waste` is the fine for spoiled plates, paid at the end. */
  readonly stats = { plates: 0, guests: 0, whole: 0, lost: 0, crooked: 0, spoiled: 0, earned: 0, bonus: 0, emergency: 0, waste: 0 }

  private readonly before: number
  private ids = 0
  private nextIn = 0.5
  /** What the ingredients of spoiled plates cost, four times over, since a roll makes four. */
  private wasted = 0
  private events: SushiEvent[] = []

  constructor(private save: SushiSave, private rng: () => number = Math.random) {
    this.setup = setupOf(save)
    this.stock = { ...save.stock }
    this.stars = structuredClone(save.stars)
    this.before = save.coins
    this.belt = Array(PACE.places).fill(null)
  }
  drain() {
    const out = this.events
    this.events = []
    return out
  }
  /** Everything there is to spend right now. */
  get purse() { return this.before + this.coins - this.stats.emergency - this.stats.waste }
  /** Where a place on the belt is now, as a share of the way around. */
  at(place: number) { return (place / this.belt.length + this.turn) % 1 }
  craving(g: Guest): Kind | null { return g.plate ? null : g.wants[g.stack.length] ?? null }
  /** What comes after the craving, or after the plate being eaten. */
  later(g: Guest): Kind | null { return g.wants[g.stack.length + 1] ?? null }

  // ---- Commands

  /**
   * Puts a roll on the board, or plans it as the next one; a second click cancels the plan.
   * Missing ingredients are bought on the spot, for more than between shifts.
   */
  choose(kind: Kind) {
    if (this.over || !this.setup.kinds.includes(kind)) return
    if (this.next === kind) { this.next = null; return }
    if (!this.buyMissing(kind)) return
    this.next = kind
    this.startRoll()
  }
  private buyMissing(kind: Kind): boolean {
    const missing = missingFor(this.stock, kind), price = emergencyCost(missing)
    if (!missing.length) return true
    if (this.purse < price) { this.events.push({ type: 'noMoney' }); return false }
    this.stats.emergency += price
    for (const i of missing) this.stock[i]++
    this.events.push({ type: 'bought' })
    return true
  }
  /** Cuts where the knife is. It counts for the nearest mark left. */
  cut() {
    const r = this.roll
    if (!r || r.pause > 0 || this.over) return
    const mark = r.marks.filter(m => m.cut === null).sort((a, b) => Math.abs(a.at - r.knife) - Math.abs(b.at - r.knife))[0]
    mark.cut = r.knife
    mark.precise = Math.abs(mark.at - r.knife) <= this.setup.tolerance
    r.pause = PACE.cutPause
    this.events.push({ type: 'cut', precise: mark.precise })
    if (r.marks.some(m => m.cut === null)) return
    // Each bad cut spoils the look of one plate; the last piece is always fine. Stars add nothing to a crooked one.
    const price = platePrice(r.kind, r.tier), cheap = Math.round(ROLLS[r.kind].price * PACE.crookedPay)
    this.waiting = [...r.marks.map(m => !m.precise), false]
      .map(crooked => ({ id: ++this.ids, kind: r.kind, crooked, price: crooked ? cheap : price, age: 0, last: false }))
    this.stats.crooked += this.waiting.filter(p => p.crooked).length
    if (r.marks.every(m => m.precise) && practise(this.stars[r.kind], r.tier)) {
      const up = { kind: r.kind, tier: this.stars[r.kind].unlocked }
      this.tierUps.push(up)
      this.events.push({ type: 'tierUp', ...up })
    }
    this.roll = null
    this.load()
    if (this.waiting.length) this.events.push({ type: 'full' })
    this.startRoll()
  }

  // ---- Time

  tick(dt: number) {
    if (this.over) return
    this.timeLeft = Math.max(0, this.timeLeft - dt)
    this.tickKnife(dt)
    this.tickBelt(dt)
    this.tickGuests(dt)
    this.load()
    this.startRoll()
    if (this.timeLeft <= 0 || (!this.guests.length && this.manageable < PACE.smallest)) this.finish()
  }
  private tickKnife(dt: number) {
    const r = this.roll
    if (!r) return
    r.pause = Math.max(0, r.pause - dt)
    r.knife += r.way * dt / r.sweep
    if (r.knife > 1) { r.knife = 2 - r.knife; r.way = -1 } else if (r.knife < 0) { r.knife = -r.knife; r.way = 1 }
  }
  private tickBelt(dt: number) {
    const step = dt / PACE.lap
    this.turn += step
    this.belt.forEach((p, i) => {
      if (!p) return
      p.age += step
      // Plates start and end their last lap in front of the board, so a marked one still reaches everybody once.
      if ((this.at(i) - DROP + 1) % 1 >= step) return
      if (!p.last) { p.last = p.age >= this.setup.laps - 1.5; return }
      this.belt[i] = null
      this.spoil(p)
      this.events.push({ type: 'spoiled' })
    })
  }
  private tickGuests(dt: number) {
    for (const g of [...this.guests]) {
      if (g.plate) {
        g.eating -= dt
        if (g.eating > 0) continue
        g.stack.push(g.plate)
        g.plate = null
        g.patience = PACE.patience
        if (g.stack.length === g.wants.length) this.leave(g)
        continue
      }
      const want = this.craving(g), i = this.belt.findIndex((p, i) => p?.kind === want && this.passes(i, g.seat, dt))
      if (i >= 0) {
        g.plate = this.belt[i]
        g.eating = PACE.eat
        this.belt[i] = null
        this.events.push({ type: 'took', guest: g })
        continue
      }
      g.patience -= dt
      if (g.patience > 0) continue
      this.stats.lost++
      this.events.push({ type: 'lost', guest: g })
      this.leave(g)
    }
    this.nextIn -= dt
    const free = SEATS.slice(0, this.setup.seats).map((_, i) => i).filter(i => !this.guests.some(g => g.seat === i))
    if (this.nextIn > 0 || !free.length || this.manageable < PACE.smallest) return
    this.nextIn = PACE.gap * (0.7 + this.rng() * 0.6)
    const size = Math.min(this.manageable, PACE.smallest + this.random(PACE.biggest - PACE.smallest + 1))
    const faces = [0, 1, 2, 3, 4, 5].filter(f => !this.guests.some(g => g.face === f))
    const guest: Guest = {
      id: ++this.ids, seat: free[this.random(free.length)], face: faces[this.random(faces.length)],
      wants: Array.from({ length: size }, () => this.setup.kinds[this.random(this.setup.kinds.length)]),
      stack: [], plate: null, eating: 0, patience: PACE.patience,
    }
    this.guests.push(guest)
    this.events.push({ type: 'arrived', guest })
  }
  /** Plates a guest coming now could still finish. */
  private get manageable() { return Math.floor(this.timeLeft / PACE.perPlate) }
  /** Whether the place on the belt went by the seat during this step. */
  private passes(place: number, seat: number, dt: number) {
    const gone = (this.at(place) - SEATS[seat].belt + 1) % 1
    return gone < dt / PACE.lap
  }
  /** Guests pay for what they ate, and more when they got everything. */
  private leave(g: Guest) {
    this.guests = this.guests.filter(x => x !== g)
    if (!g.stack.length) return
    const sum = g.stack.reduce((n, p) => n + p.price, 0)
    const whole = g.stack.length === g.wants.length, bonus = whole ? Math.round(sum * this.setup.stackBonus * g.stack.length) : 0
    this.stats.plates += g.stack.length
    this.stats.guests++
    if (whole) this.stats.whole++
    this.stats.bonus += bonus
    this.stats.earned += sum + bonus
    this.coins += sum + bonus
    this.events.push({ type: 'paid', guest: g, sum: sum + bonus, bonus })
  }

  private spoil(p: Plate) {
    this.stats.spoiled++
    this.wasted += rollCost(p.kind)
  }
  private startRoll() {
    if (this.roll || this.waiting.length || !this.next || this.over) return
    // Only now, because a plan can still be cancelled. Only one roll is planned at a time, so nothing can run out meanwhile.
    for (const i of rollNeeds(this.next)) this.stock[i]--
    const kind = this.next, { tier } = this.save.stars[kind], { speed, uneven } = ROLL_TIER[tier]
    const marks = (uneven ? this.unevenMarks() : Array.from({ length: PACE.cuts }, (_, i) => (i + 1) / (PACE.cuts + 1) + (this.rng() * 2 - 1) * PACE.stray))
      .map(at => ({ at, cut: null, precise: false }))
    this.roll = { id: ++this.ids, kind, tier, sweep: ROLLS[kind].sweep / speed, marks, knife: 0, way: 1, pause: PACE.cutPause }
    this.next = null
    this.events.push({ type: 'rolled' })
  }
  /** Anywhere on the roll, just not too close together. */
  private unevenMarks(): number[] {
    const room = 1 - 2 * PACE.margin - (PACE.cuts - 1) * PACE.apart
    return Array.from({ length: PACE.cuts }, () => this.rng() * room).sort((a, b) => a - b).map((x, i) => PACE.margin + x + i * PACE.apart)
  }
  /** Puts waiting plates on the free places closest to the board. */
  private load() {
    if (!this.waiting.length) return
    const away = (i: number) => { const d = Math.abs(this.at(i) - DROP); return Math.min(d, 1 - d) }
    const free = this.belt.map((_, i) => i).filter(i => !this.belt[i]).sort((a, b) => away(a) - away(b))
    if (!free.length) return
    for (const i of free.slice(0, this.waiting.length)) this.belt[i] = this.waiting.shift()!
    this.events.push({ type: 'landed' })
  }
  private finish() {
    this.over = true
    for (const g of [...this.guests]) {
      // Whoever has the last plate in hand finishes it.
      if (g.plate) { g.stack.push(g.plate); g.plate = null }
      if (g.stack.length < g.wants.length) this.stats.lost++
      this.leave(g)
    }
    for (const p of [...this.belt, ...this.waiting]) if (p) this.spoil(p)
    this.belt.fill(null)
    this.waiting = []
    // An unfinished roll goes back to the stock.
    if (this.roll) for (const i of rollNeeds(this.roll.kind)) this.stock[i]++
    this.roll = null
    this.next = null
    this.stats.waste = wasteFine(this.purse, [Math.round(this.wasted / (PACE.cuts + 1))])
    this.save.stock = this.stock
    this.save.stars = this.stars
    this.save.coins = this.purse
    this.save.shifts++
    this.events.push({ type: 'end' })
  }
  private random(n: number) { return Math.floor(this.rng() * n) }
}
