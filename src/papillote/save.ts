/**
 * What Papillote, the fourth venue, has of its own. The player's name, look and records are not here,
 * and nothing here reaches the purse of another venue.
 */
import { int } from '../game/int'
import { edgeRange, hasFast, isStation, nextId, refusal, ROOM_SIZES } from './build'
import { SKILLS } from './content'
import { judge } from './critic'
import { cleanName, factsOf, PAIR_KEYS, PARTS, SPECIAL_IDS, stationOf, type PairKey, type SpecialId } from './dishes'
import { GROWN_STARS, MOST_STARS, guestsFor, REPUTATION, SASHA_STARS, settle, type Settled } from './reputation'
import { isTable } from './room'
import { GUEST_KINDS, nextComing, sharesOf, type Coming } from './tastes'
import type {
  DecorKind, Dish, ItemKind, MainId, Parts, Room, SeasoningId, Setup, ShiftResult, SideId, Skills, StaffId, StationKind, TableKind,
} from './types'

/** What the guide in `guide.ts` teaches: before the first shift, during it (`tips`) and in the break after it. */
export const GUIDE_STEPS = ['build', 'first', 'second', 'menu', 'tips', 'again', 'taste'] as const
export type GuideStep = (typeof GUIDE_STEPS)[number]
/** What the player gets better at by doing it. */
export type PracticeKind = keyof ShiftResult['practice']
export interface PapilloteSave {
  coins: number
  shifts: number
  room: Room
  /** Things the player owns and has not placed yet. */
  boxes: ItemKind[]
  /** Ids of items bought since the last shift, which still sell for the full price. */
  fresh: number[]
  dishes: Dish[]
  /** Ids of the dishes guests can order, at most `menuSize`. */
  menu: number[]
  menuSize: number
  /** Who mostly comes to the next shift. Kept here, so that loading the game again does not bring somebody else. */
  coming: Coming
  /** Dish parts bought. Ways of cooking are not sold, they only need their station. */
  parts: { main: MainId[]; side: SideId[]; seasoning: SeasoningId[] }
  /** Pairs of dish parts whose harmony the player knows from tasting, and named combinations found. Both only grow. */
  tasted: PairKey[]
  specials: SpecialId[]
  /** Earned stars are never lost, `points` go up and down. */
  reputation: { stars: number; points: number }
  /** The critic comes to the next shift. */
  invited: boolean
  /** The final scene after the fifth star has been seen to its end. */
  finale: boolean
  /** Levels of the paid training, for each person only what `TRAINED` lists. */
  training: Record<StaffId, Partial<Record<keyof Skills, number>>>
  /** Everything the player has done in person so far. */
  practice: Record<PracticeKind, number>
  /** Steps of the guide for new owners that are over, by doing them or by skipping them. It only grows. */
  guide: GuideStep[]
}

// ---- What there is

export { edgeRange, isStation, nextId, ROOM_SIZES, SASHA_STARS }
export const STATION_KINDS: StationKind[] = ['stove', 'oven', 'grill', 'board']
export const TABLE_KINDS: TableKind[] = ['table2', 'table4', 'table6']
export const DECOR_KINDS: DecorKind[] = ['flowers', 'lamp', 'picture', 'carpet']
const ITEM_KINDS: ItemKind[] = [...STATION_KINDS, 'pass', ...TABLE_KINDS, ...DECOR_KINDS]
const isOf = <T extends string>(list: readonly T[], x: unknown): x is T => list.includes(x as T)

/** What comes with the house for free. */
const START_BOXES: ItemKind[] = ['stove', 'board', 'pass', 'table2', 'table2', 'table2']
const START_PARTS: PapilloteSave['parts'] = { main: ['chicken', 'zucchini'], side: ['potato', 'salad'], seasoning: ['butter', 'lemon'] }
/** Those who find something they like in dishes made of the first parts. */
const START_COMING: Coming = ['meat', 'veggie']
export const MENU_PLACES = { start: 3, max: 6 }
export const DISH_LIMIT = 100

export const STAFF_IDS: StaffId[] = ['rene', 'vendy', 'sasha']
export const TRAINED: Record<StaffId, (keyof Skills)[]> = { rene: ['walk', 'hands'], vendy: ['cook', 'walk'], sasha: ['cook', 'walk'] }
export const TRAINING_LEVELS = 2
const COOK_PRICES = { cook: [900, 3000], walk: [300, 900] }
/** What the first and the second level cost. Cooks have everything close by, so their walking saves the least time and is the cheapest. */
export const TRAINING_PRICES: Record<StaffId, Partial<Record<keyof Skills, readonly number[]>>> = { rene: { walk: [400, 1500], hands: [700, 2200] }, vendy: COOK_PRICES, sasha: COOK_PRICES }
/** What one level of training adds. Even a fully trained staff has to leave something for the player to do. More hands alone help little, as there are rarely that many plates at once, so whoever carries more is also quicker at tables. */
export const TRAINING_STEP = { walk: { walk: 0.15 }, cook: { cook: 0.15 }, table: {}, hands: { hands: 1, table: 0.2 } } satisfies Record<keyof Skills, Partial<Skills>>
/** What one level of practice adds, and how much doing each level takes in total. An average shift gives about 150 squares, 10 dishes and 7 jobs at tables. */
export const PRACTICE = { step: 0.08, goals: { walk: [400, 1600, 4500], cook: [30, 100, 250], table: [20, 60, 160] } satisfies Record<PracticeKind, number[]> }
export const PRACTICE_KINDS = Object.keys(PRACTICE.goals) as PracticeKind[]

// ---- A new one and a grown one

const untrained = () => Object.fromEntries(STAFF_IDS.map(id => [id, Object.fromEntries(TRAINED[id].map(k => [k, 0]))])) as PapilloteSave['training']

export function newPapillote(): PapilloteSave {
  return {
    coins: 0, shifts: 0, room: { ...ROOM_SIZES[0], edge: 4, items: [] }, boxes: [...START_BOXES], fresh: [],
    dishes: [], menu: [], menuSize: MENU_PLACES.start, coming: [...START_COMING], parts: structuredClone(START_PARTS), tasted: [], specials: [],
    reputation: { stars: 1, points: 0 }, invited: false, finale: false, training: untrained(), practice: { walk: 0, cook: 0, table: 0 }, guide: [],
  }
}

/** Fully built, with everybody trained, for trying out and for tests. */
export function grownPapillote(): PapilloteSave {
  const s = newPapillote(), items: [ItemKind, number, number, (1 | 2)?][] = [
    ['stove', 0, 0, 2], ['stove', 2, 0], ['oven', 4, 0], ['grill', 0, 4], ['board', 0, 8, 2], ['board', 2, 8],
    ['pass', 6, 2], ['pass', 6, 4, 2], ['pass', 6, 6],
    ['table2', 8, 1], ['table2', 12, 1], ['table4', 8, 3], ['table4', 8, 6], ['table6', 12, 6],
    ['flowers', 7, 8], ['lamp', 15, 0], ['picture', 9, -1], ['picture', 13, -1], ['carpet', 12, 6],
  ]
  s.room = { ...ROOM_SIZES[2], edge: 6, items: items.map(([kind, x, y, level = 1], i) => ({ id: i + 1, kind, x, y, level })) }
  s.boxes = []
  s.parts = { main: [...PARTS.main], side: [...PARTS.side], seasoning: [...PARTS.seasoning] }
  s.tasted = [...PAIR_KEYS]
  s.specials = [...SPECIAL_IDS]
  s.dishes = ([
    ['beef', 'grilled', 'potato', 'garlic'], ['chicken', 'baked', 'rice', 'herbs'], ['salmon', 'pan', 'salad', 'lemon'],
    ['zucchini', 'grilled', 'bread', 'herbs'], ['mushroom', 'pan', 'cream', 'butter'], ['pear', 'cold', 'cream', 'honey'],
  ] as const).map(([main, method, side, seasoning], i) => ({ id: i + 1, main, method, side, seasoning }))
  s.menu = s.dishes.map(d => d.id)
  s.menuSize = MENU_PLACES.max
  s.reputation.stars = 4
  for (const id of STAFF_IDS) for (const k of TRAINED[id]) s.training[id][k] = TRAINING_LEVELS
  for (const k of PRACTICE_KINDS) s.practice[k] = PRACTICE.goals[k].at(-1)!
  s.guide = [...GUIDE_STEPS]
  return s
}

// ---- A shift

/** Who works here now. */
export const staffOf = (s: PapilloteSave) => STAFF_IDS.filter(id => id !== 'sasha' || s.reputation.stars >= SASHA_STARS)
/** From 0 to 3. */
export const practiceLevel = (s: Pick<PapilloteSave, 'practice'>, k: PracticeKind) => PRACTICE.goals[k].filter(goal => s.practice[k] >= goal).length
export function staffSkills(s: PapilloteSave, id: StaffId): Skills {
  const skills = { ...SKILLS[id] }
  for (const k of TRAINED[id]) for (const [what, step] of Object.entries(TRAINING_STEP[k])) skills[what as keyof Skills] += step * (s.training[id][k] ?? 0)
  return skills
}
export function playerSkills(s: PapilloteSave): Skills {
  const skills = { ...SKILLS.player }
  for (const k of PRACTICE_KINDS) skills[k] += PRACTICE.step * practiceLevel(s, k)
  return skills
}

/** What the next level of a training costs; `null` when there is none, or nobody to train. */
export function trainingPrice(s: PapilloteSave, id: StaffId, k: keyof Skills): number | null {
  return staffOf(s).includes(id) ? TRAINING_PRICES[id][k]?.[s.training[id][k] ?? 0] ?? null : null
}
/** Every training that still has a level left, whatever it costs. */
export const trainable = (s: PapilloteSave) => STAFF_IDS.flatMap(id => TRAINED[id].filter(skill => trainingPrice(s, id, skill) !== null).map(skill => ({ id, skill })))
/** Pays for the next level. Returns whether it worked. */
export function train(s: PapilloteSave, id: StaffId, k: keyof Skills): boolean {
  const price = trainingPrice(s, id, k)
  if (price === null || s.coins < price) return false
  s.coins -= price
  s.training[id][k] = (s.training[id][k] ?? 0) + 1
  return true
}

/** Where the player is on the way from one level of practice to the next. */
export interface PracticeState { kind: PracticeKind; level: number; /** From 0 to 1 between the two levels, and how much is left; 1 and 0 at the last one. */ share: number; left: number }
export function practiceState(s: Pick<PapilloteSave, 'practice'>, kind: PracticeKind): PracticeState {
  const level = practiceLevel(s, kind), goals = [0, ...PRACTICE.goals[kind]], from = goals[level], to = goals[level + 1]
  return to === undefined ? { kind, level, share: 1, left: 0 } : { kind, level, share: (s.practice[kind] - from) / (to - from), left: to - s.practice[kind] }
}

/** Whether the station the dish needs stands in the room. */
export const canCook = (s: PapilloteSave, { method }: Pick<Parts, 'method'>) => s.room.items.some(i => i.kind === stationOf(method))
/** The dishes on the menu in the player's order. */
export const menuDishes = (s: PapilloteSave) => s.menu.map(id => s.dishes.find(d => d.id === id)).filter(d => d !== undefined)
export type Missing = 'station' | 'pass' | 'table' | 'menu'
/** What the player has to get before a shift can start; `station` when nothing on the menu can be cooked. */
export function missingToOpen(s: PapilloteSave): Missing[] {
  const has = (test: (k: ItemKind) => boolean) => s.room.items.some(i => test(i.kind)), menu = menuDishes(s)
  const missing: Missing[] = []
  if (menu.length ? !menu.some(d => canCook(s, d)) : !has(isStation)) missing.push('station')
  if (!has(k => k === 'pass')) missing.push('pass')
  if (!has(isTable)) missing.push('table')
  if (!menu.length) missing.push('menu')
  return missing
}

/** What is missing before the critic can be invited: the stars that growing gives, and every place on the menu taken by a dish that can be cooked. */
export function missingForCritic(s: PapilloteSave): ('stars' | 'menu')[] {
  const full = s.menuSize === MENU_PLACES.max && menuDishes(s).filter(d => canCook(s, d)).length === s.menuSize
  return [...(s.reputation.stars < GROWN_STARS ? ['stars' as const] : []), ...(full ? [] : ['menu' as const])]
}

/** The critic has one star to give, so afterwards there is nothing to invite them for. */
export const canInvite = (s: PapilloteSave) => s.reputation.stars === GROWN_STARS && !missingForCritic(s).length
/** Invites the critic to the next shift, as many times as it takes, or calls it off. Returns whether it worked. */
export function invite(s: PapilloteSave, on = true): boolean {
  if (on && !canInvite(s)) return false
  s.invited = on
  return true
}
/** With a menu that is no longer full, the invitation waits. */
export const criticComes = (s: PapilloteSave) => s.invited && canInvite(s)

/** Everything the next shift starts from. Dishes without their station stay off the menu. */
export function setupOf(s: PapilloteSave): Setup {
  return {
    room: structuredClone(s.room),
    menu: menuDishes(s).filter(d => canCook(s, d)).map(({ id, main, method, side, seasoning }) => {
      const parts = { main, method, side, seasoning }, { station, price, cost, seconds, special } = factsOf(parts)
      return { id, parts, station, price, cost, seconds, special: known(s.specials, [special])[0] ?? null }
    }),
    staff: staffOf(s).map(id => ({ id, skills: staffSkills(s, id) })), player: playerSkills(s),
    guests: sharesOf(s.coming), ...guestsFor(s.reputation, s.room), ...(criticComes(s) && { critic: true }),
  }
}

/** How a shift would change the reputation, with the star from the critic. */
export const settledBy = (s: PapilloteSave, { visits = [], critic }: ShiftResult) => settle(s.reputation, visits, !!critic && judge(critic).passed)
/** Books a finished shift, once, and returns how the reputation changed. Ingredients may cost more than the guests paid, but the purse never goes below zero. */
export function bookShift(s: PapilloteSave, result: ShiftResult, rng: () => number = Math.random): Settled {
  const settled = settledBy(s, result), { earned, spent, practice, critic } = result
  if (critic) s.invited = false
  s.coins = Math.max(0, s.coins + earned - spent)
  s.shifts++
  s.reputation = settled.after
  s.fresh = []
  s.coming = nextComing(s.coming, rng)
  for (const k of PRACTICE_KINDS) s.practice[k] += practice[k]
  return settled
}

// ---- Reading

const listOf = (x: unknown): any[] => (Array.isArray(x) ? x : [])
/** The known ones the file has, each once and in the order of `all`. */
const known = <T>(all: readonly T[], raw: unknown) => all.filter(x => listOf(raw).includes(x))
const isId = (x: unknown): x is number => Number.isInteger(x) && (x as number) > 0 && (x as number) <= 1e9

/** Keeps whatever building would allow, one thing after another; the first of two in each other's way stays. */
function readRoom(raw: any): Room {
  const size = ROOM_SIZES.find(r => r.cols === raw?.cols && r.rows === raw?.rows) ?? ROOM_SIZES[0], { min, max } = edgeRange(size.cols)
  const room: Room = { ...size, edge: int(raw?.edge, newPapillote().room.edge, max, min), items: [] }
  for (const i of listOf(raw?.items).slice(0, 500)) {
    if (!isOf(ITEM_KINDS, i?.kind) || !Number.isInteger(i.x) || !Number.isInteger(i.y) || refusal(room, i)) continue
    const id = isId(i.id) && !room.items.some(o => o.id === i.id) ? i.id : nextId(room.items)
    room.items.push({ id, kind: i.kind, x: i.x, y: i.y, level: i.level === 2 && hasFast(i.kind) ? 2 : 1 })
  }
  return room
}
function readDishes(raw: unknown, parts: PapilloteSave['parts']): Dish[] {
  const dishes: Dish[] = []
  for (const d of listOf(raw)) {
    if (dishes.length === DISH_LIMIT) break
    if (!isId(d?.id) || dishes.some(o => o.id === d.id)) continue
    const { id, main, method, side, seasoning } = d, name = cleanName(d.name)
    if (!isOf(parts.main, main) || !isOf(PARTS.method, method) || !isOf(parts.side, side) || !isOf(parts.seasoning, seasoning)) continue
    dishes.push({ id, main, method, side, seasoning, ...(name && { name }) })
  }
  return dishes
}

/** Anything that is not Papillote at all counts as not opened yet; a damaged one is repaired field by field. */
export function readPapillote(raw: any): PapilloteSave | null {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) return null
  const s = newPapillote()
  s.coins = int(raw.coins, 0)
  s.shifts = int(raw.shifts, 0)
  s.room = readRoom(raw.room)
  // Only what came with the house can still wait to be placed.
  const boxes: unknown[] = Array.isArray(raw.boxes) ? raw.boxes : s.room.items.length ? [] : START_BOXES
  s.boxes = START_BOXES.filter((k, i) => boxes.filter(b => b === k).length > START_BOXES.slice(0, i).filter(o => o === k).length)
  s.fresh = known(s.room.items.map(i => i.id), raw.fresh)
  const own = <T>(all: readonly T[], start: T[], bought: unknown) => all.filter(p => start.includes(p) || listOf(bought).includes(p))
  s.parts = {
    main: own(PARTS.main, START_PARTS.main, raw.parts?.main), side: own(PARTS.side, START_PARTS.side, raw.parts?.side),
    seasoning: own(PARTS.seasoning, START_PARTS.seasoning, raw.parts?.seasoning),
  }
  s.dishes = readDishes(raw.dishes, s.parts)
  s.menuSize = int(raw.menuSize, MENU_PLACES.start, MENU_PLACES.max, MENU_PLACES.start)
  s.menu = [...new Set(listOf(raw.menu))].filter(id => s.dishes.some(d => d.id === id)).slice(0, s.menuSize)
  const [most, many] = listOf(raw.coming)
  if (isOf(GUEST_KINDS, most) && isOf(GUEST_KINDS, many) && most !== many) s.coming = [most, many]
  s.tasted = known(PAIR_KEYS, raw.tasted)
  s.specials = known(SPECIAL_IDS, raw.specials)
  const stars = int(raw.reputation?.stars, 1, MOST_STARS, 1), need = REPUTATION.need[stars]
  s.reputation = { stars, points: int(raw.reputation?.points, 0, stars < GROWN_STARS ? need - 1 : need) }
  s.invited = raw.invited === true && stars === GROWN_STARS
  s.finale = raw.finale === true && stars === MOST_STARS
  for (const id of staffOf(s)) for (const k of TRAINED[id]) s.training[id][k] = int(raw.training?.[id]?.[k], 0, TRAINING_LEVELS)
  for (const k of PRACTICE_KINDS) s.practice[k] = int(raw.practice?.[k], 0)
  // Whoever has already played without the guide does not need it any more.
  s.guide = known(GUIDE_STEPS, Array.isArray(raw.guide) ? raw.guide : s.shifts ? GUIDE_STEPS : [])
  return s
}
