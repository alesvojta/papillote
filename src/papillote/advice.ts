/**
 * What held a shift in Papillote up most, and what the player can do about it in the next break. `Watch` follows a shift
 * and only adds up; `adviceOn` picks one cause out of that.
 */
import { DUTIES, PASS_ROOM } from './content'
import { available, nextRoom, PRICE, resale, spotsFor, UPGRADE_PRICE } from './build'
import { chairsOf, Floor, isTable } from './room'
import { trainable, TRAINING_PRICES, type PapilloteSave } from './save'
import type { PapilloteShift, Party, Wish, Worker } from './shift'
import { SEATS, type ItemKind, type Placed, type Room, type Setup, type ShiftResult, type Skills, type StaffId, type StationKind, type TableKind } from './types'

// ---- Following a shift

/** What a guest is waiting for. `size` = there is a free table, but too small for them. */
export type Cause = 'table' | 'size' | 'order' | 'station' | 'cook' | 'pass' | 'carry' | 'clear'
type Blame = { cause: Cause; station?: StationKind } | null
/** All in seconds. What guests wait for is added up over the guests, so all causes can be compared. */
export interface Seen {
  waits: Record<Cause, number>
  /** `waits.station` by the station it was, and waiting outside for a table by the smallest table that would do. */
  stations: Record<StationKind, number>
  tables: Record<TableKind, number>
  /** Waiting for anything at all. */
  total: number
  /** How long the player did nothing, and how long the shift took. */
  idle: number; time: number
}
const cooks = (id: StaffId) => DUTIES[id].includes('cook')
const TABLES: TableKind[] = ['table2', 'table4', 'table6']

export class Watch {
  readonly seen: Seen = {
    waits: { table: 0, size: 0, order: 0, station: 0, cook: 0, pass: 0, carry: 0, clear: 0 },
    stations: { stove: 0, oven: 0, grill: 0, board: 0 }, tables: { table2: 0, table4: 0, table6: 0 }, total: 0, idle: 0, time: 0,
  }
  tick(s: PapilloteShift, dt: number) {
    const { seen } = this
    seen.time += dt
    if (!s.player.job) seen.idle += dt
    for (const p of s.parties) {
      const outside = p.state === 'outside'
      for (const blame of outside ? this.outside(s, p) : this.seated(s, p)) {
        seen.total += dt * blame.share
        if (!blame.of) continue
        seen.waits[blame.of.cause] += dt * blame.share
        if (blame.of.station) seen.stations[blame.of.station] += dt * blame.share
        if (outside && (blame.of.cause === 'table' || blame.of.cause === 'size')) seen.tables[TABLES.find(k => SEATS[k] >= p.guests.length)!] += dt * blame.share
      }
    }
  }
  /** What each guest at a table waits for; nobody who already eats is in it. */
  private seated(s: PapilloteShift, p: Party): { of: Blame; share: number }[] {
    if (p.state === 'ready') return [{ of: s.doer({ kind: 'order', table: p.table! })?.worker.step === 'work' ? null : { cause: 'order' }, share: p.guests.length }]
    return p.wishes.filter(w => w.place !== 'eating' && w.place !== 'eaten').map(w => ({ of: this.dish(s, w), share: 1 }))
  }
  /** Guests outside wait for whatever holds up the tables that would do for them. */
  private outside(s: PapilloteShift, p: Party): { of: Blame; share: number }[] {
    const tables = s.setup.room.items.filter(i => isTable(i.kind)), size = p.guests.length
    // A table in ordinary use is nobody's fault: there are too few of them, or the free ones are too small.
    const few: Blame = { cause: tables.some(t => SEATS[t.kind as TableKind] < size && !s.used.has(t.id) && !s.partyAt(t.id)) ? 'size' : 'table' }
    const fitting = tables.filter(t => SEATS[t.kind as TableKind] >= size)
    return fitting.flatMap(t => {
      const share = size / fitting.length, there = s.partyAt(t.id)
      if (s.used.has(t.id)) return [{ of: { cause: 'clear' } as Blame, share }]
      const held = there ? this.seated(s, there) : [], all = held.reduce((n, h) => n + h.share, 0)
      return held.length ? held.map(h => ({ of: h.of ?? few, share: share * h.share / all })) : [{ of: few, share }]
    })
  }
  private dish(s: PapilloteShift, w: Wish): Blame {
    if (w.place === 'pass') {
      // On small full passes there is less than René could take at once.
      const passes = s.setup.room.items.filter(i => i.kind === 'pass'), room = passes.reduce((n, p) => n + PASS_ROOM[p.level], 0), hands = Math.max(0, ...s.staff.filter(x => !cooks(x.who as StaffId)).map(x => x.skills.hands))
      return { cause: hands > room && passes.reduce((n, p) => n + s.platesOn(p.id).length, 0) >= room ? 'pass' : 'carry' }
    }
    if (w.place === 'held') return { cause: w.pass === null ? 'pass' : 'cook' }
    // Being cooked or carried.
    if (w.place !== 'wanted') return null
    // Somebody is on the way to it, or the player has planned it.
    if (s.doer(w)) return { cause: 'cook' }
    const { station } = w.dish, all = [s.player, ...s.staff], staff = s.staff.filter(x => cooks(x.who as StaffId))
    const stuck = (x: Worker) => x.job?.kind === 'cook' && x.step === 'bring' && x.job.wish.pass === null && x.job.wish.place === 'held'
    const free = s.setup.room.items.some(i => i.kind === station && !all.some(x => x.job?.kind === 'cook' && x.job.station?.id === i.id))
    if (!free && staff.some(x => !x.job)) return { cause: 'station', station }
    if (staff.some(stuck)) return { cause: 'pass' }
    return free ? { cause: 'cook' } : { cause: 'station', station }
  }
}

// ---- The room as it could be

const put = (room: Room, thing: Placed): Room => ({ ...room, items: [...room.items.filter(i => i.id !== thing.id), thing] })
/** How far things are from the nearest pass. */
function distances(room: Room): (thing: Placed) => number {
  const floor = new Floor(room), far = floor.distanceTo(room.items.filter(i => i.kind === 'pass').flatMap(p => floor.beside(p)))
  return i => Math.min(...floor.beside(i).map(far))
}
/** Squares walked on average from where a dish is cooked to the nearest pass, and from the passes to the tables. */
export function walks({ room, menu }: Pick<Setup, 'room' | 'menu'>): { cook: number; serve: number } {
  const far = distances(room)
  const mean = (list: number[], weights: number[]) => list.length ? list.reduce((n, x, i) => n + x * weights[i], 0) / weights.reduce((a, b) => a + b, 0) : 0
  const tables = room.items.filter(i => isTable(i.kind))
  const kinds = menu.map(d => room.items.filter(i => i.kind === d.station).map(far)).filter(l => l.length)
  return { cook: mean(kinds.map(l => l.reduce((a, b) => a + b) / l.length), kinds.map(() => 1)), serve: mean(tables.map(far), tables.map(t => chairsOf(t).length)) }
}
export interface Move { to: Placed; saved: number }
/** The one move that shortens the walks of the cooks, or of René, most. A pass must not make it longer for the others. Of tables, and of stations of one kind, only the farthest one is moved. */
export function bestMove(setup: Setup, whose: 'cook' | 'serve'): Move | null {
  const { room, menu } = setup, now = walks(setup), other = whose === 'cook' ? 'serve' : 'cook'
  const far = distances(room)
  const group = (i: Placed) => isTable(i.kind) ? 'table' : i.kind
  let best: Move | null = null
  for (const item of room.items) {
    if (item.kind !== 'pass' && !(whose === 'cook' ? menu.some(d => d.station === item.kind) : isTable(item.kind))) continue
    if (item.kind !== 'pass' && room.items.some(o => group(o) === group(item) && far(o) > far(item))) continue
    for (const spot of spotsFor(room, item.kind, item.id)) {
      const to = { ...item, ...spot }, then = walks({ room: put(room, to), menu }), saved = now[whose] - then[whose] - Math.max(0, then[other] - now[other])
      if (saved > (best?.saved ?? 0) + 1e-6) best = { to, saved }
    }
  }
  return best
}

// ---- The advice

/** What can be bought and trained now. */
export interface Available {
  buy: ItemKind[]
  /** Of what the faster version can be bought. */
  faster: (StationKind | 'pass')[]
  train: { id: StaffId; skill: keyof Skills }[]
  /** Whether the room can be made bigger. */
  extend?: boolean
  /** Whether the player has to save up for it. Without this everything counts as affordable. */
  tooDear?: (a: Advice) => boolean
}
export type Training = Available['train'][number]
/** `wait` is how long guests waited because of it, all of them together. */
export type Advice =
  | { why: 'praise'; /** For one guest. */ wait: number }
  | { why: 'station'; wait: number; kind: StationKind; how: 'buy' | 'faster' | 'menu'; saveUp?: boolean; /** Whether other dishes on the menu do without it. */ others: boolean }
  | { why: 'cook' | 'carry' | 'order' | 'clear'; wait: number; /** Whether the player had time to help. */ help: boolean; train: Training | null }
  | { why: 'walk'; wait: number; whose: 'cook' | 'serve'; move: Move; /** Squares on average. */ steps: number }
  | { why: 'table' | 'size'; wait: number; kind: TableKind; how: 'buy' | 'extend'; saveUp?: boolean; /** A smaller table that has to go first, when there is no room for another. */ instead: Placed | null }
  | { why: 'pass'; wait: number; how: 'buy' | 'faster'; saveUp?: boolean }

/** Without knowing better, only what everybody has from the start or already has here, and nothing faster. */
export const usual = ({ room, staff }: Setup): Available => ({
  buy: [...new Set<ItemKind>(['stove', 'board', 'pass', 'table2', ...room.items.map(i => i.kind)])], faster: [],
  train: staff.flatMap(({ id }) => (cooks(id) ? ['cook', 'walk'] as const : ['walk', 'hands'] as const).map(skill => ({ id, skill }))),
})
/** For a real game. Coins are what the player will have in the break, the shift included. Training nobody can pay yet is left out, because the player can help instead. */
export function availableIn(s: PapilloteSave, coins: number): Available {
  const has = (kind: ItemKind) => available(s, kind), next = nextRoom(s)
  const price = (a: Advice): number => {
    if (a.why === 'pass') return a.how === 'buy' ? PRICE.pass : UPGRADE_PRICE.pass
    if (a.why === 'station') return a.how === 'buy' ? PRICE[a.kind] : a.how === 'faster' ? UPGRADE_PRICE[a.kind] : 0
    if (a.why !== 'table' && a.why !== 'size') return 0
    return a.how === 'extend' ? next?.price ?? 0 : PRICE[a.kind] - (a.instead ? resale(s, a.instead) : 0)
  }
  return {
    buy: (Object.keys(PRICE) as ItemKind[]).filter(has), faster: available(s, 'fast') ? ['stove', 'oven', 'grill', 'board', 'pass'] : [],
    train: trainable(s).filter(({ id, skill }) => TRAINING_PRICES[id][skill]![s.training[id][skill] ?? 0] <= coins),
    extend: !!next && available(s, next.lock), tooDear: a => price(a) > coins,
  }
}
/** From how many seconds of waiting per guest and what share of hungry guests on it is worth a word, and how many squares a move has to save. */
const ADVICE = { calm: 4, lost: 0.1, saved: { cook: 1.5, serve: 1.5 }, idle: 0.2 }

const SAME_REMEDY: Cause[][] = [['station'], ['cook'], ['pass'], ['carry', 'order', 'clear'], ['table', 'size']]

export function adviceOn(seen: Seen, setup: Setup, { served, lost }: Pick<ShiftResult, 'served' | 'lost'>, can: Available = usual(setup)): Advice | null {
  const guests = served + lost
  if (!guests) return null
  // Causes with the same remedy weigh together, and the biggest of them gives the reason.
  const groups = SAME_REMEDY.map(g => g.map(cause => ({ cause, wait: seen.waits[cause] })).sort((a, b) => b.wait - a.wait))
    .sort((a, b) => b.reduce((n, c) => n + c.wait, 0) - a.reduce((n, c) => n + c.wait, 0))
  // Small things are worth a word only when guests left hungry, or when nothing can be done about the big ones.
  if (groups.some(([{ wait }]) => wait / guests >= ADVICE.calm) || lost / guests > ADVICE.lost) {
    for (const least of [ADVICE.calm, 0]) for (const [{ cause, wait }] of groups) {
      const advice = wait / guests >= least && remedy(cause, wait, seen, setup, can)
      if (advice) return 'how' in advice && can.tooDear?.(advice) ? { ...advice, saveUp: true } : advice
    }
  }
  return { why: 'praise', wait: seen.total / guests }
}
/** Null when the player can do nothing about it in the next break. */
function remedy(cause: Cause, wait: number, seen: Seen, setup: Setup, { buy, faster, train, extend }: Available): Advice | null {
  const { room, menu, staff } = setup, most = <T extends string>(from: Record<T, number>) => (Object.entries(from) as [T, number][]).sort((a, b) => b[1] - a[1])[0][0]
  const canBuy = (kind: ItemKind) => buy.includes(kind) && spotsFor(room, kind).length > 0
  const canSpeedUp = (kind: StationKind | 'pass') => faster.includes(kind) && room.items.some(i => i.kind === kind && i.level === 1)
  switch (cause) {
    case 'station': {
      const kind = most(seen.stations), others = menu.some(d => d.station !== kind), how = canBuy(kind) ? 'buy' : canSpeedUp(kind) ? 'faster' : others ? 'menu' : null
      return how && { why: 'station', wait, kind, how, others }
    }
    case 'pass': {
      const how = canSpeedUp('pass') ? 'faster' : canBuy('pass') ? 'buy' : null
      return how && { why: 'pass', wait, how }
    }
    case 'table': case 'size': {
      const wanted = most(seen.tables), kind = TABLES.slice(TABLES.indexOf(wanted)).find(canBuy)
      if (kind) return { why: cause, wait, kind, how: 'buy', instead: null }
      if (extend) return { why: cause, wait, kind: wanted, how: 'extend', instead: null }
      const instead = buy.includes(wanted) && room.items.find(i => isTable(i.kind) && SEATS[i.kind] < SEATS[wanted] && spotsFor({ ...room, items: room.items.filter(o => o !== i) }, wanted).length)
      return instead ? { why: cause, wait, kind: wanted, how: 'buy', instead } : null
    }
    default: {
      const whose = cause === 'cook' ? 'cook' : 'serve', move = bestMove(setup, whose)
      if (move && move.saved >= ADVICE.saved[whose]) return { why: 'walk', wait, whose, move, steps: walks(setup)[whose] }
      // Another plate at once helps only when as many can stand on a pass.
      const plates = Math.max(...room.items.map(i => i.kind === 'pass' ? PASS_ROOM[i.level] : 0))
      const people = staff.filter(s => cooks(s.id) === (whose === 'cook')).sort((a, b) => a.skills.cook - b.skills.cook), order: (keyof Skills)[] = cause === 'cook' ? ['cook', 'walk'] : cause !== 'carry' ? ['walk'] : people.some(p => p.skills.hands < plates) ? ['hands', 'walk'] : ['walk']
      const training = order.flatMap(skill => people.flatMap(p => train.filter(t => t.id === p.id && t.skill === skill)))[0] ?? null
      const help = seen.idle / seen.time >= ADVICE.idle || !training
      return { why: cause, wait, help, train: training }
    }
  }
}
