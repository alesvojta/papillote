/** One shift in Papillote, without any drawing. The view sends taps, calls `tick` and drains events. */
import type { Point } from '../game/movement'
import { Watch } from './advice'
import { DUTIES, PACE, PASS_ROOM, RUSH, SIZES, SKILLS, STATION_SPEED, TASTE, TIP, WAVES } from './content'
import { CRITIC } from './critic'
import { factsOf } from './dishes'
import { decorAt, decorGrade, type Grades } from './reputation'
import { chairsOf, Floor, follow, isTable, type Square } from './room'
import { drawKind, pick } from './tastes'
import { SEATS, type CriticVisit, type GuestKind, type MenuDish, type Placed, type Setup, type ShiftResult, type Skills, type StaffId, type StationKind, type TableKind, type Visit } from './types'

/** One dish somebody ordered. It exists only as long as its guests do, so nothing is ever left over from a table that went away. */
export interface Wish {
  id: number; party: number; seat: number; dish: MenuDish
  /** `held` = cooked, on its way to a pass; `tray` = on its way to the guest. */
  place: 'wanted' | 'cooking' | 'held' | 'pass' | 'tray' | 'eating' | 'eaten'
  /** When it got there, on the clock of the shift. */
  since: number
  /** The pass it stands on or has a place reserved on. */
  pass: number | null
  eating: number
  /** The guest found something they like, so they pay more. */
  suits: boolean
}
export interface Guest { id: number; /** Null in a shift whose setup says nothing about tastes. */ kind: GuestKind | null; face: number; at: Point; path: Point[]; /** The chair, and the square from which one sits down. */ chair: Square | null; entry: Square | null }
export interface Party {
  id: number; guests: Guest[]; table: number | null
  /** Waiting outside, walking to the table, wanting to order, waiting for food or eating it. */
  state: 'outside' | 'coming' | 'ready' | 'ordered'
  wishes: Wish[]
  since: number
  patience: number; maxPatience: number; calmed: boolean
  bill: number
  /** The critic, who comes alone and orders several dishes. */
  critic?: boolean
}
export type Work = { from: number; since: number } & (
  | { kind: 'order' | 'clear' | 'calm'; table: number }
  | { kind: 'cook'; wish: Wish }
  | { kind: 'carry'; wishes: Wish[]; pass: number | null; /** Another pass to call at before the guests. */ via?: number })
/** Work somebody has taken. Nobody else can take it any more. `from` is the thing it was tapped on. */
export type Job = Work & { id: number; /** Where it is being cooked. */ station?: Placed }
export type Who = 'player' | StaffId
export interface Worker {
  who: Who; skills: Skills; at: Point; path: Point[]
  job: Job | null
  /** On the way to the work, doing it, or bringing the result where it belongs. Until the work starts, the player can call it off. */
  step: 'go' | 'work' | 'bring'
  /** Seconds of the work left, out of how many. */
  left: number; total: number
  /** Seconds spent on work, walking included, and plates brought to guests. */
  busy: number; carried: number
  /** Where they cooked last. Hired cooks go back there when there is nothing to do. */
  station?: Placed
}
export type Refusal = 'nothing' | 'taken' | 'calmed' | 'plansFull'
export type PapilloteEvent =
  | { type: 'arrived' | 'seated' | 'ordered' | 'calmed'; party: Party }
  | { type: 'lost'; party: Party; at: Point }
  /** `pleased` = how many of them got something they like. */
  | { type: 'paid'; party: Party; at: Point; sum: number; pleased: number }
  /** The critic is leaving. */
  | { type: 'judged' }
  | { type: 'cooked' | 'served' | 'cleared'; who: Who }
  | { type: 'planned' | 'cancelled' | 'rush' | 'closed' | 'end' }
  | { type: 'refused'; why: Refusal }

/** What work was waiting for, in seconds added up over everything that waited. */
export interface Waits {
  /** Guests outside for a table, and for an order to be taken. */
  table: number; order: number
  /** Dishes for a free station, for a cook although a station was free, and cooked ones for a free place on a pass. */
  station: number; cook: number; pass: number
  /** Plates on a pass, and used tables. */
  carry: number; clear: number
}

export class PapilloteShift {
  timeLeft = PACE.shiftLength
  /** Seconds since the start; it goes on after closing. */
  time = 0
  over = false
  readonly floor: Floor
  readonly menu: MenuDish[]
  parties: Party[] = []
  /** Guests on their way out. */
  leavers: { guest: Guest; cross: boolean }[] = []
  /** Used tables, and since when. */
  readonly used = new Map<number, number>()
  readonly player: Worker
  readonly staff: Worker[]
  /** What the player does next, in the order of tapping. */
  plans: Job[] = []
  /** `served` and `lost` count guests, `wasted` is what the ingredients of dishes nobody got had cost. `mood` adds up the patience, 0 to 1, that paying parties had left. */
  readonly stats = { served: 0, lost: 0, parties: 0, mood: 0, earned: 0, tips: 0, spent: 0, wasted: 0 }
  /** Sums over the dishes served: guests who got something they like, what they paid on top for it, and the hearts. */
  readonly taste = { pleased: 0, extra: 0, hearts: 0 }
  readonly kinds: NonNullable<ShiftResult['kinds']> = {}
  /** Parties that have left. */
  readonly visits: Visit[] = []
  /** How the critic fared, once they have left. */
  critic?: CriticVisit
  readonly practice = { walk: 0, cook: 0, table: 0 }
  readonly waits: Waits = { table: 0, order: 0, station: 0, cook: 0, pass: 0, carry: 0, clear: 0 }
  /** What the advice on the receipt is made of. */
  readonly watch = new Watch()

  /** Work the staff leave alone for now; the guide keeps the first of each kind for the player. */
  spared: (work: Work) => boolean = () => false

  private readonly things = new Map<number, Placed>()
  private readonly sides = new Map<number, Square[]>()
  private readonly tables: Placed[]
  private readonly stations: Placed[]
  private readonly passes: Placed[]
  /** The planned dish the player stands and waits with, because every station for it is taken. */
  private blocked: MenuDish | null = null
  private ids = 0
  private nextIn = 0.5
  private criticCame = false
  /** More guests than usual are coming. */
  rushing = false
  private events: PapilloteEvent[] = []

  constructor(readonly setup: Setup, private rng: () => number = Math.random) {
    this.floor = new Floor(setup.room)
    for (const item of setup.room.items) { this.things.set(item.id, item); this.sides.set(item.id, this.floor.beside(item)) }
    // Whatever nobody can get to is left out, so that nobody ever sets out for it.
    const usable = setup.room.items.filter(i => this.sides.get(i.id)!.length)
    this.tables = usable.filter(i => isTable(i.kind))
    this.passes = usable.filter(i => i.kind === 'pass')
    this.stations = usable.filter(i => ['stove', 'oven', 'grill', 'board'].includes(i.kind))
    this.menu = setup.menu.filter(d => this.passes.length && this.stations.some(s => s.kind === d.station))
    const taken: Square[] = []
    const stand = (squares: Square[]): Point => {
      const at = [...squares, ...this.floor.squares].find(s => !taken.some(o => same(o, s))) ?? this.floor.door
      taken.push(at)
      return { ...at }
    }
    const right = this.passes.flatMap(p => this.sides.get(p.id)!).sort((a, b) => b.x - a.x)
    const worker = (who: Who, skills: Skills, at: Point): Worker => ({ who, skills, at, path: [], job: null, step: 'go', left: 0, total: 0, busy: 0, carried: 0 })
    this.staff = setup.staff.map(({ id, skills }) => worker(id, skills, stand(DUTIES[id].includes('cook') ? this.stations.flatMap(s => this.sides.get(s.id)!) : right)))
    this.player = worker('player', setup.player, stand([...right].reverse()))
  }
  drain() {
    const out = this.events
    this.events = []
    return out
  }
  get closed() { return this.timeLeft <= 0 }
  thing(id: number) { return this.things.get(id)! }
  partyOf(wish: Wish) { return this.parties.find(p => p.id === wish.party) }
  partyAt(table: number) { return this.parties.find(p => p.table === table) }
  wish(id: number | undefined) { return this.parties.flatMap(p => p.wishes).find(w => w.id === id) }
  platesOn(pass: number) { return this.parties.flatMap(p => p.wishes).filter(w => w.pass === pass && w.place === 'pass') }
  waiting(p: Party) { return p.state === 'outside' || p.state === 'ready' || (p.state === 'ordered' && p.wishes.some(w => w.place !== 'eating' && w.place !== 'eaten')) }
  /** Guests can be calmed once a visit, and only when they are getting impatient. */
  calmable(p: Party) { return p.table !== null && !p.calmed && this.waiting(p) && p.patience < p.maxPatience * PACE.impatient }
  /** Whoever has taken this work: a dish, or something to do at a table. The player may have only planned it. */
  doer(of: Wish | { kind: 'order' | 'clear' | 'calm'; table: number }): { worker: Worker; job: Job } | undefined {
    const hit = (j: Job) => 'place' in of ? (j.kind === 'cook' ? j.wish === of : j.kind === 'carry' && j.wishes.includes(of)) : j.kind === of.kind && 'table' in j && j.table === of.table
    for (const worker of [this.player, ...this.staff]) {
      for (const job of worker === this.player ? [worker.job, ...this.plans] : [worker.job]) if (job && hit(job)) return { worker, job }
    }
  }
  /** Work nobody has taken yet, the longest waiting first. Calming is not in it, because the staff do not do that. */
  open(): Work[] {
    const work: Work[] = [...this.used].map(([table, since]) => ({ kind: 'clear', table, from: table, since }))
    for (const p of this.parties) {
      if (p.state === 'ready') work.push({ kind: 'order', table: p.table!, from: p.table!, since: p.since })
      for (const w of p.wishes) {
        if (w.place === 'wanted') work.push({ kind: 'cook', wish: w, from: p.table!, since: w.since })
        if (w.place === 'pass') work.push({ kind: 'carry', wishes: [w], pass: w.pass, from: w.pass!, since: w.since })
      }
    }
    return work.filter(w => !this.doer(w.kind === 'cook' ? w.wish : w.kind === 'carry' ? w.wishes[0] : w)).sort((a, b) => a.since - b.since)
  }

  // ---- Commands

  /**
   * Sends the player to whatever work there is at a thing, or at the dish of one guest. When there is no more
   * than the player has already planned there, the last plan is called off.
   */
  tap(thing: number, wishId?: number) {
    if (this.over) return
    const wish = this.wish(wishId), work = this.workAt(thing, wish)
    if (work) return this.plan(work)
    const own = wish && this.doer(wish), table = isTable(this.thing(thing).kind)
    const mine = this.cancellable().filter(j => own?.worker === this.player ? own.job === j : table ? 'table' in j && j.table === thing : j.from === thing).pop()
    if (mine) return this.cancel(mine.id)
    const party = this.partyAt(thing)
    const taken = party && (this.doer({ kind: 'order', table: thing }) || party.wishes.some(w => this.doer(w))) || this.doer({ kind: 'clear', table: thing })
    this.refuse(party?.calmed && party.patience < party.maxPatience * PACE.impatient ? 'calmed' : taken ? 'taken' : 'nothing')
  }
  /** What a tap would plan. */
  workAt(id: number, wish?: Wish): Work | null {
    const open = this.open()
    if (wish) {
      const own = open.find(w => w.kind === 'cook' ? w.wish === wish : w.kind === 'carry' && w.wishes.includes(wish))
      if (own) return { ...own, from: id }
      if (this.doer(wish)?.worker === this.player) return null
    }
    const thing = this.thing(id)
    if (thing.kind === 'pass') {
      const plates = open.flatMap(w => w.kind === 'carry' && w.pass === id ? w.wishes : []).slice(0, this.player.skills.hands)
      return plates.length ? { kind: 'carry', wishes: plates, pass: id, from: id, since: plates[0].since } : null
    }
    if (!isTable(thing.kind)) {
      const dish = open.find(w => w.kind === 'cook' && w.wish.dish.station === thing.kind)
      return dish ? { ...dish, from: id } : null
    }
    const party = this.partyAt(id), calm = { kind: 'calm', table: id } as const
    // At an impatient table that wants to order, taking the order helps more than words.
    return open.find(w => (w.kind === 'order' || w.kind === 'clear') && w.table === id)
      ?? (party && this.calmable(party) && !this.doer(calm) ? { ...calm, from: id, since: this.time } : null)
  }
  /** Calls off something planned, or something the player has not started yet. */
  cancel(job: number) {
    if (!this.cancellable().some(j => j.id === job)) return
    this.plans = this.plans.filter(j => j.id !== job)
    if (this.player.job?.id === job) this.stop(this.player)
    this.events.push({ type: 'cancelled' })
  }
  cancellable(): Job[] { return [...(this.player.job && this.player.step === 'go' ? [this.player.job] : []), ...this.plans] }
  private plan(work: Work) {
    // A plate from the same pass goes along, when there is a hand for it.
    const trip = work.kind === 'carry' && work.wishes.length === 1
      ? this.cancellable().find(j => j.kind === 'carry' && j.pass === work.pass && j.wishes.length < this.player.skills.hands) : undefined
    if (trip?.kind === 'carry' && work.kind === 'carry') trip.wishes.push(...work.wishes)
    else if (this.plans.length >= PACE.plans) return this.refuse('plansFull')
    else this.plans.push({ ...work, id: ++this.ids })
    this.events.push({ type: 'planned' })
  }

  // ---- Time

  tick(dt: number) {
    if (this.over) return
    this.time += dt
    if (!this.closed) {
      this.timeLeft = Math.max(0, this.timeLeft - dt)
      if (this.closed) this.close()
    }
    if (this.setup.critic && !this.criticCame && this.time >= CRITIC.comes) this.letCriticIn()
    this.tickArrivals(dt)
    this.tickParties(dt)
    this.leavers = this.leavers.filter(({ guest }) => { follow(guest, PACE.guestWalk * dt); return guest.path.length })
    // The player goes first, so that a free station is never taken from under their hands.
    this.tickPlayer(dt)
    for (const w of this.staff) this.tickStaff(w, dt)
    this.measure(dt)
    this.watch.tick(this, dt)
    if (this.closed && !this.parties.length && !this.leavers.length) this.finish()
  }
  get rate() { return WAVES.find(w => 1 - this.timeLeft / PACE.shiftLength < w.until)?.rate ?? 0 }

  private tickArrivals(dt: number) {
    const rush = !this.closed && this.rate >= RUSH
    if (rush && !this.rushing) this.events.push({ type: 'rush' })
    this.rushing = rush
    if (this.timeLeft < PACE.lastGuests || !this.menu.length || !this.tables.length) return
    this.nextIn -= dt * this.rate
    if (this.nextIn > 0) return
    // A full queue only lets in those who can sit down at once, so big parties waiting for a big table do not keep the small tables empty.
    const full = this.parties.filter(p => p.state === 'outside' && !p.critic).length >= PACE.outside, seats = Math.max(0, ...(full ? this.freeTables() : this.tables).map(t => SEATS[t.kind as TableKind]))
    if (!seats) return void (this.nextIn = 0.5)
    const odds = (this.setup.sizes ?? SIZES).slice(0, seats)
    let pick = this.rng() * odds.reduce((a, b) => a + b, 0), size = 1
    while (size < odds.length && (pick -= odds[size - 1]) >= 0) size++
    this.nextIn = size * 60 / (this.setup.crowd ?? PACE.crowd) * (0.7 + this.rng() * 0.6)
    const { x, y } = this.floor.door, patience = (PACE.patience + PACE.patiencePerGuest * size) * (this.setup.patience ?? 1)
    const party: Party = {
      id: ++this.ids, table: null, state: 'outside', wishes: [], since: this.time, patience, maxPatience: patience, calmed: false, bill: 0,
      guests: this.shuffle([0, 1, 2, 3, 4, 5]).slice(0, size).map((face, i) => ({ id: ++this.ids, face, kind: this.setup.guests ? drawKind(this.setup.guests, this.rng) : null, at: { x: x + 1.7 + i * 0.4, y }, path: [], chair: null, entry: null })),
    }
    this.parties.push(party)
    this.events.push({ type: 'arrived', party })
  }

  /** The critic is the first in the queue, however long it is, and does not count in it. */
  private letCriticIn() {
    this.criticCame = true
    const { x, y } = this.floor.door, { patience } = CRITIC
    const party: Party = {
      id: ++this.ids, table: null, state: 'outside', wishes: [], since: this.time, patience, maxPatience: patience, calmed: false, bill: 0, critic: true,
      guests: [{ id: ++this.ids, face: 0, kind: null, at: { x: x + 1.7, y }, path: [], chair: null, entry: null }],
    }
    this.parties.unshift(party)
    this.events.push({ type: 'arrived', party })
  }

  private tickParties(dt: number) {
    let below = 0
    for (const p of [...this.parties]) {
      if (p.state === 'outside' && !this.seat(p)) below = this.queueUp(p, below)
      for (const g of p.guests) follow(g, PACE.guestWalk * dt)
      if (p.state === 'coming' && p.guests.every(g => !g.path.length)) {
        p.state = 'ready'
        p.since = this.time
        this.events.push({ type: 'seated', party: p })
      }
      for (const w of p.wishes) if (w.place === 'eating' && (w.eating -= dt) <= 0) this.move(w, 'eaten')
      if (p.wishes.length && p.wishes.every(w => w.place === 'eaten')) { this.leave(p); continue }
      // Whoever is being looked after or sees their food coming does not walk out.
      const tended = this.staffedAt(p) || p.wishes.some(w => w.place === 'tray')
      if (this.waiting(p) && !tended && (p.patience -= dt) <= 0) this.leave(p)
    }
  }
  private staffedAt(p: Party) {
    return [this.player, ...this.staff].some(w => w.step === 'work' && (w.job?.kind === 'order' || w.job?.kind === 'calm') && w.job.table === p.table)
  }
  private freeTables() { return this.tables.filter(t => !this.partyAt(t.id) && !this.used.has(t.id)) }
  /** Gives the party the smallest free table that is big enough, and the critic the nicest one. */
  private seat(p: Party): boolean {
    const free = this.freeTables().filter(t => SEATS[t.kind as TableKind] >= p.guests.length)
    const nice = (t: Placed) => p.critic ? decorAt(this.setup.room, t).length : 0
    const table = free.sort((a, b) => nice(b) - nice(a) || SEATS[a.kind as TableKind] - SEATS[b.kind as TableKind])[0]
    if (!table) return false
    p.table = table.id
    p.state = 'coming'
    const chairs = chairsOf(table)
    p.guests.forEach((g, i) => {
      g.chair = chairs[i]
      const near = this.floor.around([chairs[i]]), way = this.floor.path(this.floor.door, near.length ? near : this.sides.get(table.id)!)!
      g.entry = way[way.length - 1]
      g.path = [...way, g.chair]
    })
    return true
  }
  /** Parties stand outside in twos below each other, the first one in front of the door. Returns where the next one belongs. */
  private queueUp(p: Party, below: number): number {
    const { x, y } = this.floor.door
    p.guests.forEach((g, i) => {
      const to = { x: x + 1.15 + (i % 2) * 0.45, y: y + below + Math.floor(i / 2) * 0.45 }
      if (!same(g.path[g.path.length - 1] ?? g.at, to)) g.path = [to]
    })
    return below + 1 + Math.ceil(p.guests.length / 2) * 0.45
  }
  /** Guests pay for what they got, even when they leave cross. The table has to be cleared only if somebody ate. */
  private leave(p: Party) {
    if (p.critic) return this.leaveCritic(p)
    const got = p.wishes.filter(w => w.place === 'eating' || w.place === 'eaten').length, cross = !p.wishes.length || got < p.guests.length
    const at = p.table === null ? { ...p.guests[0].at } : middleOf(this.thing(p.table))
    this.visits.push({ party: p.id, table: p.table, fed: got, hungry: p.guests.length - got, grades: this.gradesOf(p) })
    this.parties = this.parties.filter(x => x !== p)
    for (const w of p.wishes) if (w.place !== 'wanted' && w.place !== 'eating' && w.place !== 'eaten') this.stats.wasted += w.dish.cost
    if (p.table !== null && got) this.used.set(p.table, this.time)
    this.walkOut(p, cross)
    if (cross) {
      this.stats.lost += p.guests.length - got
      this.events.push({ type: 'lost', party: p, at })
    } else {
      const left = Math.max(0, p.patience / p.maxPatience), tip = Math.round(p.guests.length * TIP.most * Math.min(1, Math.max(0, (left - TIP.from) / (TIP.full - TIP.from))))
      this.stats.parties++
      this.stats.mood += left
      this.stats.tips += tip
      p.bill += tip
    }
    if (!p.bill) return
    this.stats.earned += p.bill
    this.events.push({ type: 'paid', party: p, at, sum: p.bill, pleased: p.wishes.filter(w => w.suits && (w.place === 'eating' || w.place === 'eaten')).length })
  }
  private walkOut(p: Party, cross: boolean) {
    const { x, y } = this.floor.door
    for (const g of p.guests) {
      g.path = [...(g.entry && p.state !== 'coming' ? this.floor.path(g.entry, [this.floor.door])! : []), { x: x + 1.2, y }, { x: x + 2, y }]
      this.leavers.push({ guest: g, cross })
    }
  }
  /** The critic pays like anybody else, but a visit that fails costs nothing, not even ingredients, and never touches the reputation. */
  private leaveCritic(p: Party) {
    const wasted = p.wishes.filter(w => w.place !== 'wanted' && w.place !== 'eating' && w.place !== 'eaten').reduce((sum, w) => sum + w.dish.cost, 0)
    const at = p.table === null ? { ...p.guests[0].at } : middleOf(this.thing(p.table)), critic = this.critic = this.criticVisit(p), cross = !critic.fed || critic.fed < critic.dishes.length
    this.stats.spent -= wasted
    this.parties = this.parties.filter(x => x !== p)
    if (p.table !== null && critic.fed) this.used.set(p.table, this.time)
    this.walkOut(p, cross)
    this.stats.earned += p.bill
    if (cross) this.events.push({ type: 'lost', party: p, at })
    if (p.bill) this.events.push({ type: 'paid', party: p, at, sum: p.bill, pleased: 0 })
    this.events.push({ type: 'judged' })
  }
  private criticVisit(p?: Party): CriticVisit {
    return {
      seated: !!p && p.table !== null, dishes: p?.wishes.map(({ dish: { id, parts } }) => ({ id, hearts: factsOf(parts).harmony })) ?? [],
      fed: p?.wishes.filter(w => w.place === 'eating' || w.place === 'eaten').length ?? 0,
      wait: p ? Math.max(0, p.patience / p.maxPatience) : 0, decor: p && p.table !== null ? decorAt(this.setup.room, this.thing(p.table)).length : 0,
    }
  }
  /** How content a party is so far; `satisfactionOf` in `reputation.ts` makes one number of it. Dishes not brought yet do not count. */
  gradesOf(p: Party): Grades {
    const got = p.wishes.filter(w => w.place === 'eating' || w.place === 'eaten'), mean = (f: (w: Wish) => number) => got.length ? got.reduce((sum, w) => sum + f(w), 0) / got.length : 0
    return {
      wait: Math.max(0, p.patience / p.maxPatience), harmony: mean(w => (factsOf(w.dish.parts).harmony - 1) / 2), taste: mean(w => Number(w.suits)),
      decor: p.table === null ? 0 : decorGrade(this.setup.room, this.thing(p.table)),
    }
  }
  /** Nobody else is let in; guests still outside go home and are not counted as lost. */
  private close() {
    for (const p of this.parties.filter(p => p.state === 'outside')) {
      for (const g of p.guests) { g.path = [{ x: this.floor.door.x + 2, y: g.at.y }]; this.leavers.push({ guest: g, cross: false }) }
    }
    this.parties = this.parties.filter(p => p.state !== 'outside')
    this.events.push({ type: 'closed' })
  }

  // ---- Work

  private tickPlayer(dt: number) {
    const me = this.player
    this.plans = this.plans.filter(j => this.valid(j))
    this.blocked = null
    if (me.job && !this.valid(me.job)) this.stop(me)
    if (!me.job && this.plans.length) {
      const next = this.plans.find(j => j.kind !== 'cook' || this.freeStations(j.wish.dish.station).length)
      if (next) {
        this.plans = this.plans.filter(j => j !== next)
        this.start(me, next)
      } else if (this.plans[0].kind === 'cook') {
        // Every plan needs a station that is taken: wait by it.
        this.blocked = this.plans[0].wish.dish
        const near = this.stations.filter(s => s.kind === this.blocked!.station), end = me.path[me.path.length - 1] ?? me.at
        if (!near.some(s => this.sides.get(s.id)!.some(q => same(q, end)))) this.goTo(me, near)
      }
    }
    if (!me.job && !this.blocked) this.makeRoom(me)
    this.practice.walk += this.work(me, dt)
  }
  private tickStaff(w: Worker, dt: number) {
    if (w.job && !this.valid(w.job)) this.stop(w)
    if (!w.job) {
      const duties: readonly string[] = DUTIES[w.who as StaffId]
      const next = this.open().find(o => duties.includes(o.kind) && !this.spared(o) && (o.kind !== 'cook' || (this.blocked?.station !== o.wish.dish.station && this.freeStations(o.wish.dish.station).length)))
      if (next) this.start(w, { ...next, id: ++this.ids })
      else if (!this.goBack(w)) this.makeRoom(w)
    }
    this.work(w, dt)
  }
  /** Whether there still is anything to do; the guests may have left. */
  private valid(j: Job): boolean {
    switch (j.kind) {
      case 'order': return this.partyAt(j.table)?.state === 'ready'
      case 'clear': return this.used.has(j.table)
      case 'calm': { const p = this.partyAt(j.table); return !!p && !p.calmed && this.waiting(p) }
      case 'cook': return !!this.partyOf(j.wish)
      case 'carry': j.wishes = j.wishes.filter(w => this.partyOf(w)); return j.wishes.length > 0
    }
  }
  private freeStations(kind: StationKind) {
    return this.stations.filter(s => s.kind === kind && ![this.player, ...this.staff].some(w => w.job?.station === s))
  }
  private start(w: Worker, job: Job) {
    w.job = job
    w.step = 'go'
    if (job.kind === 'cook') {
      const free = this.freeStations(job.wish.dish.station), tapped = free.filter(s => s.id === job.from)
      job.station = this.goTo(w, tapped.length ? tapped : free)
    } else this.goTo(w, [this.thing(job.kind === 'carry' ? job.pass! : job.table)])
  }
  private stop(w: Worker) {
    w.job = null
    w.step = 'go'
    w.path = w.path.slice(0, 1)
  }
  /** Moves the work on. Returns the squares walked. */
  private work(w: Worker, dt: number): number {
    const walked = follow(w, PACE.walk * w.skills.walk * dt), { job } = w
    if (!job) return walked
    // Waiting for a place on a pass is not work.
    if (job.kind !== 'cook' || w.step !== 'bring' || job.wish.pass !== null) w.busy += dt
    if (w.step === 'work') {
      if ((w.left -= dt) <= 0) this.done(w, job)
    } else if (job.kind === 'cook' && w.step === 'bring') this.bringToPass(w, job)
    else if (!w.path.length) this.arrive(w, job)
    else if (job.kind === 'carry' && w.step === 'bring' && job.via === undefined && !job.wishes.some(x => this.standsBy(x, w.path[w.path.length - 1]))) this.toGuests(w, job)
    return walked
  }
  private arrive(w: Worker, job: Job) {
    if (job.kind === 'carry') {
      if (w.step === 'go' || job.via !== undefined) this.pickUp(w, job)
      else this.serve(w, job)
      return
    }
    const { skills } = w
    if (job.kind === 'cook') {
      this.stats.spent += job.wish.dish.cost
      this.move(job.wish, 'cooking')
      w.station = job.station
    }
    w.step = 'work'
    w.left = w.total = job.kind === 'cook' ? job.wish.dish.seconds / skills.cook / STATION_SPEED[job.station!.level] : PACE[job.kind] / skills.table
  }
  private done(w: Worker, job: Job) {
    if (job.kind === 'cook') {
      job.station = undefined
      this.move(job.wish, 'held')
      w.step = 'bring'
      if (w === this.player) this.practice.cook++
      this.events.push({ type: 'cooked', who: w.who })
      return
    }
    if (job.kind === 'carry') return
    if (w === this.player) this.practice.table++
    if (job.kind === 'clear') {
      this.used.delete(job.table)
      this.events.push({ type: 'cleared', who: w.who })
    } else {
      const party = this.partyAt(job.table)!
      if (job.kind === 'calm') {
        party.calmed = true
        party.patience = Math.min(party.maxPatience, party.patience + party.maxPatience * PACE.calmed)
      } else {
        party.state = 'ordered'
        const orders = party.critic ? this.shuffle(this.menu).slice(0, CRITIC.dishes).map(dish => ({ dish, suits: false, seat: 0 }))
          : party.guests.map(({ kind }, seat) => ({ ...(kind ? pick(kind, this.menu, this.rng) : { dish: this.menu[Math.floor(this.rng() * this.menu.length)], suits: false }), seat }))
        party.wishes = orders.map(order => ({
          ...order,
          id: ++this.ids, party: party.id, place: 'wanted', since: this.time, pass: null, eating: 0,
        }))
        const pleased = party.wishes.filter(x => x.suits).length / party.wishes.length
        party.patience = Math.min(party.maxPatience, party.patience + party.maxPatience * TASTE.cheers * pleased)
      }
      this.events.push({ type: job.kind === 'calm' ? 'calmed' : 'ordered', party })
    }
    this.stop(w)
  }
  /** A cooked dish goes to a pass with a free place. With none, the staff wait there and the player takes it straight to the guest, so a full pass never holds the player up. */
  private bringToPass(w: Worker, job: Job & { kind: 'cook' }) {
    const { wish } = job
    if (wish.pass === null) {
      const free = this.passes.filter(p => this.parties.flatMap(q => q.wishes).filter(x => x.pass === p.id).length < PASS_ROOM[p.level])
      if (free.length) wish.pass = this.goTo(w, free).id
      else if (w === this.player) {
        this.move(wish, 'tray')
        w.job = { kind: 'carry', wishes: [wish], pass: null, from: job.from, since: this.time, id: job.id }
        this.goTo(w, [this.thing(this.partyOf(wish)!.table!)])
        return
      } else if (!w.path.length && !this.passes.some(p => this.sides.get(p.id)!.some(s => same(s, w.at)))) this.goTo(w, this.passes)
    }
    if (wish.pass === null || w.path.length) return
    this.move(wish, 'pass')
    this.stop(w)
  }
  /** Takes what the person came for and fills the other hand: first with dishes for the same guests, then with the longest waiting. */
  private pickUp(w: Worker, job: Job & { kind: 'carry' }) {
    job.pass = job.via ?? job.pass
    job.via = undefined
    const more = this.open().flatMap(o => o.kind === 'carry' && o.pass === job.pass ? o.wishes : [])
    const same = more.filter(x => job.wishes.some(y => y.party === x.party))
    job.wishes = [...new Set([...job.wishes, ...same, ...more])].slice(0, w.skills.hands)
    for (const x of job.wishes) { this.move(x, 'tray'); x.pass = null }
    w.step = 'bring'
    // Whoever is trained to carry more also calls at the other passes, as one pass rarely has that many plates.
    const others = w.skills.hands > SKILLS.player.hands && job.wishes.length < w.skills.hands ? this.passes.filter(p => p.id !== job.pass && this.open().some(o => o.kind === 'carry' && o.pass === p.id)) : []
    if (others.length) job.via = this.goTo(w, others).id
    else this.toGuests(w, job)
  }
  private toGuests(w: Worker, job: Job & { kind: 'carry' }) {
    this.goTo(w, [...new Set(job.wishes.map(x => this.partyOf(x)!.table!))].map(id => this.thing(id)))
  }
  /** Serves every table the person can reach from here, then goes on to the next one. */
  private serve(w: Worker, job: Job & { kind: 'carry' }) {
    const here = job.wishes.filter(x => this.standsBy(x, w.at))
    for (const x of here) {
      this.move(x, 'eating')
      x.eating = PACE.eat
      this.pay(x)
      if (!this.partyOf(x)!.critic) this.stats.served++
      w.carried++
    }
    if (here.length) this.events.push({ type: 'served', who: w.who })
    job.wishes = job.wishes.filter(x => !here.includes(x))
    if (job.wishes.length) this.toGuests(w, job)
    else this.stop(w)
  }
  /** Guests pay for a dish once they get it, and more for one they like. */
  private pay(w: Wish) {
    const party = this.partyOf(w)!, { kind } = party.guests[w.seat], extra = w.suits ? TASTE.extra : 0
    party.bill += w.dish.price + extra
    if (party.critic) return
    this.taste.extra += extra
    this.taste.hearts += factsOf(w.dish.parts).harmony
    if (w.suits) this.taste.pleased++
    if (!kind) return
    const seen = this.kinds[kind] ??= { served: 0, pleased: 0 }
    seen.served++
    if (w.suits) seen.pleased++
  }
  private standsBy(w: Wish, at: Point) { return this.sides.get(this.partyOf(w)!.table!)!.some(s => same(s, at)) }
  private move(w: Wish, to: Wish['place']) {
    w.place = to
    w.since = this.time
  }

  // ---- Walking

  /** Sends a person to the nearest of these things. They walk through each other, but rather do not stand on one another. Returns which one it is. */
  private goTo(w: Worker, things: Placed[]): Placed {
    const way = this.floor.path(w.at, things.flatMap(t => this.sides.get(t.id)!), s => this.stoodOn(s, w) ? 2 : 0)!
    w.path = way
    return things.find(t => this.sides.get(t.id)!.some(s => same(s, way[way.length - 1])))!
  }
  private stoodOn(s: Square, except: Worker) {
    return [this.player, ...this.staff].some(w => w !== except && same(w.path[w.path.length - 1] ?? w.at, s))
  }
  /** A cook with nothing to do waits by the station they used last, unless somebody else stands there. New work turns them around on the way. */
  private goBack(w: Worker): boolean {
    if (!w.station || w.path.length) return false
    const sides = this.sides.get(w.station.id)!, free = sides.filter(s => !this.stoodOn(s, w))
    if (!free.length || sides.some(s => same(s, w.at))) return false
    w.path = this.floor.path(w.at, free) ?? []
    return w.path.length > 0
  }
  /** Somebody with nothing to do steps aside when another person comes to the same square. */
  private makeRoom(w: Worker) {
    if (w.path.length || !this.stoodOn(w.at, w)) return
    w.path = this.floor.path(w.at, this.floor.squares, s => this.stoodOn(s, w) ? 50 : 0) ?? []
  }

  private measure(dt: number) {
    const add = (what: keyof Waits, n = 1) => { this.waits[what] += n * dt }
    for (const w of this.open()) {
      if (w.kind !== 'cook') add(w.kind as 'order' | 'clear' | 'carry')
      else add(this.freeStations(w.wish.dish.station).length ? 'cook' : 'station')
    }
    for (const p of this.parties) {
      if (p.state === 'outside') add('table')
      add('pass', p.wishes.filter(w => w.place === 'held' && w.pass === null).length)
    }
  }
  private finish() {
    this.over = true
    // Nobody ever forgets about them: without a visit it is a failed one.
    if (this.setup.critic) this.critic ??= this.criticVisit()
    this.plans = []
    this.events.push({ type: 'end' })
  }
  /** To be saved once the shift is over. */
  get result(): ShiftResult {
    const { earned, tips, spent, served, lost, parties, mood } = this.stats, { pleased, hearts } = this.taste, { walk, cook, table } = this.practice
    return { earned, tips, spent, served, lost, practice: { walk: Math.round(walk), cook, table }, content: { parties, mood, pleased, hearts }, kinds: this.kinds, visits: this.visits, ...(this.critic && { critic: this.critic }) }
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

const same = (a: Point, b: Point) => a.x === b.x && a.y === b.y
/** The middle of a table, which is where its signs belong. */
export const middleOf = (t: Placed): Point => {
  const chairs = chairsOf(t), last = chairs[chairs.length - 1]
  return { x: (chairs[0].x + last.x) / 2, y: (chairs[0].y + last.y) / 2 }
}
