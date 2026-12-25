import {
  BISTRO_HOUSE, BISTRO_RECORD, COOKS, FINAL_HATS, FIRST_RECORD, HAT_IDS, HATS, MENU_SIZE, PACE, PAPILLOTE_HOUSE, PAPILLOTE_RECORD, portionOf, RECIPE_IDS, RECIPES, RECORD_IDS, RECORDS, STOCK_IDS, STOCK_PRICE, SUSHI_HOUSE, SUSHI_RECORD, UPGRADE_IDS, UPGRADES,
  type HatId, type RecipeId, type RecordId, type StockId, type Tier, type UpgradeId,
} from './content'
import { int } from './int'
import { choose, newMastery, practise, readMastery, type Mastery } from './mastery'
import { DISH_IDS } from '../bistro/content'
import { newBistro, readBistro, type BistroSave } from '../bistro/save'
import { newPapillote, readPapillote, type PapilloteSave } from '../papillote/save'
import { KINDS } from '../sushi/content'
import { newSushi, readSushi, type SushiSave } from '../sushi/save'

export interface RecipeProgress extends Mastery {
  owned: boolean
  onMenu: boolean
}
/** How the player character looks: an index into each list of options, and one of their hats, if they wear any. */
export interface Look { skin: number; hair: number; cut: number; scarf: number; shirt: number; hat?: HatId }
/** The parts of the look that are free to change. */
export type LookPart = Exclude<keyof Look, 'hat'>
/** What each venue's gramophone remembers. The records themselves belong to the player. */
export interface Gramophone {
  /** What it should play each shift: one record, or a different one every time. */
  gramophone: RecordId | 'mix'
  /** The record on it now, from the latest shift. */
  playing: RecordId
}
export const VENUES = ['burgers', 'bistro', 'sushi', 'papillote'] as const
export type Venue = (typeof VENUES)[number]
/** The bistro the player has opened, with a gramophone of its own. */
export type Bistro = BistroSave & Gramophone
/** The sushi bar the player has opened, with a gramophone of its own. */
export type Sushi = SushiSave & Gramophone
/** The venue Papillote the player has opened, with a gramophone of its own. */
export type Papillote = PapilloteSave & Gramophone
/**
 * One player's game. The name, look, hats and records belong to the player; everything else at the
 * top level belongs to the burger bar, the first venue. A shared restaurant is a burger bar too.
 */
export interface Save extends Gramophone {
  version: 3
  name: string
  look: Look
  coins: number
  shifts: number
  stock: Record<StockId, number>
  recipes: Record<RecipeId, RecipeProgress>
  upgrades: Record<UpgradeId, number>
  /** Records owned, playable in every venue. A shared restaurant has them all. */
  records: RecordId[]
  /** Hats bought or earned, worn in every venue. Always empty in a shared restaurant. */
  hats: HatId[]
  /** Hired cooks, each with the recipe they cook, or null for a day off. Always empty in a shared restaurant. */
  cooks: (RecipeId | null)[]
  /** Null until the player opens it. Always null in a shared restaurant. */
  bistro: Bistro | null
  /** Null until the player opens it, which takes a bistro. Always null in a shared restaurant. */
  sushi: Sushi | null
  /** Null until the player opens it, which takes a sushi bar. Always null in a shared restaurant. */
  papillote: Papillote | null
  /** Where the player is, so the game goes on there next time. */
  venue: Venue
}

export function newSave(): Save {
  const stock = Object.fromEntries(STOCK_IDS.map(s => [s, 0])) as Save['stock']
  for (const r of ['burger', 'fries'] as const) for (const s of portionOf(r)) stock[s] += 5
  return {
    version: 3, name: '', look: { skin: 0, hair: 0, cut: 0, scarf: 0, shirt: 0 }, coins: 30, shifts: 0, stock,
    recipes: Object.fromEntries(RECIPE_IDS.map(r => {
      const owned = RECIPES[r].cost === 0
      return [r, { owned, onMenu: owned, ...newMastery() }]
    })) as Save['recipes'],
    upgrades: { boots: 0, tray: 0, clock: 0, stools: 0, seat: 0 },
    // One of each to try out.
    records: RECORD_IDS.filter(r => RECORDS[r].price === 0), gramophone: FIRST_RECORD, playing: FIRST_RECORD,
    hats: [], cooks: [], bistro: null, sushi: null, papillote: null, venue: 'burgers',
  }
}

const giveRecord = (s: Save, r: RecordId) => { if (!s.records.includes(r)) s.records = [...s.records, r] }
/** The player opens the bistro. It starts from scratch, with a record of its own, and an open one is never replaced. */
export function openBistro(s: Save): Bistro {
  giveRecord(s, BISTRO_RECORD)
  return s.bistro ??= { ...newBistro(), gramophone: BISTRO_RECORD, playing: BISTRO_RECORD }
}

/** The player opens the sushi bar, again from scratch and with a record. Only somebody with a bistro can. */
export function openSushi(s: Save): Sushi | null {
  if (!s.bistro) return null
  giveRecord(s, SUSHI_RECORD)
  return s.sushi ??= { ...newSushi(), gramophone: SUSHI_RECORD, playing: SUSHI_RECORD }
}

/** The player opens Papillote, again from scratch and with a record. Only somebody with a sushi bar can. */
export function openPapillote(s: Save): Papillote | null {
  if (!s.sushi) return null
  giveRecord(s, PAPILLOTE_RECORD)
  return s.papillote ??= { ...newPapillote(), gramophone: PAPILLOTE_RECORD, playing: PAPILLOTE_RECORD }
}

/** A restaurant for two gets more customers, so it starts with twice the stock. Music costs nothing there. */
export function newSharedSave(): Save {
  const s = newSave()
  for (const i of STOCK_IDS) s.stock[i] *= 2
  s.records = [...RECORD_IDS]
  return s
}

// ---- Derived numbers

/** What belongs to a venue, its purse included. */
export type VenueSave = Save | Bistro | Sushi | Papillote
/** Null when it is not open. */
export const venueOf = (s: Save, venue: Venue): VenueSave | null => (venue === 'burgers' ? s : s[venue])
export const openVenues = (s: Save) => VENUES.filter(v => venueOf(s, v))

export const menuOf = (s: Save) => RECIPE_IDS.filter(r => s.recipes[r].owned && s.recipes[r].onMenu)
export const menuFull = (s: Save) => menuOf(s).length >= MENU_SIZE
export const portions = (s: Save, r: RecipeId) => Math.min(...portionOf(r).map(i => s.stock[i]))
/** Whether this cook has something to do; a recipe taken off the menu means a day off. */
export const isWorking = (s: Save, cook: number) => { const r = s.cooks[cook]; return !!r && s.recipes[r].onMenu }
/** What the next cook costs, or null when there is nobody left to hire. */
export const cookPrice = (s: Save): number | null => COOKS.prices[s.cooks.length] ?? null
/** Stars earned across all known recipes. */
export const starCount = (s: Save) => RECIPE_IDS.reduce((n, r) => n + (s.recipes[r].owned ? s.recipes[r].unlocked : 0), 0)
export const portionCost = (r: RecipeId) => portionOf(r).reduce((sum, i) => sum + STOCK_PRICE[i], 0)
export const emergencyPrice = (i: StockId) => STOCK_PRICE[i] * PACE.emergencyMarkup
/** The fine for orders and dishes not served by closing time: what their ingredients cost, but never more than there is in the purse. */
export const wasteFine = (coins: number, costs: number[]) => Math.min(coins, costs.reduce((sum, c) => sum + c, 0))
/** The house for sale appears once the player knows half of the recipes. Later the street stays open. */
export const seesStreet = (s: Save) => !!s.bistro || RECIPE_IDS.filter(r => s.recipes[r].owned).length >= BISTRO_HOUSE.recipes
export const canBuyBistro = (s: Save) => !s.bistro && seesStreet(s) && s.coins >= BISTRO_HOUSE.price
/** The street has a third house, for sale or already the player's sushi bar. */
export const seesSushiHouse = (s: Save) => !!s.sushi || (!!s.bistro && DISH_IDS.every(d => s.bistro!.recipes.includes(d)))
/** The street has a fourth house, for sale or already the player's Papillote. */
export const seesPapilloteHouse = (s: Save) => !!s.papillote || (!!s.sushi && KINDS.every(k => s.sushi!.kinds.includes(k)))
/** What each purse pays for a house. */
export type Bill = Partial<Record<Venue, number>>
/** Every open venue pays as much as it can, in the order they opened. Null when they cannot reach the price. */
function split(s: Save, price: number): Bill | null {
  const bill: Bill = {}
  for (const v of openVenues(s)) price -= bill[v] = Math.min(venueOf(s, v)!.coins, price)
  return price ? null : bill
}
/** What each purse pays for the third house. Null when they cannot, or when there is nothing to buy. */
export const sushiHouseBill = (s: Save) => (s.sushi || !seesSushiHouse(s) ? null : split(s, SUSHI_HOUSE.price))
/** The same for the fourth house. */
export const papilloteHouseBill = (s: Save) => (s.papillote || !seesPapilloteHouse(s) ? null : split(s, PAPILLOTE_HOUSE.price))
/** Whether the gramophone shows this record at all. */
export const offersRecord = (s: Save, r: RecordId) => !!venueOf(s, RECORDS[r].venue ?? 'burgers')
/** Whether the wardrobe shows this hat at all. Those that are not for sale stay a secret until they are earned. */
export const showsHat = (s: Save, h: HatId) => HATS[h] !== null || s.hats.includes(h)
export const canBuyHat = (s: Save, h: HatId, at: { coins: number } = s) => {
  const price = HATS[h]
  return price !== null && !s.hats.includes(h) && at.coins >= price
}
export const upgradePrice = (s: Save, u: UpgradeId): number | null => UPGRADES[u][s.upgrades[u]] ?? null

// ---- Break actions. Each returns whether it happened.

function pay(s: { coins: number }, price: number): boolean {
  if (s.coins < price) return false
  s.coins -= price
  return true
}
export function buyStock(s: Save, item: StockId, count: number): boolean {
  if (!pay(s, STOCK_PRICE[item] * count)) return false
  s.stock[item] += count
  return true
}
export function buyPortions(s: Save, r: RecipeId, count: number): boolean {
  if (!pay(s, portionCost(r) * count)) return false
  for (const i of portionOf(r)) s.stock[i] += count
  return true
}
export function buyRecipe(s: Save, r: RecipeId): boolean {
  const p = s.recipes[r]
  if (p.owned || !pay(s, RECIPES[r].cost)) return false
  p.onMenu = !menuFull(s)
  p.owned = true
  return true
}
export function buyUpgrade(s: Save, u: UpgradeId): boolean {
  const price = upgradePrice(s, u)
  if (price === null || !pay(s, price)) return false
  s.upgrades[u]++
  return true
}
/** The new cook starts with a dish from the menu that no other cook has. */
export function hireCook(s: Save): boolean {
  const price = cookPrice(s)
  if (price === null || !pay(s, price)) return false
  s.cooks.push(menuOf(s).find(r => !s.cooks.includes(r)) ?? null)
  return true
}
/** Without a recipe the cook has a day off. Two cooks never share one. */
export function assignCook(s: Save, cook: number, r: RecipeId | null): boolean {
  if (!(cook in s.cooks) || (r && (!s.recipes[r].onMenu || s.cooks.some((x, i) => x === r && i !== cook)))) return false
  s.cooks[cook] = r
  return true
}
/** Paid from the purse of the venue `at`. Plays there right away, unless the records take turns. */
export function buyRecord(s: Save, r: RecordId, at: VenueSave = s): boolean {
  const { price } = RECORDS[r]
  if (price === null || !offersRecord(s, r) || s.records.includes(r) || !pay(at, price)) return false
  s.records = RECORD_IDS.filter(x => x === r || s.records.includes(x))
  if (at.gramophone !== 'mix') chooseRecord(s, r, at)
  return true
}
/** Paid from the purse of the venue `at` and put on right away. */
export function buyHat(s: Save, hat: HatId, at: { coins: number } = s): boolean {
  if (!canBuyHat(s, hat, at) || !pay(at, HATS[hat]!)) return false
  s.hats = [...s.hats, hat]
  return wearHat(s, hat)
}
/** The hats earned in the finale. The parcel goes on right away, but only the first time. */
export function giveFinalHats(s: Save): void {
  const first = !s.hats.includes('parcel')
  s.hats = [...s.hats, ...FINAL_HATS.filter(h => !s.hats.includes(h))]
  if (first) wearHat(s, 'parcel')
}
/** Without a hat the player wears the dotted scarf. */
export function wearHat(s: Save, hat: HatId | null): boolean {
  if (hat && !s.hats.includes(hat)) return false
  if (hat) s.look.hat = hat
  else delete s.look.hat
  return true
}
export function chooseRecord(s: Save, choice: RecordId | 'mix', at: Gramophone = s): boolean {
  if (choice === 'mix' ? s.records.length < 2 : !s.records.includes(choice)) return false
  at.gramophone = choice
  if (choice !== 'mix') at.playing = choice
  return true
}
/** Puts on the record for the next shift. Taking turns never repeats the previous one. */
export function nextRecord(s: Save, random = Math.random, at: Gramophone = s): RecordId {
  const others = s.records.filter(r => r !== at.playing)
  if (at.gramophone !== 'mix') at.playing = at.gramophone
  else if (others.length) at.playing = others[Math.floor(random() * others.length)]
  return at.playing
}
export function toggleMenu(s: Save, r: RecipeId): boolean {
  const p = s.recipes[r]
  if (!p.owned || (p.onMenu ? menuOf(s).length === 1 : menuFull(s))) return false
  p.onMenu = !p.onMenu
  return true
}
export function chooseTier(s: Save, r: RecipeId, tier: Tier): boolean {
  const p = s.recipes[r]
  return p.owned && choose(p, tier)
}

/** Pays for the house from the burger bar's purse and takes the player there. */
export function buyBistro(s: Save): boolean {
  if (!canBuyBistro(s) || !pay(s, BISTRO_HOUSE.price)) return false
  openBistro(s)
  return goTo(s, 'bistro')
}
/** Takes from each purse what the bill says. Only houses are paid from more than one. */
function payBill(s: Save, bill: Bill | null): boolean {
  if (!bill) return false
  for (const v of openVenues(s)) venueOf(s, v)!.coins -= bill[v] ?? 0
  return true
}
/** Pays for the third house from both purses at once and takes the player there. */
export function buySushiBar(s: Save): boolean {
  if (!payBill(s, sushiHouseBill(s))) return false
  openSushi(s)
  return goTo(s, 'sushi')
}
/** Pays for the fourth house from all three purses at once and takes the player there. */
export function buyPapillote(s: Save): boolean {
  if (!payBill(s, papilloteHouseBill(s))) return false
  openPapillote(s)
  return goTo(s, 'papillote')
}
export function goTo(s: Save, venue: Venue): boolean {
  if (venue === s.venue || !venueOf(s, venue)) return false
  s.venue = venue
  return true
}

/** Counts a cooked dish toward the next star. Returns true when a tier unlocks. */
export const addMastery = (s: Save, r: RecipeId, tier: Tier): boolean => practise(s.recipes[r], tier)

/** The game never ends in bankruptcy: tops coins up to a handful of burgers. Returns the gift. */
export function rescue(s: Save): number {
  const need = portionCost('burger') * 5
  const cookable = RECIPE_IDS.filter(r => s.recipes[r].owned).reduce((n, r) => n + portions(s, r), 0)
  if (cookable >= 5 || s.coins >= need) return 0
  const gift = need - s.coins
  s.coins = need
  return gift
}

/** Version 2 briefly used Czech crowns, about 14 to a coin. */
const CROWNS_PER_COIN = 14

/** Two players have every record, those of the other venues included, also in a restaurant from before that. */
export function readSharedRecords(s: Save, raw: any) {
  s.records = [...RECORD_IDS]
  readGramophone(s, raw, s)
}
function readGramophone(s: Save, raw: any, at: Gramophone) {
  chooseRecord(s, raw.gramophone, at)
  if (s.records.includes(raw.playing)) at.playing = raw.playing
}

/** Reads a save field by field, since it may come from an older version or an imported file. */
export function parseSave(json: string | null): Save | null {
  if (!json) return null
  try {
    const raw = JSON.parse(json)
    if (![1, 2, 3].includes(raw?.version) || typeof raw.coins !== 'number') return null
    const s = newSave()
    s.name = typeof raw.name === 'string' ? raw.name.slice(0, 14) : ''
    s.coins = int(raw.version === 2 ? Math.round(raw.coins / CROWNS_PER_COIN) : raw.coins, 0)
    s.shifts = int(raw.shifts, 0)
    for (const k of Object.keys(s.look) as LookPart[]) s.look[k] = int(raw.look?.[k], 0, 20)
    if (Array.isArray(raw.hats)) s.hats = HAT_IDS.filter(h => raw.hats.includes(h))
    if (s.hats.includes(raw.look?.hat)) s.look.hat = raw.look.hat
    for (const i of STOCK_IDS) s.stock[i] = int(raw.stock?.[i], 0)
    for (const u of UPGRADE_IDS) s.upgrades[u] = int(raw.upgrades?.[u], 0, UPGRADES[u].length)
    const records: unknown[] = Array.isArray(raw.records) ? raw.records : []
    const bistro = readBistro(raw.bistro), sushi = readSushi(raw.sushi), papillote = readPapillote(raw.papillote)
    if (bistro) Object.assign(openBistro(s), bistro)
    if (bistro && sushi) Object.assign(openSushi(s)!, sushi)
    if (s.sushi && papillote) Object.assign(openPapillote(s)!, papillote)
    // Only now is it known which venues are open, and so which records there can be.
    s.records = RECORD_IDS.filter(r => s.records.includes(r) || (records.includes(r) && offersRecord(s, r)))
    // A venue opened before it had music remembers a record nobody chose.
    if (s.bistro && records.includes(BISTRO_RECORD)) readGramophone(s, raw.bistro, s.bistro)
    if (s.sushi && records.includes(SUSHI_RECORD)) readGramophone(s, raw.sushi, s.sushi)
    if (s.papillote && records.includes(PAPILLOTE_RECORD)) readGramophone(s, raw.papillote, s.papillote)
    readGramophone(s, raw, s)
    if (openVenues(s).includes(raw.venue)) s.venue = raw.venue
    for (const r of RECIPE_IDS) {
      const p = s.recipes[r], q = raw.recipes?.[r]
      if (!q) continue
      p.owned = p.owned || q.owned === true
      p.onMenu = false
      p.onMenu = p.owned && q.onMenu === true && !menuFull(s)
      Object.assign(p, readMastery(q))
    }
    if (Array.isArray(raw.cooks)) {
      for (const r of raw.cooks.slice(0, COOKS.prices.length)) s.cooks.push(RECIPE_IDS.includes(r) && s.recipes[r as RecipeId].owned && !s.cooks.includes(r) ? r : null)
    }
    if (menuOf(s).length === 0) s.recipes.burger.onMenu = true
    return s
  } catch {
    return null
  }
}
