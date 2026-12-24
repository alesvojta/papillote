/** One shift in the bistro, without any drawing. The view sends commands, calls `tick` and drains events. */
import { walk, type Point } from '../game/movement'
import { wasteFine } from '../game/save'
import { fading } from '../game/shift'
import { DECOYS, DISHES, PACE, uses, type BistroItem, type BistroStockId, type DishId, type Setup } from './content'
import { dishCost, emergencyCost, setupOf, type BistroSave } from './save'

/** One dish somebody ordered. */
export interface Wish { id: number; dish: DishId; served: boolean }
export interface Party {
  id: number; table: number; faces: number[]
  course: 'main' | 'dessert'
  wishes: Wish[]
  patience: number; maxPatience: number
  /** Seconds the ticket stays golden; zero for good once the table is served in parts. */
  gold: number
  /** Seconds of eating left; null while waiting for food. */
  eating: number | null
  bill: number
}
/** A dish from packing to the table. `wish` is null when nobody waits for it any more. */
export interface Parcel { id: number; dish: DishId; wish: number | null; baked: number }
export interface Packing {
  id: number; wish: number; dish: DishId; time: number; maxTime: number
  items: { id: number; item: BistroItem; slot: number; picked: boolean }[]
  /** Ingredients that ran out. Until they are bought, nothing is laid out and the time stands still. */
  missing: BistroStockId[]
}
export type Place = 'wanted' | 'queued' | 'packing' | 'board' | 'oven' | 'pass' | 'carried' | 'served'
export type Doneness = 'raw' | 'done' | 'dry'
export type Refusal = 'passFull' | 'notDone' | 'nothingReady' | 'nothingWanted' | 'noMoney'
export type BistroEvent =
  | { type: 'arrived' | 'lost'; party: Party }
  | { type: 'pick' | 'mistake' | 'packFailed' | 'inOven' | 'done' | 'dried' | 'out' | 'binned' | 'called' | 'bought' | 'end' }
  | { type: 'served'; party: Party; gold: boolean; whole: boolean }
  | { type: 'paid'; party: Party; sum: number }
  | { type: 'refused'; why: Refusal }

export const doneness = (p: Parcel): Doneness =>
  p.baked < DISHES[p.dish].bake ? 'raw' : p.baked < DISHES[p.dish].bake + PACE.juicy ? 'done' : 'dry'

const packTime = (d: DishId) => PACE.orderBase + PACE.orderPerStep * DISHES[d].steps.length

const goldTime = (guests: number) => PACE.gold + PACE.goldPerGuest * guests
/** The share of the price paid on top if the whole table was served right now. */
export const goldBonus = (p: Party) => PACE.goldShare * fading(p.gold, goldTime(p.wishes.length), PACE.goldSteady)

/** Where René stands: at the pass and by each table. */
export const HOME: Point = { x: 850, y: 392 }
export const TABLE_X: Record<number, number[]> = { 2: [250, 620], 3: [165, 475, 790] }
const byTable = (tables: number, i: number): Point => ({ x: TABLE_X[tables][i] + 84, y: 368 })

export class BistroShift {
  timeLeft = PACE.shiftLength
  over = false
  readonly setup: Setup
  /** Earned and spent so far. The save gets everything only when the shift ends, so an unfinished one changes nothing. */
  coins = 0
  readonly stock: BistroSave['stock']
  parties: Party[] = []
  packing: Packing | null = null
  /** Dishes to pack next, in the order they were clicked. */
  queue: number[] = []
  /** Packed, waiting for a free place in the oven. */
  board: Parcel | null = null
  oven: (Parcel | null)[]
  pass: (Parcel | null)[]
  readonly rene = { at: { ...HOME }, carrying: [] as Parcel[], walking: false }
  /** Tables René was called for; null leaves the choice to him. */
  calls: (number | null)[] = []
  /** `lost` and `ruined` include the orders and dishes left over at the end, `waste` is the fine paid for those. */
  readonly stats = { guests: 0, parties: 0, gold: 0, parts: 0, lost: 0, dry: 0, ruined: 0, earned: 0, extra: 0, emergency: 0, waste: 0 }

  private readonly before: number
  private ids = 0
  private nextIn = 1
  private events: BistroEvent[] = []

  constructor(private save: BistroSave, private rng: () => number = Math.random) {
    this.setup = setupOf(save)
    this.stock = { ...save.stock }
    this.before = save.coins
    this.oven = Array(this.setup.oven).fill(null)
    this.pass = Array(this.setup.pass).fill(null)
  }
  drain() {
    const out = this.events
    this.events = []
    return out
  }
  /** Everything there is to spend right now. */
  get purse() { return this.before + this.coins - this.stats.emergency - this.stats.waste }

  partyOf(wish: number | null) { return this.parties.find(p => p.wishes.some(w => w.id === wish)) }
  placeOf(w: Wish): Place {
    if (w.served) return 'served'
    const here = (p: Parcel | null) => p?.wish === w.id
    return this.packing?.wish === w.id ? 'packing' : this.queue.includes(w.id) ? 'queued' : here(this.board) ? 'board'
      : this.oven.some(here) ? 'oven' : this.pass.some(here) ? 'pass' : this.rene.carrying.some(here) ? 'carried' : 'wanted'
  }
  /** Everything the table still waits for stands on the pass. */
  ready(p: Party) { return p.eating === null && p.wishes.every(w => ['pass', 'served'].includes(this.placeOf(w))) }

  // ---- Commands

  /** Plans packing a dish; a second click takes it off the plan. */
  want(wish: number) {
    const w = this.partyOf(wish)?.wishes.find(w => w.id === wish)
    if (!w || this.over) return
    const place = this.placeOf(w)
    if (place === 'queued') this.queue = this.queue.filter(q => q !== wish)
    else if (place === 'wanted' && this.queue.length < PACE.queue) this.queue.push(wish)
    this.startPacking()
  }
  /** Packs whatever the most impatient guests still miss. */
  wantAny() {
    const next = [...this.parties].sort((a, b) => a.patience - b.patience).flatMap(p => p.wishes).find(w => this.placeOf(w) === 'wanted')
    if (next) this.want(next.id)
    else if (!this.packing) this.refuse('nothingWanted')
  }
  pick(id: number): boolean {
    const p = this.packing, it = p?.items.find(i => i.id === id)
    if (!p || !it || it.picked) return false
    if (!uses(p.dish, it.item)) {
      p.time -= PACE.mistakeSeconds
      this.events.push({ type: 'mistake' })
      return false
    }
    it.picked = true
    this.events.push({ type: 'pick' })
    if (p.items.filter(i => i.picked).length === DISHES[p.dish].steps.length) {
      this.board = { id: ++this.ids, dish: p.dish, wish: p.wish, baked: 0 }
      this.packing = null
      this.toOven()
    }
    return true
  }
  /** Closing the page of a dish that cannot be packed keeps the rest of the plan. */
  stopPacking() {
    if (!this.packing?.missing.length) this.queue = []
    this.putBack()
    this.startPacking()
  }
  /** Buys what the open dish lacks, for more than during the break. */
  buyMissing() {
    const p = this.packing
    if (!p?.missing.length) return
    const price = emergencyCost(p.missing)
    if (this.purse < price) return this.refuse('noMoney')
    this.stats.emergency += price
    for (const i of p.missing) this.stock[i]++
    this.events.push({ type: 'bought' })
    this.layOut(p.wish, p.dish)
  }
  takeOut(slot: number) {
    const p = this.oven[slot]
    if (!p) return
    if (doneness(p) === 'raw') return this.refuse('notDone')
    const free = this.pass.indexOf(null)
    if (free < 0) return this.refuse('passFull')
    this.oven[slot] = null
    this.pass[free] = p
    this.events.push({ type: 'out' })
    this.toOven()
  }
  /** Sends René with one plate's table; a plate nobody waits for goes to the bin. */
  tapPlate(slot: number) {
    const p = this.pass[slot]
    if (!p) return
    const party = this.partyOf(p.wish)
    if (party) return this.call(party.table)
    this.pass[slot] = null
    this.events.push({ type: 'binned' })
  }
  call(table: number | null = null) {
    if (!this.pass.some(p => p?.wish != null)) return this.refuse('nothingReady')
    if (this.calls.includes(table) || this.calls.length >= 3) return
    this.calls.push(table)
    this.events.push({ type: 'called' })
  }

  // ---- Time

  tick(dt: number) {
    if (this.over) return
    this.timeLeft = Math.max(0, this.timeLeft - dt)
    this.tickGuests(dt)
    this.tickPacking(dt)
    for (const p of this.oven) if (p) {
      const before = doneness(p)
      p.baked += dt
      const now = doneness(p)
      if (now !== before) this.events.push({ type: now === 'done' ? 'done' : 'dried' })
    }
    this.adopt()
    this.tickRene(dt)
    if (this.timeLeft <= 0 || this.allDone()) this.finish()
  }

  private tickGuests(dt: number) {
    for (const p of [...this.parties]) {
      if (p.eating !== null) {
        p.eating -= dt
        if (p.eating > 0) continue
        const desserts = this.dessertsOf(p)
        if (desserts.length && this.fits(desserts) && this.rng() < PACE.dessertChance) {
          this.order(p, 'dessert', desserts)
        } else this.leave(p)
        continue
      }
      // Whoever sees their food coming does not walk out.
      if (p.wishes.some(w => this.placeOf(w) === 'carried')) continue
      p.gold = Math.max(0, p.gold - dt)
      p.patience -= dt
      if (p.patience > 0) continue
      this.stats.lost += p.wishes.filter(w => !w.served).length
      this.events.push({ type: 'lost', party: p })
      this.leave(p)
    }
    this.nextIn -= dt
    const free = Array.from({ length: this.setup.tables }, (_, i) => i).filter(i => !this.parties.some(p => p.table === i))
    if (this.nextIn > 0 || !free.length) return
    if (!this.fits([this.quickest])) return
    this.nextIn = PACE.gap * (0.7 + this.rng() * 0.6)
    const size = this.setup.hands - Math.floor(this.rng() ** 1.5 * this.setup.hands)
    let dishes = Array.from({ length: size }, () => this.setup.mains[Math.floor(this.rng() * this.setup.mains.length)])
    // Shortly before closing time only a smaller party with a quicker dish comes.
    while (dishes.length > 1 && !this.fits(dishes)) dishes.pop()
    if (!this.fits(dishes)) dishes = [this.quickest]
    const party: Party = {
      id: ++this.ids, table: free[Math.floor(this.rng() * free.length)], faces: this.shuffle([0, 1, 2, 3, 4, 5]).slice(0, dishes.length),
      course: 'main', wishes: [], patience: 0, maxPatience: 0, gold: 0, eating: null, bill: 0,
    }
    this.order(party, 'main', dishes)
    this.parties.push(party)
    this.events.push({ type: 'arrived', party })
  }
  private get quickest(): DishId {
    return [...this.setup.mains].sort((a, b) => packTime(a) + DISHES[a].bake - packTime(b) - DISHES[b].bake)[0]
  }
  private dessertsOf(p: Party): DishId[] {
    const { dessert } = this.setup
    return p.course === 'main' && dessert ? p.faces.map(() => dessert) : []
  }
  /** Whether these dishes could still be served before closing time, when packed after all those already ordered. */
  private fits(dishes: DishId[], left = this.timeLeft) {
    const waiting = this.parties.flatMap(p => p.wishes).filter(w => ['wanted', 'queued', 'packing'].includes(this.placeOf(w))).map(w => w.dish)
    const packing = [...waiting, ...dishes].reduce((sum, d) => sum + packTime(d), 0)
    return packing + Math.max(...dishes.map(d => DISHES[d].bake)) + PACE.orderServe <= left
  }
  /** Everybody has their food and there is no time for another order. */
  private allDone() {
    return !this.fits([this.quickest]) && this.parties.every(p => {
      const desserts = this.dessertsOf(p)
      return p.eating !== null && !(desserts.length && this.fits(desserts, this.timeLeft - p.eating))
    })
  }
  private order(p: Party, course: Party['course'], dishes: DishId[]) {
    p.course = course
    p.eating = null
    p.wishes = dishes.map(dish => ({ id: ++this.ids, dish, served: false }))
    p.patience = p.maxPatience = PACE.patience + PACE.patiencePerGuest * dishes.length
    p.gold = goldTime(dishes.length)
  }
  /** Guests pay for what they got, even when they leave cross. */
  private leave(p: Party) {
    this.parties = this.parties.filter(x => x !== p)
    this.queue = this.queue.filter(q => !p.wishes.some(w => w.id === q))
    if (this.packing && p.wishes.some(w => w.id === this.packing!.wish)) this.putBack()
    for (const x of [this.board, ...this.oven, ...this.pass]) if (x && p.wishes.some(w => w.id === x.wish)) x.wish = null
    this.startPacking()
    if (!p.bill) return
    this.coins += p.bill
    this.stats.earned += p.bill
    this.events.push({ type: 'paid', party: p, sum: p.bill })
  }
  /** Dishes nobody waits for go to the next guests who order the same. */
  private adopt() {
    for (const x of [...this.pass, ...this.oven, this.board]) {
      if (!x || x.wish !== null) continue
      const w = this.parties.flatMap(p => p.wishes).find(w => w.dish === x.dish && ['wanted', 'queued'].includes(this.placeOf(w)))
      if (!w) continue
      this.queue = this.queue.filter(q => q !== w.id)
      x.wish = w.id
    }
  }

  private tickPacking(dt: number) {
    if (!this.packing || this.packing.missing.length) return
    this.packing.time -= dt
    if (this.packing.time > 0) return
    this.packing = null
    this.stats.ruined++
    this.events.push({ type: 'packFailed' })
    this.startPacking()
  }
  private startPacking() {
    if (this.packing || this.board || !this.queue.length) return
    const wish = this.queue.shift()!
    const dish = this.partyOf(wish)!.wishes.find(w => w.id === wish)!.dish
    const missing = DISHES[dish].steps.filter(i => this.stock[i] < 1)
    if (missing.length) this.packing = { id: ++this.ids, wish, dish, time: 1, maxTime: 1, items: [], missing }
    else this.layOut(wish, dish)
  }
  private layOut(wish: number, dish: DishId) {
    const { steps } = DISHES[dish]
    for (const i of steps) this.stock[i]--
    const time = PACE.packBase + PACE.packPerStep * steps.length
    const slots = this.shuffle(Array.from({ length: 15 }, (_, i) => i))
    const items = [...steps, ...this.shuffle(DECOYS.filter(d => !uses(dish, d))).slice(0, PACE.decoys)]
      .map((item, i) => ({ id: ++this.ids, item, slot: slots[i], picked: false }))
    this.packing = { id: ++this.ids, wish, dish, time, maxTime: time, items: this.shuffle(items), missing: [] }
  }
  /** Ends packing early; the ingredients return to the stock. */
  private putBack() {
    const p = this.packing
    if (p && !p.missing.length) for (const i of DISHES[p.dish].steps) this.stock[i]++
    this.packing = null
  }
  private toOven() {
    const free = this.oven.indexOf(null)
    if (this.board && free >= 0) {
      this.oven[free] = this.board
      this.board = null
      this.events.push({ type: 'inOven' })
    }
    this.startPacking()
  }

  private tickRene(dt: number) {
    const me = this.rene
    const move = (to: Point) => {
      const there = walk(me.at, to, PACE.walkSpeed * dt)
      me.walking = !there
      return there
    }
    const next = me.carrying[0]
    if (!next) {
      if (move(HOME) && this.calls.length) this.load(this.calls.shift()!)
      return
    }
    const party = this.partyOf(next.wish)!
    if (!move(byTable(this.setup.tables, party.table))) return
    this.serve(party)
  }
  private load(table: number | null) {
    const plates = (p: Party) => this.pass.filter((x): x is Parcel => !!x && p.wishes.some(w => w.id === x.wish))
    const urgent = this.parties.filter(p => plates(p).length).sort((a, b) => a.patience - b.patience)
    const whole = urgent.filter(p => this.ready(p))
    const first = table === null ? whole[0] ?? urgent[0] : urgent.find(p => p.table === table)
    if (!first) return
    // Another table comes along only when all of its food fits as well.
    for (const p of [first, ...whole.filter(p => p !== first)]) {
      const his = plates(p)
      if (this.rene.carrying.length + his.length <= this.setup.hands) this.rene.carrying.push(...his)
    }
    this.pass = this.pass.map(x => x && this.rene.carrying.includes(x) ? null : x)
  }
  private serve(party: Party) {
    const mine = this.rene.carrying.filter(x => party.wishes.some(w => w.id === x.wish))
    this.rene.carrying = this.rene.carrying.filter(x => !mine.includes(x))
    for (const w of party.wishes) if (mine.some(x => x.wish === w.id)) w.served = true
    const whole = mine.length === party.wishes.length, all = party.wishes.every(w => w.served)
    let sum = 0
    for (const x of mine) {
      const dry = doneness(x) === 'dry'
      if (dry) this.stats.dry++
      sum += Math.round(DISHES[x.dish].price * (dry ? PACE.dryPay : 1))
    }
    const extra = whole ? Math.round(sum * goldBonus(party)) : 0, gold = extra > 0
    party.bill += sum + extra
    this.stats.extra += extra
    this.stats.guests += mine.length
    if (all) {
      party.eating = PACE.eat
      this.stats.parties++
      if (gold) this.stats.gold++
    } else {
      this.stats.parts++
      party.gold = 0
      party.patience = Math.min(party.maxPatience, party.patience + party.maxPatience * PACE.calm)
    }
    this.events.push({ type: 'served', party, gold, whole: all })
  }

  private finish() {
    if (this.over) return
    this.over = true
    const missed = this.parties.flatMap(p => p.wishes).filter(w => !w.served)
    const left = [this.board, ...this.oven, ...this.pass, ...this.rene.carrying].filter((p): p is Parcel => !!p)
    // A dish made for a waiting guest is fined once.
    const fined = [...missed, ...left.filter(p => !missed.some(w => w.id === p.wish))].map(x => dishCost(x.dish))
    this.stats.lost += missed.length
    this.stats.ruined += left.length
    this.queue = []
    this.putBack()
    for (const p of [...this.parties]) this.leave(p)
    this.board = null
    this.oven.fill(null)
    this.pass.fill(null)
    this.rene.carrying = []
    this.stats.waste = wasteFine(this.purse, fined)
    this.save.coins = this.purse
    this.save.stock = this.stock
    this.save.shifts++
    this.events.push({ type: 'end' })
  }
  private refuse(why: Refusal) { this.events.push({ type: 'refused', why }) }
  private shuffle<T>(list: T[]): T[] {
    const a = [...list]
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(this.rng() * (i + 1))
      ;[a[i], a[j]] = [a[j], a[i]]
    }
    return a
  }
}
