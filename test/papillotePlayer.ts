/** A simulated person in Papillote. Plays real shifts through the same taps as the view and reports how they went. */
import { DUTIES, PACE, SIZES, TRIALS, WAVES } from '../src/papillote/content'
import { newPapillote, setupOf, type PapilloteSave } from '../src/papillote/save'
import { PapilloteShift, type Party, type Waits, type Who, type Work } from '../src/papillote/shift'
import type { Setup, ShiftResult, StaffId } from '../src/papillote/types'
import { seeded } from './seeded'

export const STEP = 0.05

// ---- The person

export interface Habits {
  /** Seconds between two looks around the room. */
  glance: number
  /** Seconds from a look to the tap. The room moves on meanwhile, the person does not notice. */
  think: number
  /** Chance to notice each thing to do in one look. */
  notice: number
  /** Chance to tap just anything noticed, instead of what seems most urgent. */
  slip: number
  /** Jobs planned besides the one being done, and how many seconds before its end the person starts planning. */
  ahead: number; early: number
  /** Guests get calmed before anything else once their patience is below this share. The game allows it below `PACE.impatient`. */
  calm: number
  /** Added to the urgency of anything for the critic; most people run to them first. */
  critic?: number
}
/**
 * CALIBRATE HERE. Only `skilled` has been compared with a person, and with a single shift: `REAL_SHIFT` in papilloteProfit.test.ts.
 * With more shifts known, change `glance` and `think` first. `beginner` is a guess.
 */
export const PLAYERS = {
  beginner: { glance: 1.5, think: 1.6, notice: 0.6, slip: 0.35, ahead: 0, early: 0, calm: 0.35, critic: 15 },
  skilled: { glance: 0.6, think: 0.6, notice: 0.9, slip: 0.08, ahead: 1, early: 1.5, calm: 0.5, critic: 60 },
} satisfies Record<string, Habits>
/** `nobody` leaves everything to the staff. */
export type PlayerId = keyof typeof PLAYERS | 'nobody'

type Kind = Work['kind']
const KINDS: Kind[] = ['order', 'cook', 'carry', 'clear', 'calm']
/** A thing to do the way the person remembers it from the last look. */
interface Seen { thing: number; wish?: number; worth: number }

/** Everything the player could tap now, calming included. */
function choices(s: PapilloteShift): Work[] {
  const calm = s.parties.filter(p => s.calmable(p) && !s.doer({ kind: 'calm', table: p.table! }) && !s.doer({ kind: 'order', table: p.table! }))
  return [...s.open(), ...calm.map((p): Work => ({ kind: 'calm', table: p.table!, from: p.table!, since: s.time }))]
}
const guestsOf = (s: PapilloteShift, w: Work): Party | undefined =>
  w.kind === 'cook' ? s.partyOf(w.wish) : w.kind === 'carry' ? s.partyOf(w.wishes[0]) : s.partyAt(w.table)
/** How urgent it looks: guests close to leaving come first, then work that piles up on the staff. 0 = leave it. */
function urgency(s: PapilloteShift, w: Work, all: Work[], calm: number): number {
  const party = guestsOf(s, w), left = party ? party.patience / party.maxPatience : 1
  if (w.kind === 'calm') return left < calm ? 150 - left * 100 : 0
  if (w.kind === 'clear' && !s.parties.some(p => p.state === 'outside')) return 10
  if (w.kind === 'cook' && !stationFree(s, w.wish.dish.station)) return 5
  const helpers = s.staff.filter(x => (DUTIES[x.who as StaffId] as readonly Kind[]).includes(w.kind)).length
  return 50 + 10 * all.filter(x => x.kind === w.kind).length / Math.max(helpers, 0.5) - left * 25 + (s.time - w.since) / 2
}
const stationFree = (s: PapilloteShift, kind: string) =>
  s.setup.room.items.some(i => i.kind === kind && ![s.player, ...s.staff].some(w => w.job?.station === i))
function lookAround(s: PapilloteShift, { notice, calm, critic = 0 }: Habits, rng: () => number): Seen[] {
  const all = choices(s), rank = (w: Work) => { const worth = urgency(s, w, all, calm); return worth && worth + (guestsOf(s, w)?.critic ? critic : 0) }
  return all.filter(() => rng() < notice).map(w => ({
    thing: w.kind === 'cook' ? guestsOf(s, w)!.table! : w.from, wish: w.kind === 'cook' ? w.wish.id : undefined, worth: rank(w),
  })).filter(x => x.worth > 0)
}
/** Whether the person is ready to think about the next job. */
function free(s: PapilloteShift, { ahead, early }: Habits): boolean {
  const { job, step, left, path, skills } = s.player
  if (!job) return !s.plans.length
  if (s.plans.length >= ahead) return false
  // After cooking, the dish still has to be brought to the pass.
  return step === 'work' ? job.kind !== 'cook' && left < early : step === 'bring' && path.length / (PACE.walk * skills.walk) < early
}

// ---- One shift

export interface Report {
  /** Coins from guests less the ingredients. */
  profit: number
  /** The part of it that guests left as tips. */
  tips: number
  /** Guests fed, and guests who left hungry. */
  served: number; lost: number
  /** Patience left to the parties that paid, 0 to 1. */
  mood: number
  /** Seconds one party, order, dish, plate or table waited on average, by what it waited for. */
  waits: Waits
  /** Share of the shift each person worked, walking included. */
  busy: Partial<Record<Who, number>>
  /** Share of the shift the player had no work. Two parts of it: there was nothing to do at all, and a planned dish waited for its station. The rest is deciding and not noticing. */
  idle: number; nothing: number; blocked: number
  /** How many times the player did each kind of work, and the share of their working time it took. */
  done: Record<Kind, number>; share: Record<Kind, number>
  /** Taps that came too late or hit nothing. */
  missed: number
}

/** Plays a shift to the end. The shift is an ordinary one, so its `result` can be booked afterwards. */
export function playShift(s: PapilloteShift, habits: Habits | null, rng: () => number): Report {
  const about = () => 0.7 + rng() * 0.6, zero = () => ({ order: 0, cook: 0, carry: 0, clear: 0, calm: 0 })
  const done = zero(), time = zero(), begun = new Set<string>(), many = { arrived: 0, ordered: 0, cooked: 0, cleared: 0 }
  let wait = 1, seen: Seen[] | null = null, ticks = 0, idle = 0, nothing = 0, blocked = 0, missed = 0
  while (!s.over) {
    if (s.time > PACE.shiftLength + 600) throw new Error('the shift never ends')
    s.tick(STEP)
    ticks++
    for (const e of s.drain()) {
      if (e.type in many) many[e.type as keyof typeof many]++
      if (e.type === 'refused') missed++
    }
    const { job, step } = s.player
    if (job) {
      time[job.kind] += STEP
      const key = `${job.id} ${job.kind}`
      if (step !== 'go' && !begun.has(key)) { begun.add(key); done[job.kind]++ }
    } else {
      idle++
      if (s.plans.length) blocked++
      // Looking for work at every step would take most of the time of the tests.
      else if (ticks % 5 === 0 && !choices(s).length) nothing += 5
    }
    if (!habits || (wait -= STEP) > 0) continue
    if (seen) {
      // Acts on the memory: the work may be gone or taken by now.
      const pick = rng() < habits.slip ? seen[Math.floor(rng() * seen.length)] : seen.reduce((a, b) => (b.worth > a.worth ? b : a))
      s.tap(pick.thing, pick.wish)
      seen = null
      wait = habits.glance * about()
    } else if (free(s, habits)) {
      const found = lookAround(s, habits, rng)
      seen = found.length ? found : null
      wait = (seen ? habits.think : habits.glance) * about()
    }
  }
  const worked = KINDS.reduce((sum, k) => sum + time[k], 0) || 1, { waits, stats } = s, per = (n: number, of: number) => n / Math.max(1, of)
  return {
    profit: s.result.earned - s.result.spent, tips: stats.tips, served: s.result.served, lost: s.result.lost, mood: per(stats.mood, stats.parties),
    waits: {
      table: per(waits.table, many.arrived), order: per(waits.order, many.ordered), station: per(waits.station, many.cooked), cook: per(waits.cook, many.cooked),
      pass: per(waits.pass, many.cooked), carry: per(waits.carry, stats.served), clear: per(waits.clear, many.cleared),
    },
    busy: Object.fromEntries([s.player, ...s.staff].map(w => [w.who, w.busy / s.time])),
    idle: idle / ticks, nothing: nothing / ticks, blocked: blocked / ticks,
    done, share: Object.fromEntries(KINDS.map(k => [k, time[k] / worked])) as Report['share'], missed,
  }
}

// ---- Shifts from a saved game

/** A new game with the things from the house placed, two first dishes on the menu and this many tables for two (up to three). */
export function startedPapillote(tables = 2): PapilloteSave {
  const s = newPapillote(), { room } = TRIALS.start, [first, second, third] = room.items.filter(i => i.kind === 'table2')
  const places = [first, second, third].slice(0, tables)
  s.room = structuredClone({ ...room, items: [...room.items.filter(i => i.kind !== 'table2'), ...places] })
  s.boxes = []
  s.dishes = [{ id: 1, main: 'chicken', method: 'pan', side: 'potato', seasoning: 'butter' }, { id: 2, main: 'zucchini', method: 'cold', side: 'salad', seasoning: 'lemon' }]
  s.menu = [1, 2]
  return s
}

export interface Options {
  seed?: number
  /** Guests a minute, when it should not be what the save gives. */
  crowd?: number
  /** Last touches to what the shift starts from. */
  change?: (setup: Setup) => Setup
}
/** The only place where a save becomes a shift. The save stays as it was; give `result` to `bookShift` to go on. */
export function playSave(save: PapilloteSave, who: PlayerId | Habits, { seed = 1, crowd, change = x => x }: Options = {}): { report: Report; result: ShiftResult } {
  const setup = setupOf(save), s = new PapilloteShift(change(crowd ? { ...setup, crowd } : setup), seeded(seed))
  const report = playShift(s, habitsOf(who), seeded(seed + 100_000))
  return { report, result: s.result }
}
export const habitsOf = (who: PlayerId | Habits): Habits | null => who === 'nobody' ? null : typeof who === 'string' ? PLAYERS[who] : who

export interface Average extends Report { /** Standard deviation of the profit of one shift. */ spread: number }
/** The same save played over and over, never booked, with seeds from `seed` on. */
export const playMany = (save: PapilloteSave, who: PlayerId | Habits, shifts = 40, options: Options = {}): Average =>
  averageOf(Array.from({ length: shifts }, (_, i) => playSave(save, who, { ...options, seed: (options.seed ?? 1) + i }).report))
export function averageOf(reports: Report[]): Average {
  const profit = reports.reduce((a, r) => a + r.profit, 0) / reports.length
  return { ...mean(reports), spread: Math.sqrt(reports.reduce((a, r) => a + (r.profit - profit) ** 2, 0) / reports.length) }
}
/** Averages every number, however deep. */
function mean<T extends object>(list: T[]): T {
  return Object.fromEntries(Object.entries(list[0]).map(([k, v]) => {
    const all = list.map(x => (x as Record<string, any>)[k])
    return [k, typeof v === 'number' ? all.reduce((a, b) => a + b, 0) / all.length : mean(all)]
  })) as T
}

// ---- Trying other numbers

export interface Numbers { pace?: Partial<typeof PACE>; waves?: typeof WAVES; sizes?: number[] }
/** Runs something with other numbers from content.ts and puts the real ones back. */
export function withNumbers<T>({ pace = {}, waves, sizes }: Numbers, run: () => T): T {
  const before = { pace: { ...PACE }, waves: [...WAVES], sizes: [...SIZES] }
  const set = <X>(list: X[], to: X[]) => { list.splice(0, list.length, ...to) }
  try {
    Object.assign(PACE, pace)
    if (waves) set(WAVES, waves)
    if (sizes) set(SIZES, sizes)
    return run()
  } finally {
    Object.assign(PACE, before.pace)
    set(WAVES, before.waves)
    set(SIZES, before.sizes)
  }
}

/** One line of a table. */
export function line(name: string, r: Average): string {
  const pct = (n: number) => `${Math.round(n * 100)} %`, list = (o: object, f: (n: number) => string) => Object.entries(o).map(([k, v]) => `${k} ${f(v)}`).join(', ')
  return `${name}: profit ${r.profit.toFixed(0)} ±${r.spread.toFixed(0)}, served ${r.served.toFixed(1)}, lost ${r.lost.toFixed(1)}, mood ${pct(r.mood)}, idle ${pct(r.idle)}, nothing ${pct(r.nothing)}, blocked ${pct(r.blocked)}, missed ${r.missed.toFixed(1)}\n`
    + `  waits ${list(r.waits, n => n.toFixed(1))}\n  busy ${list(r.busy, pct)}\n  done ${list(r.done, n => n.toFixed(1))}\n  share ${list(r.share, pct)}`
}
