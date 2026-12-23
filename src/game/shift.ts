/**
 * One shift, simulated without any rendering. The UI sends commands (`send`, `pick`, …),
 * advances time with `tick`, and reads the public state plus drained events.
 */
import {
  LOOKALIKE, PACE, PLAIN_DECOYS, portionOf, POWER, RECIPES, TIER,
  type ItemId, type PowerupId, type RecipeId, type StockId, type Tier,
} from './content'
import { walk, STAND, type Point } from './movement'
import { addMastery, emergencyPrice, menuOf, portions, type Save } from './save'

export interface Order { id: number; recipe: RecipeId; patience: number; maxPatience: number; bonusLeft: number; seat: number; face: number }
export interface Plate { id: number; recipe: RecipeId; tier: Tier; pay: number; perfect: boolean; slot: number }
export interface TableItem { id: number; item: ItemId; slot: number; picked: boolean; swept: boolean }
export interface TableSession {
  recipe: RecipeId; tier: Tier; items: TableItem[]; picked: ItemId[]
  time: number; maxTime: number; mistakes: number
  peeked: boolean; peekLeft: number; swapIn: number
}
/** Something the player character can be sent to. */
export type Target =
  | { kind: 'table'; recipe?: RecipeId; order?: number }
  | { kind: 'plate'; id: number }
  | { kind: 'crate'; stock: StockId }
  | { kind: 'pass' }
  | { kind: 'bin' }

export type Refusal = 'counterFull' | 'handsFull' | 'emptyHands' | 'notOrdered' | 'noMoney' | 'missing' | 'noUse'
export type GameEvent =
  | { type: 'orderIn' | 'orderLost'; order: Order }
  | { type: 'served'; order: Order; plate: Plate; earned: number; bonus: number }
  | { type: 'pick' | 'mistake' | 'swap' | 'ruined' | 'take' | 'binned' | 'closing' | 'end' }
  | { type: 'cooked'; plate: Plate }
  | { type: 'tierUp'; recipe: RecipeId; tier: Tier }
  | { type: 'bought'; stock: StockId; price: number }
  | { type: 'powerup'; powerup: PowerupId }
  | { type: 'refused'; why: Refusal; missing?: StockId[] }

export interface Stats { served: number; lost: number; ruined: number; earned: number; bonus: number; emergency: number; tierUps: { recipe: RecipeId; tier: Tier }[] }

const QUEUE_LIMIT = 6
const sameTarget = (a: Target, b: Target) => JSON.stringify(a) === JSON.stringify(b)

export class Shift {
  timeLeft = PACE.shiftLength
  orders: Order[] = []
  plates: Plate[] = []
  carrying: Plate[] = []
  player: Point = { ...STAND.start }
  queue: Target[] = []
  table: TableSession | null = null
  /** The player stands at the table deciding what to cook. */
  choosing = false
  over = false
  /** Seconds of espresso left. */
  espresso = 0
  /** Dishes the golden bell will still double. */
  bell = 0
  readonly menu: RecipeId[]
  readonly stats: Stats = { served: 0, lost: 0, ruined: 0, earned: 0, bonus: 0, emergency: 0, tierUps: [] }

  private nextOrderIn = 1
  private ids = 0
  private events: GameEvent[] = []

  constructor(readonly save: Save, private rng: () => number = Math.random) {
    this.menu = menuOf(save)
  }

  get seats() { return 3 + this.save.upgrades.seat }
  get hands() { return 1 + this.save.upgrades.tray }
  get speed() { return PACE.walkSpeed * (1 + 0.2 * this.save.upgrades.boots) * (this.espresso > 0 ? POWER.espressoSpeed : 1) }
  get busy() { return this.table !== null || this.choosing }
  /** The doors are shut and only waiting customers remain. */
  get closing() { return this.timeLeft <= 0 }

  drain(): GameEvent[] {
    const out = this.events
    this.events = []
    return out
  }

  // ---- Commands

  /** Queues a walk. Clicks add up, so a whole trip can be planned at once. */
  send(target: Target): boolean {
    if (this.over || this.queue.length >= QUEUE_LIMIT) return false
    const last = this.queue.at(-1)
    const repeatable = target.kind === 'crate'
    if (!repeatable && last && sameTarget(last, target)) return false
    if ((target.kind === 'plate' || target.kind === 'table') && this.queue.some(q => sameTarget(q, target))) return false
    this.queue.push(target)
    return true
  }
  clearQueue() { this.queue = [] }

  cook(recipe: RecipeId): boolean {
    if (this.over || this.table) return false
    this.choosing = false
    if (this.plates.length >= PACE.counterSlots) return this.refuse('counterFull')
    if (portions(this.save, recipe) < 1) {
      this.events.push({ type: 'refused', why: 'missing', missing: portionOf(recipe).filter(i => this.save.stock[i] < 1) })
      return false
    }
    for (const i of portionOf(recipe)) this.save.stock[i]--
    const { tier } = this.save.recipes[recipe]
    const steps = RECIPES[recipe].steps
    const maxTime = (PACE.cookBase + steps.length * PACE.cookPerStep) * (1 + 0.15 * this.save.upgrades.clock)
    const slots = this.shuffle(Array.from({ length: PACE.tableSlots }, (_, i) => i))
    const items = this.shuffle([...steps, ...this.decoys(steps, tier)])
      .map((item, i) => ({ id: ++this.ids, item, slot: slots[i], picked: false, swept: false }))
    this.table = {
      recipe, tier, items, picked: [], time: maxTime, maxTime, mistakes: 0,
      peeked: false, peekLeft: 0, swapIn: PACE.swapEvery,
    }
    return true
  }

  pick(itemId: number): boolean {
    const t = this.table
    const it = t?.items.find(i => i.id === itemId)
    if (!t || !it || it.picked || it.swept) return false
    const steps = RECIPES[t.recipe].steps
    const right = TIER[t.tier].ordered ? steps[t.picked.length] === it.item : steps.includes(it.item)
    if (!right) {
      t.mistakes++
      t.time -= PACE.mistakeSeconds
      this.events.push({ type: 'mistake' })
      return false
    }
    it.picked = true
    t.picked.push(it.item)
    this.events.push({ type: 'pick' })
    if (t.picked.length === steps.length) this.finishDish(t)
    return true
  }

  /** Shows the recipe for a moment; the dish then pays like tier 1. */
  peek() {
    const t = this.table
    if (!t || TIER[t.tier].hint) return
    t.peeked = true
    t.peekLeft = PACE.peekSeconds
  }

  /** Leaves the table. Ingredients already used are lost, the rest goes back. */
  leaveTable() {
    this.choosing = false
    const t = this.table
    if (!t) return
    for (const i of portionOf(t.recipe)) this.save.stock[i]++
    for (const p of t.picked) {
      const used = p === 'bunTop' || p === 'bunBottom' ? 'bun' : (p as StockId)
      if (p === 'bunTop' && t.picked.includes('bunBottom')) continue
      this.save.stock[used]--
    }
    this.table = null
  }

  /** Uses up one powerup, unless it would do nothing right now. */
  use(p: PowerupId): boolean {
    if (this.over || !this.save.loadout.includes(p) || this.save.powerups[p] < 1) return false
    if (!this.applyPowerup(p)) return this.refuse('noUse')
    this.save.powerups[p]--
    this.events.push({ type: 'powerup', powerup: p })
    return true
  }
  private applyPowerup(p: PowerupId): boolean {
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
        const t = this.table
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

  /** Ends the shift early, once the doors are shut. */
  close() {
    if (this.closing) this.finish()
  }

  // ---- Time

  tick(dt: number) {
    if (this.over) return
    const wasOpen = !this.closing
    this.timeLeft = Math.max(0, this.timeLeft - dt)
    if (wasOpen && this.closing) this.events.push({ type: 'closing' })
    this.espresso = Math.max(0, this.espresso - dt)
    this.tickOrders(dt)
    this.tickTable(dt)
    this.tickPlayer(dt)
    if (this.closing && this.orders.length === 0) this.finish()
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

    if (this.timeLeft <= PACE.lastCall) return
    this.nextOrderIn -= dt
    // An empty restaurant is boring: bring the next customer sooner.
    if (this.orders.length === 0) this.nextOrderIn = Math.min(this.nextOrderIn, 1.5)
    if (this.nextOrderIn > 0 || this.orders.length >= this.seats) return
    this.nextOrderIn = this.orderGap() * (0.8 + this.rng() * 0.4)
    const recipe = this.pickFrom(this.menu)
    const maxPatience = (34 + RECIPES[recipe].steps.length * 4) * (1 + 0.15 * this.save.upgrades.stools)
    const taken = this.orders.map(o => o.seat)
    const seat = Array.from({ length: this.seats }, (_, i) => i).find(i => !taken.includes(i))!
    const order: Order = {
      id: ++this.ids, recipe, patience: maxPatience, maxPatience, seat,
      bonusLeft: PACE.bonusBase + RECIPES[recipe].steps.length * PACE.bonusPerStep,
      face: Math.floor(this.rng() * 6),
    }
    this.orders.push(order)
    this.events.push({ type: 'orderIn', order })
  }

  /** Word gets around: more shifts and a longer menu bring customers faster. */
  private orderGap() {
    return Math.max(7.5, 15 - 0.4 * Math.min(this.save.shifts, 10) - 0.7 * this.menu.length)
  }

  private tickTable(dt: number) {
    const t = this.table
    if (!t) return
    t.time -= dt
    t.peekLeft = Math.max(0, t.peekLeft - dt)
    if (t.time <= 0) {
      this.table = null
      this.stats.ruined++
      this.events.push({ type: 'ruined' })
      return
    }
    if (!TIER[t.tier].swaps) return
    t.swapIn -= dt
    if (t.swapIn > 0) return
    t.swapIn = PACE.swapEvery
    const [a, b] = this.shuffle(t.items.filter(i => !i.picked && !i.swept))
    if (!a || !b) return
    ;[a.slot, b.slot] = [b.slot, a.slot]
    this.events.push({ type: 'swap' })
  }

  private tickPlayer(dt: number) {
    if (this.busy) return
    const target = this.queue[0]
    if (!target) return
    const stand = this.standFor(target)
    if (!stand) { this.queue.shift(); return }
    if (!walk(this.player, stand, this.speed * dt)) return
    this.queue.shift()
    this.arrive(target)
  }

  private standFor(t: Target): Point | null {
    if (t.kind === 'plate') {
      const plate = this.plates.find(p => p.id === t.id)
      return plate ? STAND.plate(plate.slot) : null
    }
    return STAND[t.kind]
  }

  private arrive(target: Target) {
    switch (target.kind) {
      case 'table':
        if (target.recipe) this.cook(target.recipe)
        else if (this.menu.length === 1) this.cook(this.menu[0])
        else this.choosing = true
        return
      case 'plate': {
        if (this.carrying.length >= this.hands) { this.refuse('handsFull'); return }
        const i = this.plates.findIndex(p => p.id === target.id)
        this.carrying.push(...this.plates.splice(i, 1))
        this.events.push({ type: 'take' })
        return
      }
      case 'pass': return this.deliver()
      case 'bin':
        if (!this.carrying.length) { this.refuse('emptyHands'); return }
        this.carrying = []
        this.events.push({ type: 'binned' })
        return
      case 'crate': {
        const price = emergencyPrice(target.stock)
        if (this.save.coins < price) { this.refuse('noMoney'); return }
        this.save.coins -= price
        this.save.stock[target.stock]++
        this.stats.emergency += price
        this.events.push({ type: 'bought', stock: target.stock, price })
      }
    }
  }

  // ---- Outcomes

  private deliver() {
    if (!this.carrying.length) { this.refuse('emptyHands'); return }
    const kept: Plate[] = []
    for (const plate of this.carrying) {
      const order = this.orders.filter(o => o.recipe === plate.recipe).sort((a, b) => a.patience - b.patience)[0]
      if (!order) { kept.push(plate); continue }
      const bonus = order.bonusLeft > 0 ? Math.round(plate.pay * PACE.bonusShare) : 0
      const earned = (plate.pay + bonus) * (this.bell > 0 ? POWER.bellFactor : 1)
      this.bell = Math.max(0, this.bell - 1)
      this.orders = this.orders.filter(o => o !== order)
      this.save.coins += earned
      this.stats.served++
      this.stats.earned += earned
      this.stats.bonus += bonus
      this.events.push({ type: 'served', order, plate, earned, bonus })
    }
    if (kept.length === this.carrying.length) this.refuse('notOrdered')
    this.carrying = kept
  }

  private finishDish(t: TableSession) {
    const perfect = t.mistakes === 0 && !t.peeked
    const bonus = t.peeked ? 1 : TIER[t.tier].pay
    const used = this.plates.map(p => p.slot)
    const plate: Plate = {
      id: ++this.ids, recipe: t.recipe, tier: t.tier, perfect,
      pay: Math.round(RECIPES[t.recipe].price * bonus * (perfect ? 1.1 : 1)),
      slot: [0, 1, 2].find(s => !used.includes(s))!,
    }
    this.table = null
    this.plates.push(plate)
    this.events.push({ type: 'cooked', plate })
    if (!t.peeked && addMastery(this.save, t.recipe, t.tier)) {
      const up = { recipe: t.recipe, tier: this.save.recipes[t.recipe].unlocked }
      this.stats.tierUps.push(up)
      this.events.push({ type: 'tierUp', ...up })
    }
  }

  private finish() {
    if (this.over) return
    this.leaveTable()
    this.queue = []
    this.over = true
    this.save.shifts++
    this.events.push({ type: 'end' })
  }

  private refuse(why: Refusal): false {
    this.events.push({ type: 'refused', why })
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
  private pickFrom<T>(list: T[]): T { return list[Math.floor(this.rng() * list.length)] }
  private shuffle<T>(list: T[]): T[] {
    const a = [...list]
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(this.rng() * (i + 1))
      ;[a[i], a[j]] = [a[j], a[i]]
    }
    return a
  }
}
