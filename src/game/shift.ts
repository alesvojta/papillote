/**
 * One shift, simulated without any rendering. The UI sends commands (`send`, `pick`, …),
 * advances time with `tick`, and reads the public state plus drained events.
 *
 * One or two players share everything except what belongs to a `Player`. Commands take the
 * player's number last; alone it is always 0.
 */
import {
  COOKS, LOOKALIKE, PACE, PLAIN_DECOYS, portionOf, POWER, RECIPES, TIER,
  type ItemId, type PowerupId, type RecipeId, type StockId, type Tier,
} from './content'
import { SOLO, walk, type Point, type Stands } from './movement'
import { addMastery, emergencyPrice, isWorking, menuOf, portionCost, portions, wasteFine, type Save } from './save'

export interface Order { id: number; recipe: RecipeId; patience: number; maxPatience: number; bonusLeft: number; seat: number; face: number }
export interface Plate { id: number; recipe: RecipeId; tier: Tier; pay: number; perfect: boolean; slot: number }
export interface TableItem { id: number; item: ItemId; slot: number; picked: boolean; swept: boolean }
export interface TableSession {
  id: number
  /** The order this dish is meant for, if anyone ordered it. */
  order?: number
  recipe: RecipeId; tier: Tier; items: TableItem[]; picked: ItemId[]
  time: number; maxTime: number; mistakes: number
  peeked: boolean; peekLeft: number; swapIn: number
}
/** Something the player character can be sent to. */
export type Target =
  /** Without a spot, or when it is taken, the nearest free table is used. */
  | { kind: 'table'; recipe?: RecipeId; order?: number; spot?: number }
  | { kind: 'plate'; id: number }
  | { kind: 'crate'; stock: StockId }
  /** A place on the counter to put a dish back on; when taken, any free one is used. */
  | { kind: 'counter'; slot: number }
  | { kind: 'pass' }
  | { kind: 'bin' }

export type Refusal = 'counterFull' | 'handsFull' | 'emptyHands' | 'notOrdered' | 'noMoney' | 'missing' | 'noUse'
export type GameEvent =
  | { type: 'orderIn' | 'orderLost'; order: Order }
  | { type: 'served'; order: Order; plate: Plate; earned: number; bonus: number }
  | { type: 'end' }
  | { type: 'pick' | 'mistake' | 'swap' | 'ruined' | 'take' | 'putDown' | 'binned'; who: number }
  | { type: 'cooked'; plate: Plate }
  | { type: 'tierUp'; recipe: RecipeId; tier: Tier }
  | { type: 'bought'; stock: StockId; price: number; who: number }
  | { type: 'powerup'; powerup: PowerupId }
  | { type: 'refused'; why: Refusal; missing?: StockId[]; who: number }

/** `lost` and `ruined` include the orders and dishes left over at the end, `waste` is the fine paid for those. */
export interface Stats { served: number; lost: number; ruined: number; waste: number; earned: number; bonus: number; emergency: number; tierUps: { recipe: RecipeId; tier: Tier }[] }

/** What each player has to themselves. */
export interface Player {
  at: Point
  queue: Target[]
  carrying: Plate[]
  table: TableSession | null
  /** Stands at a table deciding what to cook. */
  choosing: boolean
  /** The table used now or last. */
  spot: number
  cooked: number
  served: number
}
/** Seconds from the order until the quick bonus is gone. */
const bonusTime = (r: RecipeId) => PACE.bonusBase + RECIPES[r].steps.length * PACE.bonusPerStep
/** How much of a bonus is left, from 1 to 0: all of it at first, then it fades evenly until its time is up. */
export const fading = (left: number, time: number, steady: number) => Math.max(0, Math.min(1, left / (time * (1 - steady))))
/** The share of the price paid on top if the order was served right now. */
export const quickBonus = (o: Order) => PACE.bonusShare * fading(o.bonusLeft, bonusTime(o.recipe), PACE.bonusSteady)

export const isBusy = (p: Player) => p.table !== null || p.choosing

/** A hired cook during a shift. */
export interface CookAtWork {
  /** Position among the hired ones, which decides who it is. */
  who: number
  recipe: RecipeId
  /** The dish being made, and the order it is meant for. */
  dish: { order: number; left: number } | null
  cooked: number
}

/** Everything a screen needs from a shift, whether it is computed here or in the other player's browser. */
export interface ShiftSource {
  readonly save: Save
  readonly menu: RecipeId[]
  readonly seats: number
  readonly timeLeft: number
  readonly orders: Order[]
  readonly plates: Plate[]
  readonly players: Player[]
  readonly cooks: CookAtWork[]
  readonly espresso: number
  readonly bell: number
  readonly stats: Stats
  send(target: Target): boolean
  cook(recipe: RecipeId): void
  pick(itemId: number): boolean
  peek(): void
  leaveTable(): void
  use(p: PowerupId): void
  tick(dt: number): void
  drain(): GameEvent[]
}

const QUEUE_LIMIT = 6
const sameTarget = (a: Target, b: Target) => JSON.stringify(a) === JSON.stringify(b)

/** Adds a step to a player's plan, unless it is full or the step makes no sense twice. */
export function enqueue(queue: Target[], target: Target): boolean {
  if (queue.length >= QUEUE_LIMIT) return false
  const last = queue.at(-1)
  if (target.kind !== 'crate' && last && sameTarget(last, target)) return false
  if ((target.kind === 'plate' || target.kind === 'table') && queue.some(q => sameTarget(q, target))) return false
  queue.push(target)
  return true
}
/** Takes one item off the table. Null when it cannot be picked at all. */
export function pickItem(t: TableSession | null, itemId: number): 'right' | 'wrong' | null {
  const it = t?.items.find(i => i.id === itemId)
  if (!t || !it || it.picked || it.swept) return null
  const steps = RECIPES[t.recipe].steps
  const right = TIER[t.tier].ordered ? steps[t.picked.length] === it.item : steps.includes(it.item)
  if (!right) {
    t.mistakes++
    t.time -= PACE.mistakeSeconds
    return 'wrong'
  }
  it.picked = true
  t.picked.push(it.item)
  return 'right'
}
const isDone = (t: TableSession) => t.picked.length === RECIPES[t.recipe].steps.length

export interface ShiftOptions {
  stands?: Stands
  /** Each player's own choice of tiers; the saved choice applies where missing. */
  tiers?: Partial<Record<RecipeId, Tier>>[]
}

export class Shift implements ShiftSource {
  timeLeft = PACE.shiftLength
  orders: Order[] = []
  plates: Plate[] = []
  readonly players: Player[]
  readonly cooks: CookAtWork[]
  over = false
  /** Seconds of espresso left. */
  espresso = 0
  /** Dishes the golden bell will still double. */
  bell = 0
  readonly menu: RecipeId[]
  readonly stats: Stats = { served: 0, lost: 0, ruined: 0, waste: 0, earned: 0, bonus: 0, emergency: 0, tierUps: [] }

  private nextOrderIn = 1
  private ids = 0
  private events: GameEvent[] = []

  private stands: Stands
  private tiers: Partial<Record<RecipeId, Tier>>[]

  constructor(readonly save: Save, private rng: () => number = Math.random, { stands = SOLO, tiers = [] }: ShiftOptions = {}) {
    this.menu = menuOf(save)
    this.cooks = save.cooks.flatMap((recipe, who) => recipe && isWorking(save, who) ? [{ who, recipe, dish: null, cooked: 0 }] : [])
    this.stands = stands
    this.tiers = tiers
    this.players = stands.start.map((at, spot) => ({
      at: { ...at }, queue: [], carrying: [], table: null, choosing: false, spot, cooked: 0, served: 0,
    }))
  }

  // Shortcuts to the first player, who is the only one in a game for one.
  get queue() { return this.players[0].queue }
  get table() { return this.players[0].table }
  get carrying() { return this.players[0].carrying }

  get seats() { return 3 + this.save.upgrades.seat }
  get hands() { return 1 + this.save.upgrades.tray }
  get speed() { return PACE.walkSpeed * (1 + 0.2 * this.save.upgrades.boots) * (this.espresso > 0 ? POWER.espressoSpeed : 1) }

  drain(): GameEvent[] {
    const out = this.events
    this.events = []
    return out
  }

  // ---- Commands

  /** Queues a walk. Clicks add up, so a whole trip can be planned at once. */
  send(target: Target, who = 0): boolean {
    return !this.over && enqueue(this.players[who].queue, target)
  }

  cook(recipe: RecipeId, who = 0, order?: number): boolean {
    const me = this.players[who]
    if (this.over || me.table) return false
    me.choosing = false
    if (this.counterFull) return this.refuse('counterFull', who)
    if (portions(this.save, recipe) < 1) {
      this.events.push({ type: 'refused', why: 'missing', missing: portionOf(recipe).filter(i => this.save.stock[i] < 1), who })
      return false
    }
    for (const i of portionOf(recipe)) this.save.stock[i]--
    const tier = this.tiers[who]?.[recipe] ?? this.save.recipes[recipe].tier
    const steps = RECIPES[recipe].steps
    const maxTime = (PACE.cookBase + steps.length * PACE.cookPerStep) * (1 + 0.15 * this.save.upgrades.clock)
    const slots = this.shuffle(Array.from({ length: PACE.tableSlots }, (_, i) => i))
    const items = this.shuffle([...steps, ...this.decoys(steps, tier)])
      .map((item, i) => ({ id: ++this.ids, item, slot: slots[i], picked: false, swept: false }))
    me.table = {
      id: ++this.ids, order: order ?? this.unclaimed(recipe),
      recipe, tier, items, picked: [], time: maxTime, maxTime, mistakes: 0,
      peeked: false, peekLeft: 0, swapIn: PACE.swapEvery,
    }
    return true
  }
  /** A dish being cooked already has its place on the counter. */
  private get counterFull() {
    return this.plates.length + this.players.filter(p => p.table).length + this.cooks.filter(c => c.dish).length >= PACE.counterSlots
  }
  /** Orders for this dish that nobody is cooking yet, the most urgent first. */
  private open(recipe: RecipeId): Order[] {
    return this.orders.filter(o => o.recipe === recipe && !this.players.some(p => p.table?.order === o.id) && !this.cooks.some(c => c.dish?.order === o.id))
      .sort((a, b) => a.patience - b.patience)
  }
  private unclaimed(recipe: RecipeId): number | undefined {
    return this.open(recipe)[0]?.id
  }

  pick(itemId: number, who = 0): boolean {
    const me = this.players[who]
    const result = pickItem(me.table, itemId)
    if (!result) return false
    this.events.push({ type: result === 'right' ? 'pick' : 'mistake', who })
    if (isDone(me.table!)) this.finishDish(me)
    return result === 'right'
  }

  /** Shows the recipe for a moment; the dish then pays like tier 1. */
  peek(who = 0) {
    const t = this.players[who].table
    if (!t || TIER[t.tier].hint) return
    t.peeked = true
    t.peekLeft = PACE.peekSeconds
  }

  /** Leaves the table. Ingredients already used are lost, the rest goes back. */
  leaveTable(who = 0) {
    const me = this.players[who], t = me.table
    me.choosing = false
    if (!t) return
    for (const i of portionOf(t.recipe)) this.save.stock[i]++
    for (const p of t.picked) {
      const used = p === 'bunTop' || p === 'bunBottom' ? 'bun' : (p as StockId)
      if (p === 'bunTop' && t.picked.includes('bunBottom')) continue
      this.save.stock[used]--
    }
    me.table = null
  }

  /** Uses up one powerup, unless it would do nothing right now. */
  use(p: PowerupId, who = 0): boolean {
    if (this.over || !this.save.loadout.includes(p) || this.save.powerups[p] < 1) return false
    if (!this.applyPowerup(p, who)) return this.refuse('noUse', who)
    this.save.powerups[p]--
    this.events.push({ type: 'powerup', powerup: p })
    return true
  }
  private applyPowerup(p: PowerupId, who: number): boolean {
    switch (p) {
      case 'espresso':
        if (this.espresso > 0) return false
        this.espresso = POWER.espressoSeconds
        return true
      case 'pretzels':
        // Refilling a nearly full customer would be a waste.
        if (!this.orders.some(o => o.patience < o.maxPatience * 0.9)) return false
        for (const o of this.orders) o.patience = Math.min(o.maxPatience, o.patience + o.maxPatience * POWER.pretzelsShare)
        return true
      case 'broom': {
        const t = this.players[who].table
        const junk = t?.items.filter(i => !i.swept && !RECIPES[t.recipe].steps.includes(i.item)) ?? []
        for (const i of junk) i.swept = true
        return junk.length > 0
      }
      case 'bell':
        if (this.bell > 0) return false
        this.bell = POWER.bellDishes
        return true
    }
  }

  // ---- Time

  tick(dt: number) {
    if (this.over) return
    this.timeLeft = Math.max(0, this.timeLeft - dt)
    this.espresso = Math.max(0, this.espresso - dt)
    this.tickOrders(dt)
    this.players.forEach((p, who) => {
      this.tickTable(p, who, dt)
      this.tickPlayer(p, who, dt)
    })
    for (const c of this.cooks) this.tickCook(c, dt)
    // With everybody served and no time for another customer, there is nothing to wait for.
    if (this.timeLeft <= 0 || (!this.orders.length && !this.feasible().length)) this.finish()
  }

  private tickOrders(dt: number) {
    for (const o of this.orders) {
      o.patience -= dt
      o.bonusLeft = Math.max(0, o.bonusLeft - dt)
    }
    for (const order of this.orders.filter(o => o.patience <= 0)) {
      this.stats.lost++
      this.events.push({ type: 'orderLost', order })
    }
    this.orders = this.orders.filter(o => o.patience > 0)

    this.nextOrderIn -= dt
    // An empty restaurant is boring: bring the next customer sooner.
    if (this.orders.length === 0) this.nextOrderIn = Math.min(this.nextOrderIn, 1.5)
    if (this.nextOrderIn > 0 || this.orders.length >= this.seats) return
    const wishes = this.feasible()
    if (!wishes.length) return
    this.nextOrderIn = this.orderGap() * (0.8 + this.rng() * 0.4)
    const recipe = this.nextWish(wishes)
    const maxPatience = (34 + RECIPES[recipe].steps.length * 4) * (1 + 0.15 * this.save.upgrades.stools)
    const taken = this.orders.map(o => o.seat)
    const seat = Array.from({ length: this.seats }, (_, i) => i).find(i => !taken.includes(i))!
    const order: Order = {
      id: ++this.ids, recipe, patience: maxPatience, maxPatience, seat,
      bonusLeft: bonusTime(recipe),
      face: Math.floor(this.rng() * 6),
    }
    this.orders.push(order)
    this.events.push({ type: 'orderIn', order })
  }

  /** Dishes on the menu that can still be served before closing time, after all the orders already waiting. */
  private feasible(): RecipeId[] {
    const cooking = (r: RecipeId) => PACE.orderBase - PACE.orderCarry + RECIPES[r].steps.length * PACE.orderPerStep
    const ready = [...this.plates, ...this.players.flatMap(p => p.carrying)].map(p => p.recipe)
    let work = 0
    for (const o of this.orders) {
      work += PACE.orderCarry
      const i = ready.indexOf(o.recipe)
      if (i >= 0) ready.splice(i, 1)
      else if (!this.cooks.some(c => c.dish?.order === o.id)) work += cooking(o.recipe)
    }
    const left = this.timeLeft - work / this.players.length - PACE.orderCarry
    return this.menu.filter(r => cooking(r) <= left)
  }

  /** Customers rather order what an idle cook can make right away. */
  private nextWish(wishes: RecipeId[]): RecipeId {
    const weights = wishes.map(r => this.cooks.some(c => c.recipe === r && !c.dish) && !this.open(r).length && portions(this.save, r) > 0 ? COOKS.idleWish : 1)
    let at = this.rng() * weights.reduce((sum, w) => sum + w, 0)
    return wishes.find((_, i) => (at -= weights[i]) < 0) ?? wishes.at(-1)!
  }

  /** Word gets around: more shifts and a longer menu bring customers faster. */
  private orderGap() {
    const alone = Math.max(7.5, 15 - 0.4 * Math.min(this.save.shifts, 10) - 0.7 * this.menu.length)
    return alone * COOKS.gap[this.cooks.length] * (this.players.length > 1 ? PACE.duoGap : 1)
  }

  private tickTable(me: Player, who: number, dt: number) {
    const t = me.table
    if (!t) return
    t.time -= dt
    t.peekLeft = Math.max(0, t.peekLeft - dt)
    if (t.time <= 0) {
      me.table = null
      this.stats.ruined++
      this.events.push({ type: 'ruined', who })
      return
    }
    if (!TIER[t.tier].swaps) return
    t.swapIn -= dt
    if (t.swapIn > 0) return
    t.swapIn = PACE.swapEvery
    const [a, b] = this.shuffle(t.items.filter(i => !i.picked && !i.swept))
    if (!a || !b) return
    ;[a.slot, b.slot] = [b.slot, a.slot]
    this.events.push({ type: 'swap', who })
  }

  /** Cooks only what somebody ordered and nobody else has made or is about to make. */
  private tickCook(me: CookAtWork, dt: number) {
    if (me.dish) {
      me.dish.left -= dt
      if (me.dish.left > 0) return
      me.dish = null
      me.cooked++
      this.serveUp({ recipe: me.recipe, tier: 1, perfect: false, pay: RECIPES[me.recipe].price })
    }
    const order = this.orderFor(me.recipe)
    // A dish that would not make it to the pass by closing time is left to the player.
    if (this.timeLeft < COOKS.seconds + PACE.orderCarry) return
    if (!order || this.counterFull || portions(this.save, me.recipe) < 1) return
    for (const i of portionOf(me.recipe)) this.save.stock[i]--
    me.dish = { order: order.id, left: COOKS.seconds }
  }
  private orderFor(recipe: RecipeId): Order | undefined {
    const ready = [...this.plates, ...this.players.flatMap(p => p.carrying)].filter(p => p.recipe === recipe).length
    // Dishes under way whose customer has left will do for another one.
    const spare = [...this.players.map(p => p.table), ...this.cooks.map(c => c.dish && { recipe: c.recipe, order: c.dish.order })]
      .filter(d => d?.recipe === recipe && !this.orders.some(o => o.id === d.order)).length
    const planned = this.players.flatMap(p => p.queue).flatMap(q => q.kind === 'table' ? [q.order] : [])
    // Finished dishes go to the most urgent customers.
    return this.open(recipe).slice(ready + spare).find(o => !planned.includes(o.id) && o.patience > COOKS.seconds)
  }

  private tickPlayer(me: Player, who: number, dt: number) {
    if (isBusy(me)) return
    const target = me.queue[0]
    if (!target) return
    if (target.kind === 'table') me.spot = this.freeTable(me, target.spot)
    const stand = this.standFor(target, me.spot)
    if (!stand) { me.queue.shift(); return }
    if (!walk(me.at, stand, this.speed * dt)) return
    me.queue.shift()
    this.arrive(target, me, who)
  }
  /** There are as many tables as players, so one is always free. */
  private freeTable(me: Player, wanted?: number): number {
    const free = this.stands.tables.map((_, i) => i).filter(i => !this.players.some(p => p !== me && isBusy(p) && p.spot === i))
    if (wanted !== undefined && free.includes(wanted)) return wanted
    const far = (i: number) => Math.hypot(this.stands.tables[i].x - me.at.x, this.stands.tables[i].y - me.at.y)
    return free.sort((a, b) => far(a) - far(b))[0]
  }

  private standFor(t: Target, spot: number): Point | null {
    if (t.kind === 'table') return this.stands.tables[spot]
    if (t.kind === 'plate') {
      const plate = this.plates.find(p => p.id === t.id)
      return plate ? this.stands.plate(plate.slot) : null
    }
    if (t.kind === 'counter') return this.stands.plate(t.slot)
    return this.stands[t.kind]
  }

  private arrive(target: Target, me: Player, who: number) {
    switch (target.kind) {
      case 'table':
        if (target.recipe) this.cook(target.recipe, who, target.order)
        else if (this.menu.length === 1) this.cook(this.menu[0], who)
        else me.choosing = true
        return
      case 'plate': {
        if (me.carrying.length >= this.hands) { this.refuse('handsFull', who); return }
        const i = this.plates.findIndex(p => p.id === target.id)
        me.carrying.push(...this.plates.splice(i, 1))
        this.events.push({ type: 'take', who })
        return
      }
      case 'pass': return this.deliver(me, who)
      case 'counter': return this.putDown(me, who, target.slot)
      case 'bin':
        if (!me.carrying.length) { this.refuse('emptyHands', who); return }
        me.carrying = []
        this.events.push({ type: 'binned', who })
        return
      case 'crate': {
        const price = emergencyPrice(target.stock)
        if (this.save.coins < price) { this.refuse('noMoney', who); return }
        this.save.coins -= price
        this.save.stock[target.stock]++
        this.stats.emergency += price
        this.events.push({ type: 'bought', stock: target.stock, price, who })
      }
    }
  }

  // ---- Outcomes

  private deliver(me: Player, who: number) {
    if (!me.carrying.length) { this.refuse('emptyHands', who); return }
    const kept: Plate[] = []
    for (const plate of me.carrying) {
      const order = this.orders.filter(o => o.recipe === plate.recipe).sort((a, b) => a.patience - b.patience)[0]
      if (!order) { kept.push(plate); continue }
      const bonus = Math.round(plate.pay * quickBonus(order))
      const earned = (plate.pay + bonus) * (this.bell > 0 ? POWER.bellFactor : 1)
      this.bell = Math.max(0, this.bell - 1)
      this.orders = this.orders.filter(o => o !== order)
      this.save.coins += earned
      this.stats.served++
      me.served++
      this.stats.earned += earned
      this.stats.bonus += bonus
      this.events.push({ type: 'served', order, plate, earned, bonus })
    }
    if (kept.length === me.carrying.length) this.refuse('notOrdered', who)
    me.carrying = kept
  }

  /** Puts one dish back on the counter, first of all one that nobody has ordered. */
  private putDown(me: Player, who: number, slot: number) {
    if (!me.carrying.length) { this.refuse('emptyHands', who); return }
    if (this.counterFull) { this.refuse('counterFull', who); return }
    const plate = me.carrying.find(p => !this.orders.some(o => o.recipe === p.recipe)) ?? me.carrying.at(-1)!
    me.carrying = me.carrying.filter(p => p !== plate)
    this.plates.push({ ...plate, slot: this.freeSlot(slot) })
    this.events.push({ type: 'putDown', who })
  }
  /** Callers make sure that there is one. */
  private freeSlot(wanted = 0): number {
    return [wanted, 0, 1, 2].find(s => !this.plates.some(p => p.slot === s))!
  }

  private finishDish(me: Player) {
    const t = me.table!
    const perfect = t.mistakes === 0 && !t.peeked
    const bonus = t.peeked ? 1 : TIER[t.tier].pay
    this.serveUp({
      recipe: t.recipe, tier: t.tier, perfect,
      pay: Math.round(RECIPES[t.recipe].price * bonus * (perfect ? 1.1 : 1)),
    })
    me.table = null
    me.cooked++
    if (!t.peeked && addMastery(this.save, t.recipe, t.tier)) {
      const up = { recipe: t.recipe, tier: this.save.recipes[t.recipe].unlocked }
      this.stats.tierUps.push(up)
      this.events.push({ type: 'tierUp', ...up })
    }
  }

  private serveUp(dish: Omit<Plate, 'id' | 'slot'>) {
    const plate: Plate = { ...dish, id: ++this.ids, slot: this.freeSlot() }
    this.plates.push(plate)
    this.events.push({ type: 'cooked', plate })
  }

  private finish() {
    if (this.over) return
    this.players.forEach((p, who) => { this.leaveTable(who); p.queue = [] })
    for (const c of this.cooks) {
      if (c.dish) for (const i of portionOf(c.recipe)) this.save.stock[i]++
      c.dish = null
    }
    this.writeOff()
    this.over = true
    this.save.shifts++
    this.events.push({ type: 'end' })
  }

  /** Orders not served in time, and finished dishes on the counter or in someone's hands. A dish made for a waiting customer is fined once. */
  private writeOff() {
    const left = [...this.plates, ...this.players.flatMap(p => p.carrying)]
    this.plates = []
    for (const p of this.players) p.carrying = []
    this.stats.ruined += left.length
    this.stats.lost += this.orders.length
    const fined = this.orders.map(o => o.recipe), ordered = [...fined]
    for (const { recipe } of left) {
      const i = ordered.indexOf(recipe)
      if (i >= 0) ordered.splice(i, 1)
      else fined.push(recipe)
    }
    this.orders = []
    this.stats.waste = wasteFine(this.save.coins, fined.map(portionCost))
    this.save.coins -= this.stats.waste
  }

  private refuse(why: Refusal, who: number): false {
    this.events.push({ type: 'refused', why, who })
    return false
  }

  // ---- Randomness

  private decoys(steps: ItemId[], tier: Tier): ItemId[] {
    const { decoys, lookalikes } = TIER[tier]
    // Two ingredients may share a twin, and a twin may itself belong to the recipe.
    const twins = this.shuffle([...new Set(steps.map(s => LOOKALIKE[s]))].filter((x): x is ItemId => !!x && !steps.includes(x))).slice(0, lookalikes)
    const plain = this.shuffle(PLAIN_DECOYS.filter(d => !steps.includes(d) && !twins.includes(d)))
    return [...twins, ...plain].slice(0, decoys)
  }
  private shuffle<T>(list: T[]): T[] {
    const a = [...list]
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(this.rng() * (i + 1))
      ;[a[i], a[j]] = [a[j], a[i]]
    }
    return a
  }
}
